import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";
import {
  buildQuotaExceededMessage,
  consumeUserAiQuota,
} from "@/lib/ai/entitlements";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const atsSchema = z.object({
  cvText: z
    .string()
    .trim()
    .min(60, "Paste at least 60 characters of your CV or resume.")
    .max(15000),
  targetDescription: z
    .string()
    .trim()
    .min(40, "Paste the job, internship, or fellowship description.")
    .max(10000),
  targetTitle: z.string().trim().max(180).optional().default(""),
});

export interface AtsMatchResult {
  score: number;
  verdict: "Strong Match" | "Good Match" | "Needs Tailoring";
  summary: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  rewrittenBullets: Array<{
    original: string;
    improved: string;
    reason: string;
  }>;
  nextSteps: string[];
}

const STOP_WORDS = new Set([
  "about", "above", "after", "again", "against", "along", "among", "around",
  "because", "before", "being", "below", "between", "could", "during", "every",
  "first", "found", "great", "including", "into", "large", "learn", "looks",
  "other", "should", "since", "skills", "small", "someone", "still", "strong",
  "their", "there", "these", "thing", "think", "those", "through", "under",
  "using", "where", "which", "while", "within", "without", "would", "years",
  "ability", "apply", "build", "candidate", "company", "experience", "ideal",
  "looking", "preferred", "required", "role", "team", "understanding", "work",
  "working", "must", "will", "with", "from", "have", "that", "this", "your",
]);

function buildFallbackAts(
  cvText: string,
  jdText: string,
  targetTitle: string
): AtsMatchResult {
  const cvLower = cvText.toLowerCase();
  const rawTokens = jdText
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 4 && !STOP_WORDS.has(t));

  const freq = new Map<string, number>();
  for (const t of rawTokens) freq.set(t, (freq.get(t) || 0) + 1);
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([k]) => k);

  const matched = topKeywords.filter((k) => cvLower.includes(k));
  const missing = topKeywords.filter((k) => !cvLower.includes(k));
  const score =
    topKeywords.length > 0
      ? Math.max(28, Math.min(96, Math.round((matched.length / topKeywords.length) * 100)))
      : 60;

  return {
    score,
    verdict:
      score >= 76
        ? "Strong Match"
        : score >= 52
          ? "Good Match"
          : "Needs Tailoring",
    summary: `Found ${matched.length} of ${topKeywords.length} priority keywords from ${targetTitle || "the opportunity description"} inside your CV. Focus on truthfully weaving relevant missing keywords into measurable impact bullets.`,
    matchedKeywords: matched.slice(0, 10),
    missingKeywords: missing.slice(0, 10),
    rewrittenBullets: [
      {
        original: "Responsible for working on team projects and tasks.",
        improved:
          "Collaborated on [Project Name] using [Actual Tool/Skill], contributing to [Real Measurable Outcome].",
        reason: "Action verb + real tool + measurable outcome passes both ATS and human screeners.",
      },
    ],
    nextSteps: [
      "Add missing keywords ONLY where you genuinely have that skill or coursework.",
      "Start every CV bullet with a strong action verb (Built, Led, Automated, Researched, Analyzed).",
      "Keep formatting clean single-column PDF with consistent dates and zero tables.",
    ],
  };
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-ats-match",
      userId: user?.id || null,
      maxHits: 12,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const raw = await request.json().catch(() => null);
    const parsed = atsSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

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

    const { cvText, targetDescription, targetTitle } = parsed.data;
    const prompt = [
      "You are Jomvera AI's senior ATS CV strategist & ethical career coach.",
      `Compare this student's CV against the target opportunity${targetTitle ? ` ("${targetTitle}")` : ""}.`,
      "STRICT INTEGRITY RULE: NEVER invent skills, work experience, tools, degrees, or numbers not present in the CV. Use [bracketed placeholders] if a metric is missing.",
      'Return ONLY valid JSON: {"score":0-100,"verdict":"Strong Match"|"Good Match"|"Needs Tailoring","summary":"1-2 sentences","matchedKeywords":["..."],"missingKeywords":["..."],"rewrittenBullets":[{"original":"verbatim weak bullet from CV","improved":"stronger rewritten version using only real facts","reason":"why it scores higher"}],"nextSteps":["..."]}',
      "",
      "TARGET OPPORTUNITY / DESCRIPTION:",
      targetDescription.slice(0, 5000),
      "",
      "STUDENT CV:",
      cvText.slice(0, 6000),
    ].join("\n");

    const aiRes = await callGeminiJson<AtsMatchResult>(prompt, {
      temperature: 0.25,
      timeoutMs: 22000,
    });

    const result: AtsMatchResult = aiRes?.data?.score !== undefined
      ? {
          score: Math.max(0, Math.min(100, Math.round(Number(aiRes.data.score || 0)))),
          verdict:
            aiRes.data.verdict === "Strong Match" ||
            aiRes.data.verdict === "Good Match"
              ? aiRes.data.verdict
              : "Needs Tailoring",
          summary: String(aiRes.data.summary || ""),
          matchedKeywords: Array.isArray(aiRes.data.matchedKeywords)
            ? aiRes.data.matchedKeywords.map(String).slice(0, 12)
            : [],
          missingKeywords: Array.isArray(aiRes.data.missingKeywords)
            ? aiRes.data.missingKeywords.map(String).slice(0, 12)
            : [],
          rewrittenBullets: Array.isArray(aiRes.data.rewrittenBullets)
            ? aiRes.data.rewrittenBullets.slice(0, 4).map((b) => ({
                original: String(b.original || ""),
                improved: String(b.improved || ""),
                reason: String(b.reason || ""),
              }))
            : [],
          nextSteps: Array.isArray(aiRes.data.nextSteps)
            ? aiRes.data.nextSteps.map(String).slice(0, 4)
            : [],
        }
      : buildFallbackAts(cvText, targetDescription, targetTitle);

    return NextResponse.json(
      { ok: true, result, poweredBy: aiRes ? "gemini" : "builtin", quota: quotaInfo },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run ATS match." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
