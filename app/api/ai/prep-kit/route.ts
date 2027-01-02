import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const kitSchema = z.object({
  title: z.string().trim().min(2).max(200),
  sponsor: z.string().trim().max(150).optional().default(""),
  deadline: z.string().trim().max(120).optional().default("Rolling / Check portal"),
  summary: z.string().trim().max(1200).optional().default(""),
  requiredDocs: z.array(z.string().max(160)).max(12).optional().default([]),
});

export interface PrepKitPayload {
  checklist: string[];
  essayBreakdown: Array<{ prompt: string; howToAnswer: string }>;
  refereeEmail: { subject: string; body: string };
  timeline: Array<{ stage: string; when: string; action: string }>;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-prep-kit",
      userId: user?.id || null,
      maxHits: 15,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const raw = await request.json().catch(() => null);
    const parsed = kitSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid opportunity details." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { title, sponsor, deadline, summary, requiredDocs } = parsed.data;
    const prompt = [
      `Build a practical, honest One-Click Application Prep Kit for "${title}"${sponsor ? ` by ${sponsor}` : ""}.`,
      `Deadline: ${deadline}`,
      summary ? `Summary: ${summary}` : "",
      requiredDocs.length > 0 ? `Known required docs: ${requiredDocs.join(", ")}` : "",
      "NEVER invent requirements or awards. Use [bracketed placeholders] for personal facts in the referee email.",
      'Return ONLY valid JSON: {"checklist":["..."],"essayBreakdown":[{"prompt":"likely key prompt","howToAnswer":"concrete guidance"}],"refereeEmail":{"subject":"...","body":"polite concise email requesting a recommendation letter"},"timeline":[{"stage":"Week 1","when":"...","action":"..."}]}',
    ]
      .filter(Boolean)
      .join("\n\n");

    const aiRes = await callGeminiJson<PrepKitPayload>(prompt, {
      temperature: 0.35,
      timeoutMs: 18000,
    });

    const kit: PrepKitPayload =
      aiRes?.data?.checklist && aiRes.data.checklist.length > 0
        ? {
            checklist: aiRes.data.checklist.map(String).slice(0, 8),
            essayBreakdown: Array.isArray(aiRes.data.essayBreakdown)
              ? aiRes.data.essayBreakdown.slice(0, 4).map((e) => ({
                  prompt: String(e.prompt || ""),
                  howToAnswer: String(e.howToAnswer || ""),
                }))
              : [],
            refereeEmail: {
              subject: String(
                aiRes.data.refereeEmail?.subject ||
                  `Recommendation Letter Request — ${title}`
              ),
              body: String(aiRes.data.refereeEmail?.body || ""),
            },
            timeline: Array.isArray(aiRes.data.timeline)
              ? aiRes.data.timeline.slice(0, 4).map((t) => ({
                  stage: String(t.stage || ""),
                  when: String(t.when || ""),
                  action: String(t.action || ""),
                }))
              : [],
          }
        : {
            checklist:
              requiredDocs.length > 0
                ? requiredDocs
                : [
                    "Updated CV / Resume (clean PDF)",
                    "Academic Transcript / WAEC / Statement of Results",
                    "Tailored Statement of Purpose / Motivation Letter",
                    "1–2 Referee Contact Details & Letters",
                    "Valid Government ID / Passport Data Page",
                    "English Proficiency Score (IELTS / Duolingo / MOI if required)",
                  ],
            essayBreakdown: [
              {
                prompt: "Why this opportunity & why you?",
                howToAnswer: `Connect 1–2 real projects or academic milestones directly to ${sponsor || "the provider"}'s selection priorities.`,
              },
              {
                prompt: "Leadership & measurable impact",
                howToAnswer: "Use concrete real numbers (people helped, results achieved, skills applied).",
              },
            ],
            refereeEmail: {
              subject: `Request for Recommendation Letter — ${title}`,
              body: `Dear [Title & Referee Last Name],\n\nI hope this email finds you well. I am currently applying for ${title}${sponsor ? ` (${sponsor})` : ""}, with the deadline listed as ${deadline}.\n\nBecause I deeply valued your mentorship in [Course / Project / Role], I would be truly grateful if you could write a strong letter of recommendation supporting my application.\n\nIf you are available, I will gladly send my updated CV, draft talking points, and the official submission link.\n\nThank you very much for your time and continued support.\n\nBest regards,\n[Your Full Name]\n[Your Department & Institution]`,
            },
            timeline: [
              { stage: "Step 1", when: "Now", action: "Confirm eligibility and gather official documents in your Vault." },
              { stage: "Step 2", when: "Early", action: "Request referee letters at least 10–14 days before deadline." },
              { stage: "Step 3", when: "Midway", action: "Draft and score your SOP inside Jomvera AI Docs & Studio." },
              { stage: "Step 4", when: "Final 48h", action: "Verify every upload and submit directly on the official portal." },
            ],
          };

    return NextResponse.json(
      { ok: true, kit, poweredBy: aiRes ? "gemini" : "builtin" },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to build Prep Kit." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
