import type {
  AiOpportunityMatch,
  StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || "").trim();
}

function getCandidateModels(): string[] {
  const custom = (process.env.GEMINI_MODEL || "").trim();
  const defaults = ["gemini-2.5-flash", "gemini-2.0-flash"];
  return custom ? [custom, ...defaults.filter((m) => m !== custom)] : defaults;
}

function parseJsonLoose<T>(raw: string): T | null {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

async function callGeminiJson<T>(
  prompt: string,
  temperature = 0.4
): Promise<{ data: T; model: string } | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  for (const model of getCandidateModels()) {
    try {
      const response = await fetch(
        `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(12000),
          cache: "no-store",
        }
      );

      if (!response.ok) {
        // Try next candidate model if model name is unavailable/not found
        if (response.status === 404 || response.status === 400) continue;
        return null;
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text = payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim();
      if (!text) continue;

      const parsed = parseJsonLoose<T>(text);
      if (parsed) {
        return { data: parsed, model };
      }
    } catch {
      // Try next candidate model on transient error/timeout
      continue;
    }
  }

  return null;
}

export interface GeminiAssistantResult {
  heading: string;
  bullets: string[];
  tip: string;
  model: string;
}

export async function generateGeminiAssistantAnswer(params: {
  question: string;
  profile: StudentAiProfile;
  opportunity: {
    title?: string;
    sponsor?: string;
    reward?: string;
    location?: string;
    deadline?: string;
    eligibility?: string[];
    highlights?: string[];
    verifiedSource?: boolean;
    matchScore?: number;
  } | null;
}): Promise<GeminiAssistantResult | null> {
  const { question, profile, opportunity } = params;

  const prompt = [
    "You are Jomvera AI, a helpful student opportunity, scholarship, grant, fellowship, and career assistant built for students in Nigeria and across Africa.",
    "Answer the student's question accurately, concisely, and practically using their profile and the selected opportunity context.",
    "Never invent fake application URLs or promise guaranteed selection. Clearly note when an opportunity is an AI recommendation versus independently verified.",
    "",
    "Student Profile:",
    `- Country: ${profile.country || "Nigeria"}`,
    `- Institution: ${profile.institution || "Not specified"}`,
    `- Academic level: ${profile.academicLevel || "Not specified"}`,
    `- Course: ${profile.course || "Not specified"}`,
    `- CGPA: ${profile.cgpa ? `${profile.cgpa}/${profile.cgpaScale}` : "Not specified"}`,
    `- Interests: ${profile.interests || "Not specified"}`,
    `- Preferred funding: ${profile.preferredFunding || "Fully funded scholarships and grants"}`,
    "",
    opportunity
      ? [
          "Selected Opportunity Context:",
          `- Title: ${opportunity.title || "Opportunity"}`,
          `- Sponsor: ${opportunity.sponsor || "Provider"}`,
          `- Reward/Funding: ${opportunity.reward || "Not specified"}`,
          `- Location: ${opportunity.location || "Not specified"}`,
          `- Deadline: ${opportunity.deadline || "Check official portal"}`,
          `- Source status: ${opportunity.verifiedSource ? "Independently Verified" : "AI-Generated Recommendation"}`,
          `- Match score: ${opportunity.matchScore ?? "N/A"}%`,
          `- Eligibility notes: ${(opportunity.eligibility || []).join("; ") || "Check provider site"}`,
        ].join("\n")
      : "Selected Opportunity Context: General Nigerian and international scholarships, grants, fellowships, and careers matching this student.",
    "",
    `Student Question: ${question}`,
    "",
    'Respond strictly as JSON with this exact shape: {"heading":"short clear title","bullets":["actionable point 1","actionable point 2","actionable point 3","actionable point 4"],"tip":"one practical closing tip (verification/deadline reminder)"}',
    "Provide 4 to 6 concise, high-value bullet points. Do not use markdown formatting inside JSON strings.",
  ].join("\n");

  const result = await callGeminiJson<{
    heading?: string;
    bullets?: string[];
    tip?: string;
  }>(prompt, 0.45);

  if (
    !result ||
    !result.data ||
    typeof result.data.heading !== "string" ||
    !Array.isArray(result.data.bullets) ||
    result.data.bullets.length === 0
  ) {
    return null;
  }

  return {
    heading: result.data.heading.trim().slice(0, 180),
    bullets: result.data.bullets
      .filter((b): b is string => typeof b === "string" && b.trim().length > 0)
      .map((b) => b.trim().slice(0, 420))
      .slice(0, 6),
    tip:
      typeof result.data.tip === "string"
        ? result.data.tip.trim().slice(0, 320)
        : "",
    model: result.model,
  };
}

interface GeminiMatchInsightResponse {
  explanations?: Array<{
    id?: string;
    explanation?: string;
  }>;
  aiNote?: string;
}

export async function generateGeminiMatchInsights(params: {
  profile: StudentAiProfile;
  matches: AiOpportunityMatch[];
}): Promise<{
  explanationById: Map<string, string>;
  aiNote: string;
  model: string;
} | null> {
  const topMatches = params.matches.slice(0, 6);
  if (topMatches.length === 0) return null;

  const summaryList = topMatches.map((m) => ({
    id: m.opportunity.id,
    title: m.opportunity.title,
    sponsor: m.opportunity.sponsor,
    reward: m.opportunity.reward,
    location: m.opportunity.location,
    score: m.matchScore,
    verified: m.sourceType === "verified",
  }));

  const prompt = [
    "You are Jomvera AI, evaluating Nigerian and international student opportunities.",
    "Write ONE concise, personalised eligibility explanation sentence (max 32 words) for each opportunity ID below based on the student profile. Do NOT change IDs or invent fake URLs.",
    "",
    "Student Profile:",
    `- Country: ${params.profile.country}`,
    `- Institution: ${params.profile.institution || "Not specified"}`,
    `- Level: ${params.profile.academicLevel}`,
    `- Course: ${params.profile.course || "Not specified"}`,
    `- CGPA: ${params.profile.cgpa ? `${params.profile.cgpa}/${params.profile.cgpaScale}` : "Not specified"}`,
    `- Interests: ${params.profile.interests || "Not specified"}`,
    `- Funding preference: ${params.profile.preferredFunding}`,
    "",
    `Top Matches: ${JSON.stringify(summaryList)}`,
    "",
    'Return strictly JSON: {"explanations":[{"id":"...","explanation":"..."}],"aiNote":"one short personalised strategy tip (max 30 words)"}',
  ].join("\n");

  const result = await callGeminiJson<GeminiMatchInsightResponse>(prompt, 0.3);
  if (!result || !result.data || !Array.isArray(result.data.explanations)) {
    return null;
  }

  const explanationById = new Map<string, string>();
  for (const item of result.data.explanations) {
    if (
      typeof item?.id === "string" &&
      typeof item?.explanation === "string" &&
      item.explanation.trim().length > 10
    ) {
      explanationById.set(item.id, item.explanation.trim().slice(0, 320));
    }
  }

  if (explanationById.size === 0) return null;

  return {
    explanationById,
    aiNote:
      typeof result.data.aiNote === "string"
        ? result.data.aiNote.trim().slice(0, 260)
        : "",
    model: result.model,
  };
}
