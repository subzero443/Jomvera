import { NextRequest, NextResponse } from "next/server";
import {
  matchKnownProviderDomain,
  type StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";
import {
  generateGeminiAssistantAnswer,
  streamGeminiAssistantResponse,
  type ChatTurn,
} from "@/lib/opportunities/gemini-client";
import {
  runGeminiToolChat,
  shouldUseVerifiedDbTools,
} from "@/lib/opportunities/gemini-tools-chat";
import { logAiDemandEvent } from "@/lib/opportunities/ai-analytics";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import {
  buildQuotaExceededMessage,
  consumeUserAiQuota,
} from "@/lib/ai/entitlements";
import { createClient } from "@/lib/supabase/server";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

interface AssistantOpportunityContext {
  title?: string;
  sponsor?: string;
  reward?: string;
  location?: string;
  deadline?: string;
  eligibility?: string[];
  highlights?: string[];
  verifiedSource?: boolean;
  matchScore?: number;
  sourceUrl?: string;
}

function sanitizeText(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function buildTailoredAnswer(
  question: string,
  profile: StudentAiProfile | null,
  opp: AssistantOpportunityContext | null
): { reply?: string; heading: string; bullets: string[]; tip: string } {
  const q = question.toLowerCase().trim();

  // Warm natural friend-like replies for greetings & casual conversation
  if (
    /^(hi+|hello+|hey+|yo+|sup+|hola|good\s*(morning|afternoon|evening|day)|how\s+far|what'?s\s+up|greetings|wagwan)\b[!.,?\s]*$/.test(
      q
    )
  ) {
    const timeGreet = q.includes("morning")
      ? "Good morning!"
      : q.includes("afternoon")
        ? "Good afternoon!"
        : q.includes("evening")
          ? "Good evening!"
          : "Hi!";
    return {
      reply: `${timeGreet} How are you doing today? 😊 I'm **Jomvera AI** — talk to me like a friend about anything on your mind, whether it's coding, studying, verified scholarships, your CV, or an A4 SOP.`,
      heading: "",
      bullets: [],
      tip: "",
    };
  }

  if (/how\s+(are\s+you|r\s+u|you\s+doing|is\s+it\s+going)|you\s+good\??/.test(q)) {
    return {
      reply:
        "I'm doing great, thank you for asking! 😊 How about you — how's your day going? Whenever you're ready, we can chat about anything, find scholarships matching your CGPA, or work on your CV or SOP together.",
      heading: "",
      bullets: [],
      tip: "",
    };
  }

  if (/^(thanks?|thank\s+you|appreciate|bless\s+you|tysm)\b/.test(q)) {
    return {
      reply:
        "You're very welcome! 😊 Glad I could help — just ping me anytime you want to talk, check another scholarship, or polish an application.",
      heading: "",
      bullets: [],
      tip: "",
    };
  }

  if (/^(bye+|goodbye|see\s+you|later|good\s*night|gn)\b/.test(q)) {
    return {
      reply:
        "Take care! 👋 Wishing you an awesome day ahead — come back anytime you want to chat or check new verified opportunities.",
      heading: "",
      bullets: [],
      tip: "",
    };
  }

  if (/who\s+are\s+you|what\s+can\s+you\s+do|about\s+yourself/.test(q)) {
    return {
      reply:
        "I'm **Jomvera AI** — your friendly study, career, and everyday AI assistant! You can chat with me about almost anything, match with verified Nigerian & global scholarships, review your CV, or draft an A4 Statement of Purpose in PDF or Word.",
      heading: "",
      bullets: [],
      tip: "",
    };
  }

  if (/^what\s+(is|are|'s)\s+(a\s+|an\s+)?scholarships?\b|define\s+scholarship|meaning\s+of\s+scholarship/.test(q)) {
    return {
      reply:
        "A **scholarship** is financial aid awarded to a student to help pay for their education — such as tuition, accommodation, books, flights, or a monthly living stipend. Unlike a loan, **you don't have to pay a scholarship back**.\n\nScholarships are usually awarded based on:\n- **Academic merit** (strong grades / CGPA)\n- **Financial need** (supporting students who need funding help)\n- **Leadership, talent, or community impact** (e.g., Chevening, Mastercard Foundation)\n- **Specific courses or backgrounds** (e.g., STEM, engineering, women in tech, Nigerian public university students)\n\nWhenever you're ready, you can ask me to **\"find available scholarships\"** or check the **Verified Matches** tab to browse live opportunities you can actually apply for!",
      heading: "",
      bullets: [],
      tip: "",
    };
  }

  if (/^what\s+(is|are|'s)\s+(a\s+|an\s+)?(grant|fellowship|bursary)s?\b/.test(q)) {
    const term = q.includes("fellowship")
      ? "fellowship"
      : q.includes("bursary")
        ? "bursary"
        : "grant";
    const def =
      term === "fellowship"
        ? "A **fellowship** is a prestigious funded programme for graduates, researchers, or emerging leaders — usually combining tuition/stipend support with mentorship, training, and a strong global network (for example, Erasmus+ or Fulbright)."
        : term === "bursary"
          ? "A **bursary** is a non-repayable cash award typically given to help students cover tuition or living expenses based primarily on **financial need** (and sometimes local/state residency)."
          : "A **grant** is non-repayable funding given for a specific purpose — such as university study, research, a community project, or launching a startup (like the Tony Elumelu Foundation seed grant).";
    return {
      reply: `${def}\n\nWant me to compare it with scholarships or show live verified options open right now? Just ask!`,
      heading: "",
      bullets: [],
      tip: "",
    };
  }
  const country = profile?.country || "";
  const institution = profile?.institution || "";
  const level = profile?.academicLevel || "";
  const course = profile?.course || "";
  const cgpaText = profile?.cgpa
    ? `${profile.cgpa}/${profile.cgpaScale}`
    : "";
  const interests = profile?.interests || "your career goals";
  const profileLine =
    [level, course].filter(Boolean).join(" ") || "student";
  const institutionPhrase = institution ? ` at ${institution}` : "";
  const cgpaPhrase = cgpaText ? ` (${cgpaText})` : "";
  const countryLabel = country || "your country";
  const oppTitle = opp?.title || "your target scholarships and grants";
  const sponsor = opp?.sponsor || "the official provider";
  const isInternational = Boolean(
    opp?.location &&
      !/nigeria|all public universities, nigeria/i.test(opp.location)
  );

  if (
    /\bcv\b|resume|personal statement|statement of purpose|\bsop\b|motivation letter|cover letter|essay/.test(
      q
    )
  ) {
    return {
      heading: course
        ? `CV & Personal Statement Guide for ${course}${level ? ` (${level})` : ""}`
        : "CV & Personal Statement Guide",
      bullets: [
        `Headline Summary: "Ambitious ${profileLine}${institutionPhrase}${cgpaPhrase} focused on ${interests}."`,
        `CV Bullet Formula: Start with an action verb + what you built/researched + measurable outcome (e.g. campus project, competition, leadership, or internship).`,
        `Personal Statement Opening: Open with a real problem${country ? ` in ${country}` : " you care about"} connected to ${course || "your field"} that sparked your ambition.`,
        `Proof & Merit Section: Highlight your ${cgpaText ? `${cgpaText} standing` : "academic achievements"}, relevant coursework, technical/leadership skills, and community impact.`,
        `Future Vision: Explain clearly how ${oppTitle} bridges where you are today to the measurable impact you will deliver over the next 3–5 years.`,
      ],
      tip: `Keep your academic CV to 1–2 crisp pages (PDF) and tailor the final paragraph of your Statement of Purpose specifically to ${sponsor}'s mission.`,
    };
  }

  if (/internship|career|job|remote role|graduate|employ/.test(q)) {
    return {
      heading: course
        ? `Internship & Career Pathways for ${course}`
        : "Internship & Career Pathways",
      bullets: [
        `Target Remote & Pan-African Internships: Combine your ${course || "core"} fundamentals with ${interests} to apply for both local and global remote cohorts.`,
        `Build a Proof-of-Work Portfolio: Publish 2–3 real projects, case studies, or research summaries directly in Jomvera's Project Showcase to stand out to recruiters.`,
        `Leverage Graduate & Fellowship Pipelines: Start applying for structured internships and leadership fellowships early${level ? ` (from ${level} onward)` : ""}.`,
        `Target High-Growth Sectors: Sustainability, fintech, product design, data analysis, engineering, and entrepreneurship programmes actively recruit strong${cgpaText ? ` (${cgpaText})` : ""} candidates.`,
        `Collaborate Across Campuses: Use Jomvera's Collaborate posts to join interdisciplinary hackathon or startup teams.`,
      ],
      tip: `Apply early to rolling internship cohorts and link a clean portfolio or GitHub/LinkedIn right inside your Jomvera profile.`,
    };
  }

  if (
    /document|paper|require|upload|transcript|reference|passport/.test(q)
  ) {
    const baseDocs = [
      `Official academic transcript or current semester result sheet${cgpaText ? ` showing ${cgpaText}` : ""}${institutionPhrase}.`,
      `Proof of enrollment / student ID card${course || level ? ` (confirming ${[level, course].filter(Boolean).join(" in ")})` : ""}.`,
      `Tailored Statement of Purpose (1–2 pages) linking ${course || "your background"} and ${interests}.`,
      `Updated academic CV highlighting projects, leadership, campus initiatives, or entrepreneurship.`,
      `2 recommendation letters from lecturers, academic advisers, or project supervisors.`,
    ];
    if (
      isInternational ||
      /international|abroad|canada|uk|europe|passport/.test(q)
    ) {
      baseDocs.push(
        `Valid international passport (for overseas scholarships/fellowships) and English proficiency proof if requested by ${sponsor}.`
      );
    } else {
      baseDocs.push(
        `Valid national ID confirming ${countryLabel} residency and a recent passport photograph.`
      );
    }
    return {
      heading: `Documents needed for ${oppTitle}`,
      bullets: baseDocs,
      tip: opp?.deadline
        ? `Target deadline window: ${opp.deadline}. Prepare all PDF documents and referee letters at least 7–10 days early.`
        : `Prepare a reusable master CV, transcript PDF, and Statement of Purpose template so you can apply swiftly to Nigerian and international awards.`,
    };
  }

  if (/prepar|how to|apply|step|win|tip|stand out|deadline|interview/.test(q)) {
    return {
      heading: `How to prepare your application for ${oppTitle}`,
      bullets: [
        `Align your personal story: connect your ${course || "academic"} background${institutionPhrase} with real-world impact in ${interests}.`,
        `Quantify achievements early: highlight your ${cgpaText ? `${cgpaText} academic standing` : "academic record"}, campus leadership, or any community/startup projects.`,
        `Build a clean document folder (PDF format, clearly named files) at least 7–10 days before the deadline (${opp?.deadline || "check official closing date"}).`,
        `Ask 2 referees early (at least 2 weeks ahead) and send them your CV plus a short summary of ${oppTitle}.`,
        `Proofread every essay answer for clarity, specific goals, and direct answers to each prompt — then submit 48 hours early to avoid portal congestion.`,
      ],
      tip: isInternational
        ? `For international awards, start gathering transcripts, referee contacts, and passport validity months before the portal opens.`
        : `Keep a reusable master CV and Statement of Purpose template so you can tailor applications for local and international grants quickly.`,
    };
  }

  // Only show eligibility bullets when the user actually asked about qualifying/matching
  if (/(qualify|eligib|match|chance|fit for)/i.test(q)) {
    const qualPoints = [
      profile && (course || level || cgpaText || institution)
        ? `Academic standing: As a ${profileLine}${cgpaText ? ` with a ${cgpaText} CGPA` : ""}${institutionPhrase}, you fit the core academic profile sought by ${oppTitle}.`
        : `Share your course, level, school, and CGPA right here in chat and I'll check exactly how well you qualify for ${oppTitle}.`,
      country
        ? `Nationality & location: Your ${country} profile qualifies for both local national awards and pan-African/international scholarships open to ${country} applicants.`
        : `Nationality & eligibility: Most awards filter by nationality, degree level, and minimum CGPA — tell me yours anytime and I'll narrow them down.`,
      `Interest & goal alignment: Connecting your application to ${interests} strengthens your fit for merit scholarships, grants, fellowships, and innovation programmes.`,
    ];

    if (opp?.eligibility && opp.eligibility.length > 0) {
      qualPoints.push(
        `Provider eligibility highlights: ${opp.eligibility.slice(0, 3).join(" · ")}.`
      );
    }
    if (opp?.reward) {
      qualPoints.push(`Benefits & coverage: ${opp.reward}.`);
    }

    return {
      heading: `Why you may qualify for ${oppTitle}${opp?.matchScore ? ` (${opp.matchScore}% match)` : ""}`,
      bullets: qualPoints,
      tip: `Stand out by pairing your ${cgpaText ? `${cgpaText} record` : "achievements"} with measurable impact stories linked directly to ${oppTitle}.`,
    };
  }

  // Friendly natural conversational fallback — never dump eligibility bullets on unrelated chat
  return {
    reply: `I'm having a quick connection hiccup reaching my AI brain right now — try sending **"${question.slice(0, 80)}"** again in a moment! In the meantime, you can also browse live awards in the **Verified Matches** tab or ask me to check a scholarship.`,
    heading: "",
    bullets: [],
    tip: "",
  };
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id || null;
    } catch {
      userId = null;
    }
    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-assistant",
      userId,
      maxHits: userId ? 35 : 15,
      windowSeconds: 60,
    });
    if (limited) return limited;

    let quotaInfo = null;
    if (userId) {
      quotaInfo = await consumeUserAiQuota({
        userId,
        metric: "chat",
      });
      if (!quotaInfo.allowed) {
        return NextResponse.json(
          {
            error: buildQuotaExceededMessage({
              metric: "chat",
              limit: quotaInfo.limit,
              planName: quotaInfo.planName,
            }),
            code: "AI_QUOTA_EXCEEDED",
            upgradeUrl: "/pricing",
            quota: quotaInfo,
          },
          { status: 402, headers: NO_STORE_HEADERS }
        );
      }
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Please enter a question for Jomvera AI." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const record = body as Record<string, unknown>;
    const question = sanitizeText(record.question, 1200);
    if (!question) {
      return NextResponse.json(
        {
          error:
            "Ask Jomvera AI why you qualify, what documents you need, or how to prepare your application.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const profileRaw =
      record.profile && typeof record.profile === "object"
        ? (record.profile as Record<string, unknown>)
        : null;
    const parsedProfile: StudentAiProfile | null = profileRaw
      ? {
          country: sanitizeText(profileRaw.country, 80),
          institution: sanitizeText(profileRaw.institution, 160),
          academicLevel: sanitizeText(profileRaw.academicLevel, 60),
          course: sanitizeText(profileRaw.course, 140),
          cgpa: sanitizeText(profileRaw.cgpa, 12),
          cgpaScale:
            sanitizeText(profileRaw.cgpaScale, 8) === "4.00" ? "4.00" : "5.00",
          interests: sanitizeText(profileRaw.interests, 320),
          preferredFunding: sanitizeText(profileRaw.preferredFunding, 140),
        }
      : null;
    const hasProfileData = Boolean(
      parsedProfile &&
        (parsedProfile.country ||
          parsedProfile.institution ||
          parsedProfile.academicLevel ||
          parsedProfile.course ||
          parsedProfile.cgpa ||
          parsedProfile.interests ||
          parsedProfile.preferredFunding)
    );
    const profile: StudentAiProfile | null = hasProfileData
      ? parsedProfile
      : null;

    const oppRaw = record.opportunity as Record<string, unknown> | undefined;
    const opportunity: AssistantOpportunityContext | null = oppRaw
      ? {
          title: sanitizeText(oppRaw.title, 180) || undefined,
          sponsor: sanitizeText(oppRaw.sponsor, 120) || undefined,
          reward: sanitizeText(oppRaw.reward, 140) || undefined,
          location: sanitizeText(oppRaw.location, 140) || undefined,
          deadline: sanitizeText(oppRaw.deadline, 100) || undefined,
          eligibility: Array.isArray(oppRaw.eligibility)
            ? oppRaw.eligibility
                .map((item) => sanitizeText(item, 200))
                .filter(Boolean)
                .slice(0, 4)
            : [],
          highlights: Array.isArray(oppRaw.highlights)
            ? oppRaw.highlights
                .map((item) => sanitizeText(item, 200))
                .filter(Boolean)
                .slice(0, 4)
            : [],
          verifiedSource: Boolean(oppRaw.verifiedSource),
          matchScore:
            typeof oppRaw.matchScore === "number"
              ? Math.round(oppRaw.matchScore)
              : undefined,
          sourceUrl: sanitizeText(oppRaw.sourceUrl, 300) || undefined,
        }
      : null;

    const history: ChatTurn[] = Array.isArray(record.history)
      ? record.history
          .map((item) => {
            if (!item || typeof item !== "object") return null;
            const r = item as Record<string, unknown>;
            const role = r.role === "assistant" ? "assistant" : "user";
            const content = sanitizeText(r.content, 1200);
            return content ? ({ role, content } as ChatTurn) : null;
          })
          .filter((x): x is ChatTurn => x !== null)
          .slice(-12)
      : [];

    void logAiDemandEvent({
      eventType: "assistant",
      topic: question.slice(0, 100),
      course: profile?.course || "",
      country: profile?.country || "",
      academicLevel: profile?.academicLevel || "",
      cgpa: profile?.cgpa || "",
      cgpaScale: profile?.cgpaScale || "5.00",
      providerDomain: matchKnownProviderDomain(
        question,
        opportunity?.sponsor,
        opportunity?.title
      ),
    });

    const wantsStream =
      request.nextUrl.searchParams.get("stream") === "1" ||
      record.stream === true;

    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          const send = (obj: Record<string, unknown>) => {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(obj)}\n\n`)
            );
          };

          try {
            const useTools = shouldUseVerifiedDbTools(question);
            let geminiAnswer: {
              reply?: string;
              heading: string;
              bullets: string[];
              tip: string;
              sources: Array<{ title: string; url: string }>;
              grounded: boolean;
              toolsUsed?: string[];
              mediaCards?: Array<{
                slug?: string | null;
                title: string;
                sponsor: string;
                reward: string;
                deadline: string;
                location: string;
                officialUrl: string | null;
                photoUrl: string;
              }>;
              images?: Array<{
                title: string;
                imageUrl: string;
                pageUrl: string;
              }>;
            } | null = null;

            if (useTools) {
              const toolRes = await runGeminiToolChat({
                question,
                history,
                userId,
              });
              if (toolRes?.reply) {
                send({ type: "delta", text: toolRes.reply });
                geminiAnswer = {
                  reply: toolRes.reply,
                  heading: "",
                  bullets: [],
                  tip: "",
                  sources: toolRes.sources,
                  grounded: toolRes.sources.length > 0 || toolRes.toolsUsed.length > 0,
                  toolsUsed: toolRes.toolsUsed,
                  mediaCards: toolRes.mediaCards,
                  images: toolRes.images,
                };
              }
            }

            if (!geminiAnswer) {
              geminiAnswer = await streamGeminiAssistantResponse(
                { question, profile, opportunity, history },
                (delta) => {
                  if (delta) {
                    send({ type: "delta", text: delta });
                  }
                }
              );
            }

            const answer =
              geminiAnswer ||
              buildTailoredAnswer(question, profile, opportunity);

            send({
              type: "final",
              payload: {
                ok: true,
                question,
                opportunityTitle: opportunity?.title || null,
                poweredBy: geminiAnswer ? "gemini" : "builtin",
                grounded: Boolean(geminiAnswer?.grounded),
                sources: geminiAnswer?.sources || [],
                toolsUsed: geminiAnswer?.toolsUsed || [],
                mediaCards: geminiAnswer?.mediaCards || [],
                images: geminiAnswer?.images || [],
                reply: answer.reply || "",
                heading: answer.heading,
                bullets: answer.bullets,
                tip: answer.tip,
              },
            });
          } catch (err: unknown) {
            send({
              type: "error",
              error:
                err instanceof Error
                  ? err.message
                  : "Unable to get a response from Jomvera AI.",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const useTools = shouldUseVerifiedDbTools(question);
    const toolRes = useTools
      ? await runGeminiToolChat({ question, history, userId })
      : null;

    const geminiAnswer = toolRes?.reply
      ? {
          reply: toolRes.reply,
          heading: "",
          bullets: [] as string[],
          tip: "",
          sources: toolRes.sources,
          grounded: toolRes.sources.length > 0 || toolRes.toolsUsed.length > 0,
          toolsUsed: toolRes.toolsUsed,
          mediaCards: toolRes.mediaCards,
          images: toolRes.images,
        }
      : await generateGeminiAssistantAnswer({
          question,
          profile,
          opportunity,
          history,
        });

    const answer =
      geminiAnswer || buildTailoredAnswer(question, profile, opportunity);

    return NextResponse.json(
      {
        ok: true,
        question,
        opportunityTitle: opportunity?.title || null,
        poweredBy: geminiAnswer ? "gemini" : "builtin",
        grounded: Boolean(geminiAnswer?.grounded),
        sources: geminiAnswer?.sources || [],
        toolsUsed: (geminiAnswer as { toolsUsed?: string[] } | null)?.toolsUsed || [],
        mediaCards: (geminiAnswer as { mediaCards?: unknown[] } | null)?.mediaCards || [],
        images: (geminiAnswer as { images?: unknown[] } | null)?.images || [],
        reply: answer.reply || "",
        heading: answer.heading,
        bullets: answer.bullets,
        tip: answer.tip,
        quota: quotaInfo,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to get a response from Jomvera AI right now.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
