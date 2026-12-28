import { NextRequest, NextResponse } from "next/server";
import type { StudentAiProfile } from "@/lib/opportunities/ai-matcher";
import {
  draftApplicationDocumentWithGemini,
  type DraftDocumentResult,
} from "@/lib/opportunities/gemini-client";
import { logAiDemandEvent } from "@/lib/opportunities/ai-analytics";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { createClient } from "@/lib/supabase/server";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function sanitize(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function buildFallbackDraft(params: {
  kind: "sop" | "referee_email";
  profile: StudentAiProfile;
  title: string;
  sponsor: string;
  reward: string;
  deadline: string;
}): DraftDocumentResult {
  const { kind, profile, title, sponsor, reward, deadline } = params;
  const inst = profile.institution || "[Your University Name]";
  const course = profile.course || "[Your Course of Study]";
  const cgpa = profile.cgpa
    ? `${profile.cgpa}/${profile.cgpaScale}`
    : "[Your CGPA]";
  const interests =
    profile.interests || "technology, leadership, and community impact";

  if (kind === "referee_email") {
    return {
      kind,
      subject: `Request for Recommendation Letter — ${title}`,
      body: `Dear [Dr. / Prof. Lecturer's Last Name],

I hope this email finds you well. I am currently a ${profile.academicLevel} ${course} student at ${inst} (CGPA: ${cgpa}), and I enjoyed learning from your course on [Course Code / Topic].

I am applying for the ${title} (${sponsor}), which offers ${reward || "funding support"}. Because you know my academic performance and commitment firsthand, I would be deeply grateful if you could write a brief letter of recommendation supporting my application.

The application deadline is ${deadline || "[Insert Deadline]"}. To make this easy for you, I have attached my updated CV, latest transcript, and a short summary of my goals related to ${interests}.

Thank you very much for your time, guidance, and support.

Warm regards,
[Your Full Name]
[Your Matric / Student ID]
[Your Phone Number]`,
      tips: [
        "Send this at least 2 weeks before the deadline so your lecturer has enough time.",
        "Attach your CV and current transcript right away in the same email.",
        "Mention one specific project or grade from their class to make the letter stronger.",
      ],
      poweredBy: "builtin",
    };
  }

  return {
    kind,
    subject: `Statement of Purpose — ${title}`,
    body: `Growing up in ${profile.country || "Nigeria"} and studying ${course} at ${inst}, I became deeply motivated by how knowledge and innovation can create lasting opportunities for young people and local communities. That conviction has shaped my academic journey and driven me to apply for the ${title} sponsored by ${sponsor}.

As a ${profile.academicLevel} student maintaining a ${cgpa} CGPA, I have consistently combined academic excellence with practical initiative. Through my coursework and interest in ${interests}, I have worked on [insert 1 specific project, research paper, or campus initiative] where I achieved [insert measurable result or people impacted].

This opportunity (${reward || "scholarship support"}) directly aligns with my next milestone. It will enable me to deepen my technical and leadership skills, learn from peers across borders, and overcome financial barriers so I can focus fully on delivering high-impact work.

Looking ahead over the next three to five years, I aim to apply my training in ${course} to solve tangible challenges in ${profile.country || "Africa"} — building solutions, mentoring younger students, and giving back as a proud alumnus of the ${sponsor} network. Thank you for considering my application.

Sincerely,
[Your Full Name]`,
    tips: [
      "Replace both bracketed placeholders with one real project and one clear number.",
      "Keep paragraphs focused on: Why Me -> Why This Award -> Future Impact.",
      "Save as a clean PDF named FirstName_LastName_SOP.pdf before uploading.",
    ],
    poweredBy: "builtin",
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
      routeKey: "ai-draft",
      userId,
      maxHits: userId ? 15 : 6,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json(
        { error: "Invalid draft request." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const kind = body.kind === "referee_email" ? "referee_email" : "sop";
    const oppRaw = (body.opportunity || {}) as Record<string, unknown>;
    const title = sanitize(oppRaw.title, 180);
    const sponsor = sanitize(oppRaw.sponsor, 120) || "Scholarship Provider";
    if (!title) {
      return NextResponse.json(
        { error: "Opportunity title is required." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const p = (body.profile || {}) as Record<string, unknown>;
    const profile: StudentAiProfile = {
      country: sanitize(p.country, 80) || "Nigeria",
      institution: sanitize(p.institution, 160),
      academicLevel: sanitize(p.academicLevel, 60) || "300 level",
      course: sanitize(p.course, 140),
      cgpa: sanitize(p.cgpa, 12),
      cgpaScale: p.cgpaScale === "4.00" ? "4.00" : "5.00",
      interests: sanitize(p.interests, 320),
      preferredFunding:
        sanitize(p.preferredFunding, 140) ||
        "Fully funded scholarships and grants",
    };

    const reward = sanitize(oppRaw.reward, 140);
    const deadline = sanitize(oppRaw.deadline, 100);
    const eligibility = Array.isArray(oppRaw.eligibility)
      ? oppRaw.eligibility.map((e) => sanitize(e, 180)).filter(Boolean).slice(0, 4)
      : [];
    const extraNotes = sanitize(body.extraNotes, 400);

    void logAiDemandEvent({
      eventType: "draft",
      topic: `${kind === "sop" ? "SOP Draft" : "Referee Email"} · ${title}`,
      course: profile.course,
      country: profile.country,
      academicLevel: profile.academicLevel,
      cgpa: profile.cgpa,
      cgpaScale: profile.cgpaScale,
    });

    const geminiDraft = await draftApplicationDocumentWithGemini({
      kind,
      profile,
      opportunity: { title, sponsor, reward, deadline, eligibility },
      extraNotes: extraNotes || undefined,
    });

    const draft =
      geminiDraft ||
      buildFallbackDraft({ kind, profile, title, sponsor, reward, deadline });

    return NextResponse.json(
      { ok: true, draft },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to generate draft right now.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
