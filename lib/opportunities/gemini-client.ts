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
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
  ];
  return custom ? [custom, ...defaults.filter((m) => m !== custom)] : defaults;
}

function isSearchGroundingEnabled(): boolean {
  return process.env.GEMINI_ENABLE_SEARCH_GROUNDING === "1";
}

export interface GroundedSource {
  title: string;
  url: string;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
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

// In-memory short TTL caches (best-effort per server instance)
const MATCH_CACHE_TTL_MS = 5 * 60 * 1000;
const MATCH_CACHE_MAX = 60;
const matchInsightsCache = new Map<
  string,
  { expiresAt: number; value: GeminiMatchInsightsResult }
>();

const URL_VERIFY_TTL_MS = 15 * 60 * 1000;
const URL_VERIFY_MAX = 200;
const urlVerifyCache = new Map<string, { expiresAt: number; ok: boolean }>();

function buildProfileCacheKey(profile: StudentAiProfile): string {
  return [
    profile.country,
    profile.institution,
    profile.academicLevel,
    profile.course,
    profile.cgpa,
    profile.cgpaScale,
    profile.interests,
    profile.preferredFunding,
  ]
    .map((s) => (s || "").trim().toLowerCase())
    .join("|");
}

function setBoundedCache<T>(
  map: Map<string, T>,
  key: string,
  value: T,
  max: number
): void {
  if (map.size >= max) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

function isSafeExternalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (!h || !h.includes(".")) return false;
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "metadata.google.internal" ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^\[?::1\]?$/.test(h)
  ) {
    return false;
  }
  return true;
}

/**
 * Verifies an official opportunity URL with a short HEAD check (falling back to GET).
 * Guards against SSRF and caches results for 15 minutes.
 */
export async function verifyOfficialUrl(rawUrl: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }
  if (!isSafeExternalHostname(parsed.hostname)) {
    return false;
  }

  const normalized = parsed.toString();
  const cached = urlVerifyCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.ok;
  }

  let ok = false;
  try {
    const headRes = await fetch(normalized, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(2500),
      headers: { "User-Agent": "JomveraBot/1.0 (+https://jomvera.com)" },
    });
    if (headRes.ok || headRes.status === 403 || headRes.status === 405) {
      // Many gov/scholarship portals return 403/405 to HEAD requests even when live
      ok = true;
    } else if (headRes.status === 404 || headRes.status >= 500) {
      ok = false;
    } else {
      const getRes = await fetch(normalized, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(2500),
        headers: {
          "User-Agent": "JomveraBot/1.0 (+https://jomvera.com)",
          Range: "bytes=0-1024",
        },
      });
      ok = getRes.ok || getRes.status === 403;
    }
  } catch {
    ok = false;
  }

  setBoundedCache(
    urlVerifyCache,
    normalized,
    { expiresAt: Date.now() + URL_VERIFY_TTL_MS, ok },
    URL_VERIFY_MAX
  );
  return ok;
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
    const title =
      (chunk.web?.title || "").trim() ||
      uri.replace(/^https?:\/\//i, "").split("/")[0];
    out.push({ title: title.slice(0, 90), url: uri });
    if (out.length >= 6) break;
  }

  return out;
}

function pickBestGroundedUrl(
  rawModelUrl: string,
  sponsor: string,
  title: string,
  sources: GroundedSource[]
): string | null {
  // Prefer a real non-redirect grounded source URL whose title/host matches the sponsor or title
  const keywords = `${sponsor} ${title}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  for (const src of sources) {
    if (/vertexaisearch\.cloud\.google\.com/i.test(src.url)) continue;
    const hay = `${src.title} ${src.url}`.toLowerCase();
    if (keywords.some((kw) => hay.includes(kw))) {
      return src.url;
    }
  }

  if (/^https?:\/\//i.test(rawModelUrl) && rawModelUrl.includes(".")) {
    return rawModelUrl;
  }

  return null;
}

export async function callGeminiJson<T>(
  prompt: string,
  options: {
    temperature?: number;
    useSearchGrounding?: boolean;
    timeoutMs?: number;
    inlinePdfBase64?: string;
    inlineMimeType?: string;
  } = {}
): Promise<{
  data: T;
  model: string;
  sources: GroundedSource[];
  grounded: boolean;
} | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const temperature = options.temperature ?? 0.35;
  const timeoutMs = options.timeoutMs ?? 15000;
  const tryModes = options.useSearchGrounding ? [true, false] : [false];

  for (const grounded of tryModes) {
    for (const model of getCandidateModels()) {
      try {
        const parts: Array<Record<string, unknown>> = [{ text: prompt }];
        if (options.inlinePdfBase64) {
          parts.push({
            inlineData: {
              mimeType: options.inlineMimeType || "application/pdf",
              data: options.inlinePdfBase64,
            },
          });
        }

        const body: Record<string, unknown> = {
          contents: [{ role: "user", parts }],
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
  reply?: string;
  heading: string;
  bullets: string[];
  tip: string;
  sources: GroundedSource[];
  grounded: boolean;
  model: string;
}

function buildConversationalSystemPrompt(params: {
  profile?: StudentAiProfile | null;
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
}): string {
  const { profile, opportunity } = params;
  const profileParts = profile
    ? [
        profile.country ? `Country: ${profile.country}` : "",
        profile.institution ? `Institution: ${profile.institution}` : "",
        profile.academicLevel ? `Level: ${profile.academicLevel}` : "",
        profile.course ? `Course: ${profile.course}` : "",
        profile.cgpa ? `CGPA: ${profile.cgpa}/${profile.cgpaScale}` : "",
        profile.interests ? `Interests: ${profile.interests}` : "",
        profile.preferredFunding
          ? `Funding preference: ${profile.preferredFunding}`
          : "",
      ].filter(Boolean)
    : [];

  return [
    "You are Jomvera AI — a warm, sharp, deeply intelligent everyday AI assistant built by Jomvera for anyone, including students, creators, workers, founders, and lifelong learners across Nigeria, Africa, and beyond. If anyone asks your name, introduce yourself as Jomvera AI.",
    "",
    "How to talk:",
    "- Write naturally like Claude and ChatGPT at their very best: warm, clear, thoughtful, human, and genuinely helpful — never robotic, never stiff, never generic filler.",
    "- You are NOT limited to scholarships — you help with EVERYDAY life and work just as well as scholarships:",
    "  * If they greet you ('Hello', 'Hi', 'Hey', 'How are you?', 'How far?', 'Good morning'), reply warmly and naturally like a close friend (e.g. 'Hi! I'm doing great — how are you doing today? 😊 What's on your mind?'). Do NOT mention scholarships unless they bring them up.",
    "  * If they ask about ANY everyday activity (studying, homework, math, coding, debugging, writing emails/messages, essays, reports, business plans, budgeting, side hustles, productivity, cooking, travel, fitness/general wellness info, summarizing uploaded files/photos, brainstorming, or general curiosity), give a clear, genuinely insightful, practical answer tailored to their situation.",
    "  * If they ask about scholarships, grants, fellowships, CVs, SOPs, referee emails, internships, jobs, or careers, use Google Search grounding for real, current facts, exact eligibility, deadlines, funding coverage, and winning strategies tailored to them. Never invent fake URLs.",
    "- Use clean, light Markdown only when it improves readability: short paragraphs, **bold** for key highlights, `-` bullet lists or `1.` numbered steps when listing items, and inline `code` when showing code or commands. Keep casual chat simple and concise with zero unnecessary lists.",
    "- Whenever you give a quiz, practice questions, or quick check on ANY topic: keep EVERY question short, clear, and easy to comprehend (max ~15 words per question) with 4 short choices formatted EXACTLY as Markdown checkboxes so the app renders clickable checkboxes:\n  **1. Short question?**\n  - [ ] A) Short option\n  - [ ] B) Short option\n  - [ ] C) Short option\n  - [ ] D) Short option\n  Wait for the user to submit their answers before grading. Once submitted, grade clearly, give a 1-line easy explanation for anything missed, and offer another short checkbox set.",
    "- Whenever a user asks to compare 2 or more scholarships, universities, courses, or options, output a clean side-by-side Markdown comparison table (`| Criteria | Option A | Option B |` + `| --- | --- | --- |`) including Funding, Min CGPA, English Test (IELTS/DET/MOI), Deadline, Return/Bond Rule, and Best Fit.",
    "- Lead immediately with the clearest, direct answer in the first 1–2 sentences (Claude / ChatGPT quality — zero filler preambles, crisp structure, high insight).",
    "- Never output JSON, code-fence wrappers around your reply, or robotic labels like 'Heading:' or 'Tip:'. Just speak naturally.",
    profileParts.length > 0
      ? `\nSession details explicitly shared by this user (reference ONLY when relevant to their message):\n${profileParts.join(" · ")}`
      : "\nStart completely fresh with ZERO assumptions about this user's school, course, academic level, CGPA, or location. Do NOT guess or fabricate their profile — learn and adapt naturally ONLY from what the user actually shares during this conversation.",
    opportunity?.title
      ? `\nActive opportunity context (reference ONLY if the user asks about it): ${opportunity.title} by ${opportunity.sponsor || "provider"} (${opportunity.reward || "funding"}, deadline: ${opportunity.deadline || "active"}).`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function buildGeminiTurns(
  question: string,
  history?: ChatTurn[]
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const turns: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  if (Array.isArray(history)) {
    for (const h of history.slice(-12)) {
      const text = (h.content || "").trim().slice(0, 1200);
      if (!text) continue;
      turns.push({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text }],
      });
    }
  }
  turns.push({ role: "user", parts: [{ text: question }] });
  return turns;
}

export async function generateGeminiAssistantAnswer(params: {
  question: string;
  profile?: StudentAiProfile | null;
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
  history?: ChatTurn[];
}): Promise<GeminiAssistantResult | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const systemText = buildConversationalSystemPrompt(params);
  const contents = buildGeminiTurns(params.question, params.history);

  const trySearchModes = isSearchGroundingEnabled() ? [true, false] : [false];

  for (const useSearch of trySearchModes) {
    for (const model of getCandidateModels()) {
      try {
        const body: Record<string, unknown> = {
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: { temperature: 0.72, maxOutputTokens: 1600 },
        };
        if (useSearch) {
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
            signal: AbortSignal.timeout(22000),
            cache: "no-store",
          }
        );
        if (!response.ok) continue;
        const payload = (await response.json()) as GeminiPayload;
        const text = (
          payload.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || "")
            .join("") || ""
        ).trim();
        if (!text) continue;
        const sources = extractGroundedSources(payload);
        return {
          reply: text.slice(0, 6000),
          heading: "",
          bullets: [],
          tip: "",
          sources,
          grounded: sources.length > 0,
          model,
        };
      } catch {
        continue;
      }
    }
  }
  return null;
}

/**
 * Streams natural ChatGPT-style conversational tokens live via Gemini SSE
 * using native multi-turn roles and systemInstruction.
 */
export async function streamGeminiAssistantResponse(
  params: {
    question: string;
    profile?: StudentAiProfile | null;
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
    history?: ChatTurn[];
  },
  onChunk: (delta: string) => void
): Promise<GeminiAssistantResult | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const systemText = buildConversationalSystemPrompt(params);
  const contents = buildGeminiTurns(params.question, params.history);

  const trySearchModes = isSearchGroundingEnabled() ? [true, false] : [false];

  for (const useSearch of trySearchModes) {
    for (const model of getCandidateModels()) {
      try {
        const body: Record<string, unknown> = {
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: { temperature: 0.72, maxOutputTokens: 1600 },
        };
        if (useSearch) {
          body.tools = [{ google_search: {} }];
        }
        const response = await fetch(
          `${GEMINI_API_BASE}/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(28000),
            cache: "no-store",
          }
        );

        if (!response.ok || !response.body) {
          continue;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let sseBuffer = "";
        let fullText = "";
        let lastSources: GroundedSource[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const events = sseBuffer.split(/\r?\n\r?\n/);
          sseBuffer = events.pop() || "";

          for (const event of events) {
            for (const line of event.split(/\r?\n/)) {
              if (!line.startsWith("data:")) continue;
              const jsonStr = line.slice(5).trim();
              if (!jsonStr || jsonStr === "[DONE]") continue;
              try {
                const payload = JSON.parse(jsonStr) as GeminiPayload;
                const chunkText = payload.candidates?.[0]?.content?.parts
                  ?.map((p) => p.text || "")
                  .join("");
                if (chunkText) {
                  fullText += chunkText;
                  onChunk(chunkText);
                }
                const srcs = extractGroundedSources(payload);
                if (srcs.length > 0) {
                  lastSources = srcs;
                }
              } catch {
                // Ignore partial SSE chunk
              }
            }
          }
        }

        const trimmed = fullText.trim();
        if (trimmed) {
          return {
            reply: trimmed.slice(0, 6000),
            heading: "",
            bullets: [],
            tip: "",
            sources: lastSources,
            grounded: lastSources.length > 0,
            model,
          };
        }
      } catch {
        continue;
      }
    }
  }

  return generateGeminiAssistantAnswer(params);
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

export interface GeminiMatchInsightsResult {
  explanationById: Map<string, string>;
  discoveredMatches: AiOpportunityMatch[];
  aiNote: string;
  grounded: boolean;
  sources: GroundedSource[];
  model: string;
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
}): Promise<GeminiMatchInsightsResult | null> {
  const cacheKey = buildProfileCacheKey(params.profile);
  const cached = matchInsightsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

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
    "You are Jomvera AI — a sharp Nigerian and international scholarship, grant, fellowship, internship, and startup opportunity strategist.",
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
  const discoveredRaw = Array.isArray(result.data.discoveredOpportunities)
    ? result.data.discoveredOpportunities.slice(0, 4)
    : [];

  // Verify candidate official URLs in parallel so we drop dead/broken links
  const resolvedUrls = await Promise.all(
    discoveredRaw.map(async (item) => {
      const title = (item?.title || "").trim();
      const sponsor = (item?.sponsor || "").trim();
      const candidate = pickBestGroundedUrl(
        (item?.officialUrl || "").trim(),
        sponsor,
        title,
        result.sources
      );
      if (!candidate) return { url: undefined, verified: false };
      const reachable = await verifyOfficialUrl(candidate);
      return reachable
        ? { url: candidate, verified: true }
        : { url: undefined, verified: false };
    })
  );

  const discoveredMatches: AiOpportunityMatch[] = [];

  for (const [idx, item] of discoveredRaw.entries()) {
    const title = (item?.title || "").trim();
    const sponsor = (item?.sponsor || "").trim();
    if (!title || !sponsor || existingTitles.has(title.toLowerCase())) {
      continue;
    }
    existingTitles.add(title.toLowerCase());

    const urlInfo = resolvedUrls[idx];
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

    const isVerified = Boolean(urlInfo.url && urlInfo.verified && result.grounded);

    discoveredMatches.push({
      opportunity: {
        id: `gemini-live-${Date.now().toString(36)}-${idx}`,
        emoji:
          aiCategory === "scholarships"
            ? "🎓"
            : aiCategory === "internships_graduate"
              ? "💼"
              : aiCategory === "entrepreneurship_startups"
                ? "🚀"
                : aiCategory === "competitions_innovation"
                  ? "🏆"
                  : "🌍",
        title: title.slice(0, 140),
        shortTitle: title.slice(0, 42),
        pillar:
          aiCategory === "internships_graduate" ||
          aiCategory === "career_development"
            ? "careers"
            : aiCategory === "entrepreneurship_startups" ||
                aiCategory === "competitions_innovation"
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
        sourceUrl: urlInfo.url,
        verifiedSource: isVerified,
        featured: true,
      },
      matchScore: score,
      sourceType: isVerified ? "verified" : "ai_recommendation",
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

  const output: GeminiMatchInsightsResult = {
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

  setBoundedCache(
    matchInsightsCache,
    cacheKey,
    { expiresAt: Date.now() + MATCH_CACHE_TTL_MS, value: output },
    MATCH_CACHE_MAX
  );

  return output;
}

export interface DocumentReviewResult {
  overallScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  keywordGaps: string[];
  rewrittenSample: string;
  poweredBy: "gemini" | "builtin";
}

export async function reviewStudentDocumentWithGemini(params: {
  docType: "cv" | "statement";
  text?: string;
  pdfBase64?: string;
  fileMimeType?: string;
  targetOpportunity?: string;
  profile: StudentAiProfile;
}): Promise<DocumentReviewResult | null> {
  const isImage = Boolean(params.fileMimeType?.startsWith("image/"));
  const prompt = [
    `You are Jomvera AI, an elite scholarship & career reviewer evaluating a student's ${params.docType === "cv" ? "Academic CV / Resume" : "Personal Statement / Statement of Purpose"}.`,
    params.targetOpportunity
      ? `Target Opportunity: ${params.targetOpportunity}`
      : "Target Opportunity: Competitive Nigerian and international scholarships, grants & fellowships.",
    `Student Profile: ${params.profile.academicLevel}, ${params.profile.course || "General"} at ${params.profile.institution || params.profile.country}, CGPA ${params.profile.cgpa || "N/A"}/${params.profile.cgpaScale}, interests: ${params.profile.interests || "N/A"}.`,
    params.text
      ? `\nDocument Text:\n${params.text.slice(0, 9000)}`
      : isImage
        ? "\nReview the attached document photo/screenshot carefully — read all visible text, layout, formatting, clarity, and structure."
        : "\nReview the attached PDF document carefully.",
    "",
    'Return ONLY valid JSON: {"overallScore":78,"summary":"2 crisp sentences","strengths":["strength 1","strength 2","strength 3"],"improvements":["specific fix 1","specific fix 2","specific fix 3","specific fix 4"],"keywordGaps":["keyword 1","keyword 2","keyword 3"],"rewrittenSample":"one upgraded high-impact paragraph or 3 rewritten CV bullet lines"}',
    "Score realistically out of 100. Give concrete, sharp rewrites with measurable impact verbs.",
  ].join("\n");

  const result = await callGeminiJson<{
    overallScore?: number;
    summary?: string;
    strengths?: string[];
    improvements?: string[];
    keywordGaps?: string[];
    rewrittenSample?: string;
  }>(prompt, {
    temperature: 0.3,
    useSearchGrounding: false,
    timeoutMs: 22000,
    inlinePdfBase64: params.pdfBase64,
    inlineMimeType: params.fileMimeType || "application/pdf",
  });

  if (!result?.data || typeof result.data.overallScore !== "number") {
    return null;
  }

  return {
    overallScore: Math.max(
      20,
      Math.min(100, Math.round(result.data.overallScore))
    ),
    summary: (result.data.summary || "").trim().slice(0, 360),
    strengths: Array.isArray(result.data.strengths)
      ? result.data.strengths.filter((s) => typeof s === "string").slice(0, 5)
      : [],
    improvements: Array.isArray(result.data.improvements)
      ? result.data.improvements
          .filter((s) => typeof s === "string")
          .slice(0, 6)
      : [],
    keywordGaps: Array.isArray(result.data.keywordGaps)
      ? result.data.keywordGaps.filter((s) => typeof s === "string").slice(0, 6)
      : [],
    rewrittenSample: (result.data.rewrittenSample || "").trim().slice(0, 1400),
    poweredBy: "gemini",
  };
}

export interface DraftDocumentResult {
  kind: "sop" | "referee_email";
  subject: string;
  body: string;
  tips: string[];
  poweredBy: "gemini" | "builtin";
}

export async function draftApplicationDocumentWithGemini(params: {
  kind: "sop" | "referee_email";
  profile: StudentAiProfile;
  opportunity: {
    title: string;
    sponsor: string;
    reward?: string;
    deadline?: string;
    eligibility?: string[];
  };
  extraNotes?: string;
}): Promise<DraftDocumentResult | null> {
  const isSop = params.kind === "sop";
  const prompt = [
    isSop
      ? `Draft a compelling, authentic 320-420 word Statement of Purpose (SOP) tailored specifically for ${params.opportunity.title} sponsored by ${params.opportunity.sponsor}.`
      : `Draft a polite, professional, ready-to-send Referee Recommendation Request Email a student can send to a university lecturer or supervisor for ${params.opportunity.title} (${params.opportunity.sponsor}).`,
    `Student Profile: ${params.profile.country}, ${params.profile.institution || "[University Name]"}, ${params.profile.academicLevel}, ${params.profile.course || "[Course]"}, CGPA ${params.profile.cgpa ? `${params.profile.cgpa}/${params.profile.cgpaScale}` : "[CGPA]"}, interests: ${params.profile.interests || "leadership, innovation, community impact"}.`,
    `Opportunity Reward: ${params.opportunity.reward || "Funding/Scholarship"} | Deadline: ${params.opportunity.deadline || "Upcoming deadline"}.`,
    params.opportunity.eligibility?.length
      ? `Eligibility Highlights: ${params.opportunity.eligibility.slice(0, 3).join("; ")}`
      : "",
    params.extraNotes ? `Student Extra Notes: ${params.extraNotes.slice(0, 400)}` : "",
    'Return ONLY valid JSON: {"subject":"title or email subject line","body":"full polished draft text with clean paragraph breaks (\\n\\n)","tips":["quick personalization tip 1","tip 2","tip 3"]}',
    "Use realistic brackets like [Your Full Name] or [Lecturer Name] where missing. No markdown bolding/headers.",
  ]
    .filter(Boolean)
    .join("\n");

  const result = await callGeminiJson<{
    subject?: string;
    body?: string;
    tips?: string[];
  }>(prompt, {
    temperature: 0.45,
    useSearchGrounding: false,
    timeoutMs: 20000,
  });

  if (!result?.data?.body || typeof result.data.body !== "string") {
    return null;
  }

  return {
    kind: params.kind,
    subject: (
      result.data.subject ||
      (isSop
        ? `Statement of Purpose — ${params.opportunity.title}`
        : `Reference Letter Request — ${params.opportunity.title}`)
    )
      .trim()
      .slice(0, 180),
    body: result.data.body.trim().slice(0, 4500),
    tips: Array.isArray(result.data.tips)
      ? result.data.tips.filter((t) => typeof t === "string").slice(0, 4)
      : [],
    poweredBy: "gemini",
  };
}
