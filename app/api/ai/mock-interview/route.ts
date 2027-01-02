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

const requestSchema = z.object({
  mode: z.enum(["question", "evaluate"]),
  opportunityTitle: z.string().trim().min(2).max(200),
  sponsor: z.string().trim().max(150).optional().default(""),
  roleType: z
    .enum(["scholarship", "graduate_role", "internship", "fellowship", "hackathon"])
    .optional()
    .default("scholarship"),
  questionNumber: z.number().int().min(1).max(8).optional().default(1),
  question: z.string().trim().max(600).optional().default(""),
  answer: z.string().trim().max(3000).optional().default(""),
  history: z
    .array(
      z.object({
        question: z.string().max(400),
        answer: z.string().max(1000),
      })
    )
    .max(6)
    .optional()
    .default([]),
});

export interface InterviewEvaluation {
  overallScore: number;
  clarity: number;
  structure: number;
  confidence: number;
  strengths: string[];
  improvements: string[];
  strongerExample: string;
  nextQuestion: string;
  nextFocus: string;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-mock-interview",
      userId: user?.id || null,
      maxHits: 20,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const raw = await request.json().catch(() => null);
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid interview request." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { mode, opportunityTitle, sponsor, roleType, questionNumber, question, answer, history } =
      parsed.data;

    let quotaInfo = null;
    if (user?.id && mode === "evaluate") {
      quotaInfo = await consumeUserAiQuota({
        userId: user.id,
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

    if (mode === "question") {
      const prompt = [
        `You are a realistic, encouraging panel interviewer for "${opportunityTitle}"${sponsor ? ` (${sponsor})` : ""} — category: ${roleType.replace("_", " ")}.`,
        history.length > 0
          ? `Previous questions asked:\n${history.map((h, i) => `${i + 1}. ${h.question}`).join("\n")}`
          : "This is the opening interview question.",
        `Generate question #${questionNumber} — concise, authentic, and specific to what real selection committees ask.`,
        'Return ONLY valid JSON: {"question":"...","focus":"1-3 word theme (e.g. Leadership, Motivation, Impact)","tip":"1 short tip for answering using STAR"}',
      ].join("\n\n");

      const aiRes = await callGeminiJson<{
        question: string;
        focus: string;
        tip: string;
      }>(prompt, { temperature: 0.5, timeoutMs: 16000 });

      const fallbackQuestions = [
        {
          question: `Tell us about a real problem you noticed on campus or in your community and the concrete steps you took to address it.`,
          focus: "Leadership & Impact",
          tip: "Use STAR: Situation → Task → Action → measurable Result.",
        },
        {
          question: `Why are you specifically applying for ${opportunityTitle}, and how does it fit your 3-year goal?`,
          focus: "Fit & Clarity",
          tip: "Link one real experience from your background directly to this program's mission.",
        },
        {
          question: `Describe a time a project or plan failed. What changed in how you work afterward?`,
          focus: "Resilience",
          tip: "Own the mistake briefly, then spend 70% of your answer on what you learned and improved.",
        },
      ];
      const fb = fallbackQuestions[(questionNumber - 1) % fallbackQuestions.length];

      return NextResponse.json(
        {
          ok: true,
          question: aiRes?.data?.question || fb.question,
          focus: aiRes?.data?.focus || fb.focus,
          tip: aiRes?.data?.tip || fb.tip,
          poweredBy: aiRes ? "gemini" : "builtin",
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Evaluate mode
    if (answer.trim().length < 15) {
      return NextResponse.json(
        { error: "Please type a slightly longer answer (at least 15 characters)." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const evalPrompt = [
      `You are an expert ${roleType.replace("_", " ")} interview coach evaluating a candidate's answer for "${opportunityTitle}"${sponsor ? ` (${sponsor})` : ""}.`,
      `INTERVIEWER QUESTION: ${question}`,
      `CANDIDATE ANSWER: ${answer}`,
      "Score honestly (1-10 integers) on clarity, structure (STAR), and confidence/specificity. NEVER invent achievements in strongerExample — use [brackets] for missing facts.",
      'Return ONLY valid JSON: {"overallScore":0-100,"clarity":1-10,"structure":1-10,"confidence":1-10,"strengths":["..."],"improvements":["..."],"strongerExample":"1 concise upgraded response framework","nextQuestion":"follow-up question #'+ (questionNumber + 1) +'","nextFocus":"1-3 word theme"}',
    ].join("\n\n");

    const aiRes = await callGeminiJson<InterviewEvaluation>(evalPrompt, {
      temperature: 0.3,
      timeoutMs: 20000,
    });

    const words = answer.trim().split(/\s+/).length;
    const evaluation: InterviewEvaluation = aiRes?.data?.overallScore !== undefined
      ? {
          overallScore: Math.max(0, Math.min(100, Math.round(Number(aiRes.data.overallScore || 65)))),
          clarity: Math.max(1, Math.min(10, Math.round(Number(aiRes.data.clarity || 6)))),
          structure: Math.max(1, Math.min(10, Math.round(Number(aiRes.data.structure || 6)))),
          confidence: Math.max(1, Math.min(10, Math.round(Number(aiRes.data.confidence || 6)))),
          strengths: Array.isArray(aiRes.data.strengths) ? aiRes.data.strengths.map(String).slice(0, 3) : [],
          improvements: Array.isArray(aiRes.data.improvements) ? aiRes.data.improvements.map(String).slice(0, 3) : [],
          strongerExample: String(aiRes.data.strongerExample || ""),
          nextQuestion: String(
            aiRes.data.nextQuestion ||
              `What measurable result do you hope to achieve within 2 years after completing ${opportunityTitle}?`
          ),
          nextFocus: String(aiRes.data.nextFocus || "Future Impact"),
        }
      : {
          overallScore: words >= 45 ? 74 : 58,
          clarity: words >= 30 ? 7 : 6,
          structure: words >= 45 ? 7 : 5,
          confidence: /\d/.test(answer) ? 8 : 6,
          strengths: ["Direct, relevant attempt answering the prompt."],
          improvements: [
            "Structure your answer with STAR (Situation, Task, Action, Result).",
            "Add one real number or measurable outcome to make your answer memorable.",
          ],
          strongerExample:
            "In [specific situation], I was responsible for [goal]. I took [2 concrete actions], which led to [real measurable result]. That experience prepared me for " +
            opportunityTitle +
            ".",
          nextQuestion: `If selected for ${opportunityTitle}, what concrete contribution will you make in your first year?`,
          nextFocus: "Value & Impact",
        };

    return NextResponse.json(
      { ok: true, evaluation, poweredBy: aiRes ? "gemini" : "builtin", quota: quotaInfo },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interview coach error." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
