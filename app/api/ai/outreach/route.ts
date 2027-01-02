import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const outreachSchema = z.object({
  mode: z.enum(["financial_aid", "cold_email"]),
  // financial_aid fields
  courseName: z.string().trim().max(200).optional().default(""),
  platform: z.string().trim().max(100).optional().default("Coursera"),
  background: z.string().trim().max(1200).optional().default(""),
  goal: z.string().trim().max(1200).optional().default(""),
  // cold_email fields
  recipientType: z
    .enum(["professor", "lab_lead", "hackathon_teammate", "startup_founder"])
    .optional()
    .default("professor"),
  recipientName: z.string().trim().max(120).optional().default(""),
  topic: z.string().trim().max(300).optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-outreach",
      userId: user?.id || null,
      maxHits: 15,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const raw = await request.json().catch(() => null);
    const parsed = outreachSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const d = parsed.data;

    if (d.mode === "financial_aid") {
      if (!d.courseName.trim()) {
        return NextResponse.json(
          { error: "Enter the course or certification name." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      const prompt = [
        `Draft honest, compelling ${d.platform} Financial Aid answers for the course "${d.courseName}".`,
        d.background ? `Student background: ${d.background}` : "",
        d.goal ? `Career goal: ${d.goal}` : "",
        "STRICT RULE: Keep it completely truthful and genuine (~150 words each). Never invent income figures or fake hardships — use [bracketed placeholders] if needed.",
        'Return ONLY valid JSON: {"reasonApplying":"why applying for financial aid","careerGoals":"how this course helps achieve goals","contribution":"how you plan to finish & share impact"}',
      ]
        .filter(Boolean)
        .join("\n\n");

      const aiRes = await callGeminiJson<{
        reasonApplying: string;
        careerGoals: string;
        contribution: string;
      }>(prompt, { temperature: 0.4, timeoutMs: 18000 });

      return NextResponse.json(
        {
          ok: true,
          mode: "financial_aid",
          poweredBy: aiRes ? "gemini" : "builtin",
          result: aiRes?.data || {
            reasonApplying: `I am currently ${d.background || "[your current academic/early-career stage]"} and strongly motivated to complete ${d.courseName} on ${d.platform}. At this stage, paying the full course fee independently is difficult due to [brief honest financial context]. Financial aid will remove that barrier so I can commit fully to learning and completing every graded assignment.`,
            careerGoals: `My goal is to ${d.goal || "[your real career or project goal]"}. ${d.courseName} directly builds the structured foundation and practical project skills I need to qualify for internships, research, and real opportunities. I plan to apply what I learn immediately in a portfolio project.`,
            contribution: `I commit to dedicating consistent weekly study hours, finishing all modules on schedule, and sharing helpful notes and insights with peers in my university community who are pursuing similar pathways.`,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // cold_email mode
    const labelMap: Record<typeof d.recipientType, string> = {
      professor: "Professor (MSc/PhD Supervision)",
      lab_lead: "Research Lab Lead",
      hackathon_teammate: "Potential Hackathon Teammate",
      startup_founder: "Startup Founder / Hiring Lead",
    };

    const prompt = [
      `Write a short, respectful, high-reply-rate cold email to a ${labelMap[d.recipientType]}${d.recipientName ? ` named ${d.recipientName}` : ""}.`,
      d.topic ? `Specific interest/topic/role: ${d.topic}` : "",
      d.background ? `Sender background: ${d.background}` : "",
      "Keep the body under 140 words. Zero fluff, zero fake praise, clear single call to action. Use [brackets] for any missing personal details.",
      'Return ONLY valid JSON: {"subject":"...","body":"...","tip":"1 short follow-up tip"}',
    ]
      .filter(Boolean)
      .join("\n\n");

    const aiRes = await callGeminiJson<{
      subject: string;
      body: string;
      tip: string;
    }>(prompt, { temperature: 0.45, timeoutMs: 18000 });

    return NextResponse.json(
      {
        ok: true,
        mode: "cold_email",
        poweredBy: aiRes ? "gemini" : "builtin",
        result: aiRes?.data || {
          subject: `Quick inquiry: ${d.topic || "Potential Collaboration / Research Fit"}`,
          body: `Hi ${d.recipientName || "[Name]"},\n\nI'm ${d.background || "[Name, level & course at Institution]"}. I've been following your work on ${d.topic || "[specific project or paper]"} and found it closely aligned with what I'm building.\n\n[Insert 1 sentence showing real proof of your work or relevant link.]\n\nWould you be open to a brief 10-minute chat or sharing whether you have openings for the upcoming cycle? Happy to send my concise CV.\n\nBest regards,\n[Your Full Name]\n[Portfolio / LinkedIn / Phone]`,
          tip: "Send one polite 2-line follow-up after 5–7 business days if there is no reply.",
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Outreach studio error." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
