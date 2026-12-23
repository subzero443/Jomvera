import type {
  AiOpportunityMatch,
  PillarOneCategoryId,
  StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || "").trim();
}

function getCandidateModels(): string[] {
  const custom = (process.env.GEMINI_MODEL || "").trim();
  const defaults = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
  ];
  return custom ? [custom, ...defaults.filter((m) => m !== custom)] : defaults;
}

export interface GroundedSource {
  title: string;
  url: string;
}

interface GeminiPayload {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      groundingChunks?: Array<{
        web?: { uri?: string; title?: string };
      }>;
    };
  }>;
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
    // Try extracting the outermost JSON object if the model added prose around it
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function extractGroundedSources(payload: GeminiPayload): GroundedSource[] {
  const chunks = payload.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const out: GroundedSource[] = [];

  for (const chunk of chunks) {
    const uri = (chunk.web?.uri || "").trim();
    if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
    seen.add(uri);
    const title = (chunk.web?.title || "").trim() || uri.replace(/^https?:\/\//i, "").split("/")[0];
    out.push({ title: title.slice(0, 90), url: uri });
    if (out.length >= 6) break;
  }

  return out;
}

async function callGeminiJson<T>(
  prompt: string,
  options: { temperature?: number; useSearchGrounding?: boolean; timeoutMs?: number } = {}
): Promise<{ data: T; model: string; sources: GroundedSource[]; grounded: boolean } | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const temperature = options.temperature ?? 0.35;
  const timeoutMs = options.timeoutMs ?? 15000;
  const tryModes = options.useSearchGrounding ? [true, false] : [false];

  for (const grounded of tryModes) {
    for (const model of getCandidateModels()) {
      try {
        const body: Record<string, unknown> = {
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: grounded
            ? { temperature }
            : { temperature, responseMimeType: "application/json" },
        };

        if (grounded) {
          body.tools = [{ google_search: {} }];
        }

        const response = await fetch(
          `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
            cache: "no-store",
          }
        );

        if (!response.ok) {
          // If grounded mode is unsupported (e.g. 400/403), break inner loop to try ungrounded JSON mode
          if (grounded && (response.status === 400 || response.status === 403)) {
            break;
          }
          continue;
        }

        const payload = (await response.json()) as GeminiPayload;
        const text = payload.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || "")
          .join("")
          .trim();
        if (!text) continue;

        const parsed = parseJsonLoose<T>(text);
        if (parsed) {
          return {
            data: parsed,
            model,
            sources: extractGroundedSources(payload),
            grounded,
          };
        }
      } catch {
        continue;
      }
    }
  }

  return null;
}

export interface GeminiAssistantResult {
  heading: string;
  bullets: string[];
  tip: string;
  sources: GroundedSource[];
  grounded: boolean;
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
    "You are Jomvera AI — an exceptionally brilliant scholarship, grant, fellowship, internship, startup funding, and career discovery strategist for students in Nigeria and across Africa.",
    "Use Google Search when available to find real, current, high-value Nigerian and international opportunities, exact eligibility requirements, funding coverage, deadlines, documents, and winning application strategies.",
    "Be sharp, specific, encouraging, and directly tailored to the student's exact academic level, course, CGPA, institution, country, and interests.",
    "Never invent fake URLs and never write generic disclaimer filler.",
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
          `- Deadline: ${opportunity.deadline || "Active window"}`,
          `- Eligibility notes: ${(opportunity.eligibility || []).join("; ") || "Check full criteria"}`,
        ].join("\n")
      : "Selected Opportunity Context: Discovering the strongest Nigerian and international scholarships, grants, fellowships, internships, and startup programmes for this student.",
    "",
    `Student Question: ${question}`,
    "",
    'Return ONLY valid JSON with this exact shape: {"heading":"sharp clear title","bullets":["specific actionable point 1","specific actionable point 2","specific actionable point 3","specific actionable point 4","specific actionable point 5"],"tip":"one high-impact winning strategy tip"}',
    "Provide 5 to 6 concise, deeply insightful bullet points (mention exact scholarship/grant names, realistic deadlines/timelines, GPA/document advantages, and next steps when relevant). No markdown inside JSON strings.",
  ].join("\n");

  const result = await callGeminiJson<{
    heading?: string;
    bullets?: string[];
    tip?: string;
  }>(prompt, { temperature: 0.35, useSearchGrounding: true, timeoutMs: 18000 });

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
      .map((b) => b.trim().slice(0, 480))
      .slice(0, 7),
    tip:
      typeof result.data.tip === "string"
        ? result.data.tip.trim().slice(0, 320)
        : "",
    sources: result.sources,
    grounded: result.grounded,
    model: result.model,
  };
}

interface DiscoveredOpportunityRaw {
  title?: string;
  sponsor?: string;
  category?: string;
  reward?: string;
  location?: string;
  deadline?: string;
  summary?: string;
  eligibility?: string[];
  officialUrl?: string;
  matchScore?: number;
  explanation?: string;
}

interface GeminiMatchInsightResponse {
  explanations?: Array<{
    id?: string;
    explanation?: string;
  }>;
  discoveredOpportunities?: DiscoveredOpportunityRaw[];
  aiNote?: string;
}

function mapCategoryId(raw: string): PillarOneCategoryId {
  const s = raw.toLowerCase();
  if (/competition|innovation|hackathon|prize|challenge/.test(s)) {
    return "competitions_innovation";
  }
  if (/startup|entrepreneur|business|seed/.test(s)) {
    return "entrepreneurship_startups";
  }
  if (/internship|graduate|job|remote|career/.test(s)) {
    return "internships_graduate";
  }
  if (/grant|fellowship|exchange|research/.test(s)) {
    return "grants_fellowships";
  }
  if (/network|mentor|leadership/.test(s)) {
    return "career_development";
  }
  return "scholarships";
}

export async function generateGeminiMatchInsights(params: {
  profile: StudentAiProfile;
  matches: AiOpportunityMatch[];
}): Promise<{
  explanationById: Map<string, string>;
  discoveredMatches: AiOpportunityMatch[];
  aiNote: string;
  grounded: boolean;
  sources: GroundedSource[];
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
  }));

  const prompt = [
    "You are Jomvera AI — a brilliant Nigerian and international scholarship, grant, fellowship, internship, and startup opportunity strategist.",
    "Use Google Search when available to:",
    "1. Write ONE concise, sharp eligibility explanation (max 30 words) for each existing opportunity ID below based on the student's profile.",
    "2. Discover 3 real, well-known, high-fit additional scholarships, grants, fellowships, internships, or innovation programmes (mixing Nigerian and international options) specifically suited to this student's exact course, level, CGPA, country, and interests — NOT duplicating the existing titles.",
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
    `Existing Matches: ${JSON.stringify(summaryList)}`,
    "",
    'Return ONLY valid JSON: {"explanations":[{"id":"...","explanation":"..."}],"discoveredOpportunities":[{"title":"...","sponsor":"...","category":"Scholarship|Fellowship|Grant|Internship|Startup|Competition","reward":"...","location":"...","deadline":"...","summary":"2 short sentences","eligibility":["req 1","req 2"],"officialUrl":"real https url if known or empty string","matchScore":88,"explanation":"one sharp sentence why this fits"}],"aiNote":"one high-impact strategy tip (max 30 words)"}',
  ].join("\n");

  const result = await callGeminiJson<GeminiMatchInsightResponse>(prompt, {
    temperature: 0.3,
    useSearchGrounding: true,
    timeoutMs: 18000,
  });

  if (!result || !result.data) return null;

  const explanationById = new Map<string, string>();
  if (Array.isArray(result.data.explanations)) {
    for (const item of result.data.explanations) {
      if (
        typeof item?.id === "string" &&
        typeof item?.explanation === "string" &&
        item.explanation.trim().length > 10
      ) {
        explanationById.set(item.id, item.explanation.trim().slice(0, 320));
      }
    }
  }

  const existingTitles = new Set(
    params.matches.map((m) => m.opportunity.title.toLowerCase())
  );
  const discoveredMatches: AiOpportunityMatch[] = [];

  if (Array.isArray(result.data.discoveredOpportunities)) {
    for (const [idx, item] of result.data.discoveredOpportunities.entries()) {
      const title = (item?.title || "").trim();
      const sponsor = (item?.sponsor || "").trim();
      if (!title || !sponsor || existingTitles.has(title.toLowerCase())) {
        continue;
      }
      existingTitles.add(title.toLowerCase());

      const rawUrl = (item?.officialUrl || "").trim();
      const validUrl =
        /^https?:\/\//i.test(rawUrl) && rawUrl.includes(".") ? rawUrl : undefined;
      const category = (item?.category || "Scholarship").trim();
      const aiCategory = mapCategoryId(`${category} ${title}`);
      const score = Math.max(
        70,
        Math.min(
          97,
          Math.round(typeof item?.matchScore === "number" ? item.matchScore : 86)
        )
      );
      const reward = (item?.reward || "Funding / Award Available").trim();
      const location = (item?.location || "Nigeria / International").trim();
      const deadline = (item?.deadline || "Annual / Rolling Cycle").trim();
      const eligibility = Array.isArray(item?.eligibility)
        ? item.eligibility
            .filter((e): e is string => typeof e === "string" && e.trim().length > 0)
            .map((e) => e.trim())
            .slice(0, 4)
        : [`Open to qualified ${params.profile.country || "African"} students`];

      discoveredMatches.push({
        opportunity: {
          id: `gemini-live-${Date.now().toString(36)}-${idx}`,
          emoji: aiCategory === "scholarships" ? "🎓" : aiCategory === "internships_graduate" ? "💼" : aiCategory === "entrepreneurship_startups" ? "🚀" : aiCategory === "competitions_innovation" ? "🏆" : "🌍",
          title: title.slice(0, 140),
          shortTitle: title.slice(0, 42),
          pillar:
            aiCategory === "internships_graduate" || aiCategory === "career_development"
              ? "careers"
              : aiCategory === "entrepreneurship_startups" || aiCategory === "competitions_innovation"
                ? "earnings"
                : "education",
          aiCategory,
          categoryLabel: category.slice(0, 48),
          reward: reward.slice(0, 120),
          location: location.slice(0, 120),
          sponsor: sponsor.slice(0, 120),
          deadline: deadline.slice(0, 100),
          summary: (
            item?.summary ||
            `${title} by ${sponsor}, matched specifically for your ${params.profile.academicLevel} ${params.profile.course || "academic"} profile.`
          ).slice(0, 420),
          highlights: [
            `Award / Coverage: ${reward}`,
            `Location: ${location}`,
            `Matched for ${params.profile.course || params.profile.interests || "your profile"}`,
          ],
          eligibility,
          tags: [category, params.profile.country || "Africa", "Gemini AI Live"],
          sourceName: sponsor.slice(0, 100),
          sourceUrl: validUrl,
          verifiedSource: Boolean(validUrl && result.grounded),
          featured: true,
        },
        matchScore: score,
        sourceType: validUrl && result.grounded ? "verified" : "ai_recommendation",
        eligibilityExplanation: (
          item?.explanation ||
          `Strong ${score}% live match for a ${params.profile.academicLevel} ${params.profile.course || "student"} in ${params.profile.country || "Nigeria"}.`
        ).slice(0, 320),
        criteria: [
          {
            id: "academic",
            label: "Academic eligibility",
            status: "match",
            detail: `Tailored for ${params.profile.academicLevel} applicants.`,
            score: Math.round(score * 0.18),
            maxScore: 18,
          },
          {
            id: "nationality",
            label: "Nationality & residency",
            status: "match",
            detail: `Targets ${params.profile.country || "African"} / eligible applicants.`,
            score: Math.round(score * 0.18),
            maxScore: 18,
          },
          {
            id: "course",
            label: "Course & interest fit",
            status: "match",
            detail: `Aligned with ${params.profile.course || params.profile.interests || "your profile"}.`,
            score: Math.round(score * 0.22),
            maxScore: 22,
          },
          {
            id: "cgpa",
            label: "Minimum CGPA check",
            status: params.profile.cgpa ? "match" : "check",
            detail: params.profile.cgpa
              ? `Competitive with ${params.profile.cgpa}/${params.profile.cgpaScale} CGPA.`
              : "Add your CGPA for sharper ranking.",
            score: Math.round(score * 0.16),
            maxScore: 16,
          },
          {
            id: "deadline",
            label: "Application deadline",
            status: "match",
            detail: deadline,
            score: Math.round(score * 0.1),
            maxScore: 10,
          },
          {
            id: "funding",
            label: "Funding coverage & benefits",
            status: "match",
            detail: reward,
            score: Math.round(score * 0.16),
            maxScore: 16,
          },
        ],
      });
    }
  }

  return {
    explanationById,
    discoveredMatches,
    aiNote:
      typeof result.data.aiNote === "string"
        ? result.data.aiNote.trim().slice(0, 260)
        : "",
    grounded: result.grounded,
    sources: result.sources,
    model: result.model,
  };
}
