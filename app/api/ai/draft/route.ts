import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import {
  buildQuotaExceededMessage,
  consumeUserAiQuota,
} from "@/lib/ai/entitlements";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";
import {
  EMPTY_FULL_STUDENT_PROFILE,
  mapDbRowToFullProfile,
  type FullStudentProfile,
} from "@/lib/opportunities/student-profile";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export type DraftDocumentKind =
  | "personal_statement"
  | "motivation_letter"
  | "sop"
  | "scholarship_essay"
  | "cv"
  | "recommendation_letter";

const DOC_LABELS: Record<DraftDocumentKind, string> = {
  personal_statement: "Personal Statement",
  motivation_letter: "Motivation Letter",
  sop: "Statement of Purpose",
  scholarship_essay: "Scholarship Essay",
  cv: "Academic CV / Resume",
  recommendation_letter: "Recommendation Letter Draft",
};

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-draft-v2",
      userId: user?.id || null,
      maxHits: user ? 15 : 5,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const rawKind = String(body.kind || "sop");
    const kind: DraftDocumentKind =
      rawKind in DOC_LABELS ? (rawKind as DraftDocumentKind) : "sop";
    const targetTitle = String(body.targetTitle || "Scholarship Application")
      .trim()
      .slice(0, 200);
    const sponsor = String(body.sponsor || "").trim().slice(0, 140);
    const essayPrompt = String(body.prompt || "").trim().slice(0, 1000);
    const regenerateNotes = String(body.regenerateNotes || "").trim().slice(0, 500);
    const useSavedProfile = body.useSavedProfile !== false;

    let quotaInfo = null;
    if (user?.id) {
      quotaInfo = await consumeUserAiQuota({
        userId: user.id,
        metric: "draft_export",
      });
      if (!quotaInfo.allowed) {
        return NextResponse.json(
          {
            error: buildQuotaExceededMessage({
              metric: "draft_export",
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

    let profile: FullStudentProfile = EMPTY_FULL_STUDENT_PROFILE;
    if (useSavedProfile && user) {
      const admin = createAdminClient();
      const { data } = await admin
        .from("student_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) profile = mapDbRowToFullProfile(data);
    }

    const factualFacts = [
      profile.fullName ? `Full Name: ${profile.fullName}` : "",
      profile.nationality || profile.country
        ? `Country/Nationality: ${profile.nationality || profile.country}`
        : "",
      profile.institution ? `Institution: ${profile.institution}` : "",
      profile.course ? `Course: ${profile.course}` : "",
      profile.academicLevel ? `Level: ${profile.academicLevel}` : "",
      profile.cgpa ? `CGPA: ${profile.cgpa}/${profile.cgpaScale}` : "",
      profile.graduationYear ? `Graduation Year: ${profile.graduationYear}` : "",
      profile.academicAchievements
        ? `Verified Achievements (student-provided): ${profile.academicAchievements}`
        : "",
      profile.skillsExtracurriculars
        ? `Skills & Extracurriculars: ${profile.skillsExtracurriculars}`
        : "",
      profile.careerInterests ? `Career Interests: ${profile.careerInterests}` : "",
      profile.preferredDestinations.length > 0
        ? `Preferred Destinations: ${profile.preferredDestinations.join(", ")}`
        : "",
    ].filter(Boolean);

    const prompt = [
      `You are Jomvera AI's ethical scholarship writing coach. Draft a compelling, authentic **${DOC_LABELS[kind]}** for "${targetTitle}"${sponsor ? ` (${sponsor})` : ""}.`,
      factualFacts.length > 0
        ? `ONLY use these factual student-provided details:\n${factualFacts.join("\n")}`
        : "No saved student details were provided. Use clear [bracketed placeholders] for personal facts.",
      essayPrompt ? `Specific essay/application prompt: ${essayPrompt}` : "",
      regenerateNotes ? `Refinement instructions from student: ${regenerateNotes}` : "",
      "STRICT INTEGRITY RULE: NEVER invent academic achievements, work experience, awards, grades, organization names, or personal stories. Whenever a specific detail is missing, insert a clear placeholder like [Insert 1 real project and measurable outcome].",
      'Return ONLY valid JSON: {"subject":"title/subject line","body":"clean formatted multi-paragraph text (no markdown hashes)","tips":["tip 1","tip 2","tip 3"]}',
    ]
      .filter(Boolean)
      .join("\n\n");

    const aiRes = await callGeminiJson<{
      subject: string;
      body: string;
      tips: string[];
    }>(prompt, {
      temperature: 0.45,
      useSearchGrounding: false,
      timeoutMs: 25000,
    });

    const fallbackName = profile.fullName || "[Your Full Name]";
    const fallbackInst = profile.institution || "[Your University / Institution]";
    const fallbackCourse = profile.course || "[Your Course of Study]";
    const draft = aiRes?.data?.body
      ? {
          kind,
          label: DOC_LABELS[kind],
          subject: aiRes.data.subject || `${DOC_LABELS[kind]} — ${targetTitle}`,
          body: aiRes.data.body.trim(),
          tips: Array.isArray(aiRes.data.tips) ? aiRes.data.tips.slice(0, 4) : [],
          poweredBy: "gemini" as const,
        }
      : {
          kind,
          label: DOC_LABELS[kind],
          subject: `${DOC_LABELS[kind]} — ${targetTitle}`,
          body: `${DOC_LABELS[kind]}\nTarget: ${targetTitle}${sponsor ? ` (${sponsor})` : ""}\n\nPrepared for ${fallbackName}, studying ${fallbackCourse} at ${fallbackInst}${profile.cgpa ? ` (CGPA: ${profile.cgpa}/${profile.cgpaScale})` : ""}.\n\n[Paragraph 1 — Motivation]: Explain in 3–4 sentences what sparked your interest in ${fallbackCourse} and why you are applying for ${targetTitle}.\n\n[Paragraph 2 — Proven Track Record]: ${profile.academicAchievements || "[Insert 1–2 real academic achievements, projects, or leadership roles — do not exaggerate]."}\n\n[Paragraph 3 — Future Impact]: Outline clearly how this opportunity connects to your 3–5 year goals${profile.careerInterests ? ` in ${profile.careerInterests}` : ""}.\n\nSincerely,\n${fallbackName}`,
          tips: [
            "Replace every bracketed placeholder with one real, verifiable fact from your experience.",
            "Keep paragraphs tight, specific, and aligned with the sponsor's mission.",
            "Review and proofread carefully before exporting to PDF or Word (.docx).",
          ],
          poweredBy: "builtin" as const,
        };

    return NextResponse.json({ ok: true, draft, quota: quotaInfo }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to generate document." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
