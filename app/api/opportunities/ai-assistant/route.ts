import { NextRequest, NextResponse } from "next/server";
import type { StudentAiProfile } from "@/lib/opportunities/ai-matcher";
import { generateGeminiAssistantAnswer } from "@/lib/opportunities/gemini-client";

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
): { heading: string; bullets: string[]; tip: string } {
  const q = question.toLowerCase();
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

  // 1. Documents / checklist intent
  if (/document|paper|require|upload|transcript|cv|resume|statement|essay|reference|passport/.test(q)) {
    const baseDocs = [
      `Official academic transcript or current semester result sheet showing ${cgpaText} from ${institution}.`,
      `Proof of enrollment / student ID card (confirming ${level} in ${course}).`,
      `Tailored Statement of Purpose (1–2 pages) linking ${course} and your interests in ${interests}.`,
      `Updated academic CV highlighting projects, leadership, campus initiatives, or entrepreneurship.`,
      `2 recommendation letters from lecturers, academic advisers, or project supervisors.`,
    ];
    if (isInternational || /international|abroad|canada|uk|europe|passport/.test(q)) {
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
      tip: opp?.verifiedSource
        ? `This listing is independently verified. Always double-check the exact file formats and size limits on ${sponsor}'s official portal before submitting.`
        : `Verify the exact document checklist on the provider's official website before paying any fees (legitimate scholarships rarely charge application fees).`,
    };
  }

  // 2. How to prepare / application strategy intent
  if (/prepar|how to|apply|step|win|tip|stand out|deadline|interview/.test(q)) {
    const prepSteps = [
      `Align your personal story: connect your ${course} background at ${institution} with real-world impact in ${interests}.`,
      `Quantify achievements early: highlight your ${cgpaText} academic standing, campus leadership, or any community/startup projects.`,
      `Build a clean document folder (PDF format, clearly named files) at least 7–10 days before the deadline (${opp?.deadline || "check official closing date"}).`,
      `Ask 2 referees early (at least 2 weeks ahead) and send them your CV plus a short summary of ${oppTitle}.`,
      `Proofread every essay answer for clarity, specific goals, and direct answers to each prompt — then submit 48 hours early to avoid portal congestion.`,
    ];
    return {
      heading: `How to prepare your application for ${oppTitle}`,
      bullets: prepSteps,
      tip: isInternational
        ? `For international awards, start gathering transcripts, referee contacts, and passport validity months before the portal opens.`
        : `Keep a reusable master CV and Statement of Purpose template so you can tailor applications for Nigerian and international grants quickly.`,
    };
  }

  // 3. Why do I qualify / eligibility intent (default)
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
    tip: opp?.verifiedSource
      ? `Independently verified source — confirm final deadline (${opp.deadline || "active window"}) directly on the official portal before applying.`
      : `AI-generated recommendation — confirm exact eligibility requirements directly on the official provider page.`,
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
    const question = sanitizeText(record.question, 500);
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

    const geminiAnswer = await generateGeminiAssistantAnswer({
      question,
      profile,
      opportunity,
    });

    const answer =
      geminiAnswer || buildTailoredAnswer(question, profile, opportunity);

    return NextResponse.json(
      {
        ok: true,
        question,
        opportunityTitle: opportunity?.title || null,
        poweredBy: geminiAnswer ? "gemini" : "builtin",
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
