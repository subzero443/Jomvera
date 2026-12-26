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
import { logAiDemandEvent } from "@/lib/opportunities/ai-analytics";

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
  profile: StudentAiProfile,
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
      reply: `${timeGreet} How are you doing today? 😊 I'm Jomvera AI — talk to me like a friend about anything on your mind, whether it's verified scholarships, your CV, an A4 SOP, or just brainstorming ideas.`,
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
        "I'm Jomvera AI — your friendly study, career, and everyday thinking partner on Jomvera! You can chat with me casually, ask deep questions on almost any topic, match with verified Nigerian & global scholarships, review your CV, or draft an A4 Statement of Purpose in PDF or Word.",
      heading: "",
      bullets: [],
      tip: "",
    };
  }
  const country = profile.country || "Nigeria";
  const institution = profile.institution || "your institution";
  const level = profile.academicLevel || "your current level";
  const course = profile.course || "your course of study";
  const cgpaText = profile.cgpa
    ? `${profile.cgpa}/${profile.cgpaScale}`
    : "your current CGPA";
  const interests = profile.interests || "your career goals";
  const oppTitle = opp?.title || "your top matched scholarships and grants";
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
      heading: `CV & Personal Statement Guide for ${course} (${level})`,
      bullets: [
        `Headline Summary: "High-achieving ${level} ${course} student at ${institution} (${cgpaText}) passionate about ${interests}."`,
        `CV Bullet Formula: Start with an action verb + what you built/researched + measurable outcome (e.g. campus project, competition, leadership, or internship).`,
        `Personal Statement Opening: Open with a real problem in ${country} or Africa connected to ${course} that sparked your ambition.`,
        `Proof & Merit Section: Highlight your ${cgpaText} standing, relevant coursework, technical/leadership skills, and community impact.`,
        `Future Vision: Explain clearly how ${oppTitle} bridges where you are today to the measurable impact you will deliver over the next 3–5 years.`,
      ],
      tip: `Keep your academic CV to 1–2 crisp pages (PDF) and tailor the final paragraph of your Statement of Purpose specifically to ${sponsor}'s mission.`,
    };
  }

  if (/internship|career|job|remote role|graduate|employ/.test(q)) {
    return {
      heading: `Internship & Career Pathways for ${course}`,
      bullets: [
        `Target Remote & Pan-African Internships: Combine your ${course} fundamentals with ${interests} to apply for both local Nigerian firms and global remote cohorts.`,
        `Build a Proof-of-Work Portfolio: Publish 2–3 real projects, case studies, or research summaries directly in Jomvera's Project Showcase to stand out to recruiters.`,
        `Leverage Graduate & Fellowship Pipelines: Start applying for structured internships and leadership fellowships from ${level} onward.`,
        `Target High-Growth Sectors: Sustainability, smart cities/GIS, fintech, product design, data analysis, and entrepreneurship programmes actively recruit strong ${cgpaText} students.`,
        `Collaborate Across Campuses: Use Jomvera's Collaborate posts to join interdisciplinary hackathon or startup teams.`,
      ],
      tip: `Apply early to rolling internship cohorts and link a clean portfolio or GitHub/LinkedIn right inside your Jomvera profile.`,
    };
  }

  if (
    /document|paper|require|upload|transcript|reference|passport/.test(q)
  ) {
    const baseDocs = [
      `Official academic transcript or current semester result sheet showing ${cgpaText} from ${institution}.`,
      `Proof of enrollment / student ID card (confirming ${level} in ${course}).`,
      `Tailored Statement of Purpose (1–2 pages) linking ${course} and your interests in ${interests}.`,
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
        `Valid national ID (NIN/Voter's Card/Passport) confirming ${country} residency and a recent passport photograph.`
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
        `Align your personal story: connect your ${course} background at ${institution} with real-world impact in ${interests}.`,
        `Quantify achievements early: highlight your ${cgpaText} academic standing, campus leadership, or any community/startup projects.`,
        `Build a clean document folder (PDF format, clearly named files) at least 7–10 days before the deadline (${opp?.deadline || "check official closing date"}).`,
        `Ask 2 referees early (at least 2 weeks ahead) and send them your CV plus a short summary of ${oppTitle}.`,
        `Proofread every essay answer for clarity, specific goals, and direct answers to each prompt — then submit 48 hours early to avoid portal congestion.`,
      ],
      tip: isInternational
        ? `For international awards, start gathering transcripts, referee contacts, and passport validity months before the portal opens.`
        : `Keep a reusable master CV and Statement of Purpose template so you can tailor applications for Nigerian and international grants quickly.`,
    };
  }

  const qualPoints = [
    `Academic standing: As a ${level} ${course} student${profile.cgpa ? ` with a ${cgpaText} CGPA` : ""} at ${institution}, you fit the core academic profile sought by ${oppTitle}.`,
    `Nationality & location: Your ${country} profile qualifies for both Nigerian national awards and pan-African/international scholarships open to ${country} applicants.`,
    `Interest & goal alignment: Your focus on ${interests} strengthens your fit for merit scholarships, grants, fellowships, and innovation programmes.`,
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
    tip: `Stand out by pairing your ${cgpaText} record with measurable impact stories (campus projects, leadership, or entrepreneurship initiatives) linked directly to ${oppTitle}.`,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Please enter a question for Jomvera AI." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const record = body as Record<string, unknown>;
    const question = sanitizeText(record.question, 600);
    if (!question) {
      return NextResponse.json(
        {
          error:
            "Ask Jomvera AI why you qualify, what documents you need, or how to prepare your application.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const profileRaw = (record.profile || {}) as Record<string, unknown>;
    const profile: StudentAiProfile = {
      country: sanitizeText(profileRaw.country, 80) || "Nigeria",
      institution: sanitizeText(profileRaw.institution, 160),
      academicLevel: sanitizeText(profileRaw.academicLevel, 60) || "300 level",
      course: sanitizeText(profileRaw.course, 140),
      cgpa: sanitizeText(profileRaw.cgpa, 12),
      cgpaScale:
        sanitizeText(profileRaw.cgpaScale, 8) === "4.00" ? "4.00" : "5.00",
      interests: sanitizeText(profileRaw.interests, 320),
      preferredFunding:
        sanitizeText(profileRaw.preferredFunding, 140) ||
        "Fully funded scholarships and grants",
    };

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
            const content = sanitizeText(r.content, 600);
            return content ? ({ role, content } as ChatTurn) : null;
          })
          .filter((x): x is ChatTurn => x !== null)
          .slice(-6)
      : [];

    void logAiDemandEvent({
      eventType: "assistant",
      topic: question.slice(0, 100),
      course: profile.course,
      country: profile.country,
      academicLevel: profile.academicLevel,
      cgpa: profile.cgpa,
      cgpaScale: profile.cgpaScale,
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
            let chunkCount = 0;
            const geminiAnswer = await streamGeminiAssistantResponse(
              { question, profile, opportunity, history },
              () => {
                chunkCount += 1;
                if (chunkCount % 2 === 1) {
                  send({ type: "progress", chunks: chunkCount });
                }
              }
            );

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

    const geminiAnswer = await generateGeminiAssistantAnswer({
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
        reply: answer.reply || "",
        heading: answer.heading,
        bullets: answer.bullets,
        tip: answer.tip,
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
