import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import {
  buildQuotaExceededMessage,
  consumeUserAiQuota,
} from "@/lib/ai/entitlements";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const CANDIDATE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
];

const gradeSchema = z.object({
  text: z
    .string()
    .trim()
    .min(60, "Paste at least 60 characters of your SOP or essay to grade.")
    .max(12000, "Maximum 12,000 characters."),
  targetScholarship: z.string().trim().max(180).optional().default(""),
  wordLimit: z.number().int().min(100).max(5000).optional().nullable(),
});

export interface SopRubricCriterion {
  name: string;
  score: number; // 1 - 10
  feedback: string;
}

export interface SopGradeResult {
  overallScore: number; // 0 - 100
  verdict: "Ready to Submit" | "Almost Ready" | "Needs Revision";
  wordCount: number;
  summary: string;
  criteria: SopRubricCriterion[];
  strengths: string[];
  priorityFixes: string[];
  clichesFound: string[];
}

const COMMON_CLICHES = [
  "since childhood",
  "ever since i was a child",
  "from a tender age",
  "passion for",
  "passionate about",
  "dream come true",
  "beacon of hope",
  "give back to society",
  "in conclusion",
  "i have always been",
  "hardworking and dedicated",
];

function buildFallbackGrade(
  text: string,
  targetScholarship: string,
  wordLimit: number | null
): SopGradeResult {
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = text.toLowerCase();
  const hasNumbers = /\d+%?/.test(text);
  const hasParagraphs = text.split(/\n\s*\n/).filter(Boolean).length >= 3;
  const clichesFound = COMMON_CLICHES.filter((c) => lower.includes(c));
  const mentionsTarget = targetScholarship
    ? lower.includes(targetScholarship.toLowerCase().split(" ")[0] || "")
    : false;

  const lengthScore =
    wordLimit && wordCount > wordLimit
      ? 5
      : wordCount >= 250 && wordCount <= 1000
        ? 8
        : wordCount >= 120
          ? 6
          : 4;
  const clarityScore = hasParagraphs ? 7 : 5;
  const fitScore = mentionsTarget || !targetScholarship ? 7 : 5;
  const impactScore = hasNumbers ? 8 : 5;
  const originalityScore = Math.max(4, 9 - clichesFound.length * 2);

  const overall = Math.round(
    ((clarityScore + fitScore + impactScore + originalityScore + lengthScore) / 50) *
      100
  );

  return {
    overallScore: overall,
    verdict:
      overall >= 78
        ? "Ready to Submit"
        : overall >= 58
          ? "Almost Ready"
          : "Needs Revision",
    wordCount,
    summary:
      "Quick rubric check completed. Strengthen quantified impact and tailor your opening hook directly to the scholarship committee's priorities.",
    criteria: [
      {
        name: "Clarity & Flow",
        score: clarityScore,
        feedback: hasParagraphs
          ? "Clear multi-paragraph flow — keep sentences punchy and direct."
          : "Break your essay into 4–5 clear paragraphs (hook, evidence, goals, fit, close).",
      },
      {
        name: "Scholarship Fit",
        score: fitScore,
        feedback: targetScholarship
          ? mentionsTarget
            ? `References ${targetScholarship} directly — connect your goals to their selection mission.`
            : `Add 1–2 explicit sentences linking your goals to ${targetScholarship}'s priorities.`
          : "State why this exact program fits your academic path.",
      },
      {
        name: "Measurable Impact",
        score: impactScore,
        feedback: hasNumbers
          ? "Includes concrete numbers/results — committees love verifiable outcomes."
          : "Add real numbers (e.g., CGPA, users reached, hours volunteered, project outcomes).",
      },
      {
        name: "Originality & Anti-Cliché",
        score: originalityScore,
        feedback:
          clichesFound.length === 0
            ? "Clean, authentic voice with no obvious generic clichés detected."
            : `Replace overused phrases (${clichesFound.slice(0, 3).join(", ")}) with one concrete story.`,
      },
      {
        name: "Structure & Word Limit",
        score: lengthScore,
        feedback:
          wordLimit && wordCount > wordLimit
            ? `Currently ${wordCount} words — trim ${wordCount - wordLimit} words to meet the ${wordLimit}-word cap.`
            : `${wordCount} words — well balanced for most scholarship essays.`,
      },
    ],
    strengths: [
      hasParagraphs
        ? "Organized structure across multiple paragraphs."
        : "Solid initial draft ready for paragraph structuring.",
      hasNumbers
        ? "Uses measurable facts to back up claims."
        : "Clear baseline motivation you can sharpen with metrics.",
    ],
    priorityFixes: [
      !hasNumbers
        ? "Add at least 2 real measurable outcomes (never invent achievements)."
        : "Tighten verbs and remove passive filler sentences.",
      clichesFound.length > 0
        ? `Cut clichés like "${clichesFound[0]}" and open with a specific moment or problem you solved.`
        : "Double-check your final paragraph ends with a clear 3–5 year impact goal.",
      wordLimit && wordCount > wordLimit
        ? `Trim down to <= ${wordLimit} words before submitting.`
        : "Proofread names, dates, and the scholarship provider's exact title.",
    ],
    clichesFound,
  };
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const limited = await enforceAiRateLimit({
    request,
    routeKey: "grade-sop",
    userId: user?.id || null,
    maxHits: 12,
    windowSeconds: 600,
  });
  if (limited) return limited;

  try {
    const raw = await request.json().catch(() => null);
    const parsed = gradeSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid SOP text." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { text, targetScholarship, wordLimit } = parsed.data;
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    let quotaInfo = null;
    if (user?.id) {
      quotaInfo = await consumeUserAiQuota({
        userId: user.id,
        metric: "sop_grade",
      });
      if (!quotaInfo.allowed) {
        return NextResponse.json(
          {
            error: buildQuotaExceededMessage({
              metric: "sop_grade",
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
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          ok: true,
          source: "rubric_fallback",
          quota: quotaInfo,
          result: buildFallbackGrade(text, targetScholarship, wordLimit ?? null),
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const prompt = [
      "You are a strict, encouraging international scholarship selection committee reviewer.",
      `Grade the following SOP / Personal Statement${targetScholarship ? ` for "${targetScholarship}"` : ""}${wordLimit ? ` (Target word limit: ${wordLimit} words)` : ""}.`,
      `Actual word count: ${wordCount}.`,
      "STRICT RULES:",
      "- Never fabricate achievements, grades, or stories.",
      "- Score honestly across these EXACT 5 criteria (1-10 integers): Clarity & Flow, Scholarship Fit, Measurable Impact, Originality & Anti-Cliché, Structure & Word Limit.",
      "- Identify cliché phrases found verbatim in the text.",
      "- Return ONLY valid JSON matching this schema:",
      '{"overallScore": 0-100, "verdict": "Ready to Submit"|"Almost Ready"|"Needs Revision", "summary": "1-2 sentences", "criteria": [{"name": "...", "score": 1-10, "feedback": "1 concise sentence"}], "strengths": ["..."], "priorityFixes": ["..."], "clichesFound": ["..."]}',
      "",
      "ESSAY:",
      text,
    ].join("\n");

    for (const model of CANDIDATE_MODELS) {
      try {
        const res = await fetch(`${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 1000,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(18000),
        });
        if (!res.ok) continue;
        const json = await res.json();
        const rawText =
          json?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text || "")
            .join("") || "";
        const clean = rawText
          .replace(/^```json\s*/i, "")
          .replace(/```$/i, "")
          .trim();
        const data = JSON.parse(clean) as Partial<SopGradeResult>;
        if (!Array.isArray(data.criteria) || data.criteria.length === 0) continue;

        const score = Math.max(0, Math.min(100, Math.round(Number(data.overallScore || 0))));
        const verdict: SopGradeResult["verdict"] =
          score >= 78
            ? "Ready to Submit"
            : score >= 58
              ? "Almost Ready"
              : "Needs Revision";

        return NextResponse.json(
          {
            ok: true,
            source: "gemini",
            quota: quotaInfo,
            result: {
              overallScore: score,
              verdict,
              wordCount,
              summary: String(data.summary || ""),
              criteria: data.criteria.slice(0, 5).map((c) => ({
                name: String(c.name || "Criterion"),
                score: Math.max(1, Math.min(10, Math.round(Number(c.score || 5)))),
                feedback: String(c.feedback || ""),
              })),
              strengths: Array.isArray(data.strengths) ? data.strengths.map(String).slice(0, 4) : [],
              priorityFixes: Array.isArray(data.priorityFixes)
                ? data.priorityFixes.map(String).slice(0, 5)
                : [],
              clichesFound: Array.isArray(data.clichesFound)
                ? data.clichesFound.map(String).slice(0, 6)
                : [],
            } satisfies SopGradeResult,
          },
          { headers: NO_STORE_HEADERS }
        );
      } catch {
        continue;
      }
    }

    return NextResponse.json(
      {
        ok: true,
        source: "rubric_fallback",
        quota: quotaInfo,
        result: buildFallbackGrade(text, targetScholarship, wordLimit ?? null),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to grade SOP." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
