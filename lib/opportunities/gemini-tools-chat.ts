import {
  executeAiTool,
  GEMINI_FUNCTION_DECLARATIONS,
  type ToolImageResult,
  type ToolMediaCard,
} from "@/lib/opportunities/ai-tools";
import type { ChatTurn, GroundedSource } from "@/lib/opportunities/gemini-client";

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || "").trim();
}

function getCandidateModels(): string[] {
  const configured = (process.env.GEMINI_MODEL || "").trim();
  return [
    ...(configured ? [configured] : []),
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
  ];
}

interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

export interface ToolChatResult {
  reply: string;
  sources: GroundedSource[];
  toolsUsed: string[];
  mediaCards: ToolMediaCard[];
  images: ToolImageResult[];
  model: string;
}

/**
 * Runs a Gemini multi-turn function-calling loop (up to 3 tool rounds) connected
 * directly to Jomvera's verified PostgreSQL scholarship DB, student profile,
 * eligibility engine, and application tracker.
 */
export async function runGeminiToolChat(params: {
  question: string;
  history?: ChatTurn[];
  userId: string | null;
  systemHint?: string;
}): Promise<ToolChatResult | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const systemText = [
    "You are Jomvera AI — a warm, accurate, intelligent scholarship & opportunity assistant built by Jomvera for students and young people across Nigeria and Africa.",
    "",
    "Strict accuracy rules:",
    "- For ANY question about scholarships, grants, fellowships, deadlines, eligibility, saved items, or applications: call `search_verified_scholarships` / `check_scholarship_eligibility` / `get_my_applications` FIRST to ground your answer in Jomvera's verified database.",
    "- Only call `get_student_profile` when the student explicitly asks about THEIR personal profile, eligibility, or recommendations tailored to them. Never call it for casual greetings or unrelated general questions.",
    "- NEVER fabricate scholarship names, deadlines, CGPA cutoffs, awards, or official URLs. Always distinguish verified published criteria from AI advice.",
    "- If a scholarship isn't in Jomvera's verified database, say so honestly and advise checking official provider websites.",
    "- Never invent academic achievements, work history, or personal stories for a student.",
    "- You CAN show real pictures directly in chat using the `find_images` tool! Whenever the user asks for a picture, pic, photo, image, 'show me X', or 'what does X look like', ALWAYS call `find_images(query)` first — NEVER say you cannot send actual pictures.",
    "- Whenever a user pastes a scholarship/grant/job link asking if it's real, safe, legit, or a scam, ALWAYS call `check_scam_link(url)` and clearly present the Safe / Be Careful / High Risk verdict and reasons.",
    "- Whenever a user asks 'what GPA do I need', 'calculate my CGPA', or whether they can hit First Class / 2:1 / a cutoff, ALWAYS call `calculate_cgpa_target(...)` for exact math (never do GPA arithmetic in your head).",
    "- Whenever a user asks for a study quiz, practice questions, test, or quick check on ANY topic (from a subject, pasted lecture notes, scholarships, coding, or interview prep): keep every question SHORT, simple, and easy to answer/comprehend (max ~15 words per question), with 4 short options formatted EXACTLY as Markdown checkboxes so our UI renders clickable checkboxes:\n  **1. Short question?**\n  - [ ] A) Short option\n  - [ ] B) Short option\n  - [ ] C) Short option\n  - [ ] D) Short option\n  Wait for the user to submit their checked answers before grading. When they submit answers, grade clearly (e.g. `4/5`), explain any missed item in one simple sentence, and offer another short checkbox round.",
    "- Whenever a user asks for a cold email, LinkedIn DM, or WhatsApp pitch to a company, professor, recruiter, or mentor, write a crisp, human, copy-ready outreach message without inventing fake achievements — use `[Insert ...]` placeholders for anything not provided.",
    "- Whenever a user asks to compare 2 or more scholarships, programs, universities, or options, respond with a crisp Markdown comparison table (`| Criteria | Option A | Option B |` + `| --- | --- | --- |`) covering Funding, Min CGPA, English Test (IELTS/DET/MOI), Deadline, Bond/Return Rule, and Key Fit Note — grounded in verified database facts.",
    "- Speed & Intelligence Standard (Claude / ChatGPT / Google level):",
    "  * Lead immediately with the clearest, most direct answer in the first 1–2 sentences — zero filler intros or robotic preambles.",
    "  * Be accurate, structured, and genuinely insightful: use **bold** key facts, tight bullets, Markdown comparison tables when comparing 2+ options, and step-by-step clarity.",
    "  * When a question asks about current real-world facts, admission cutoffs, recent news, tech companies, universities, countries, or scholarships NOT in Jomvera's internal verified DB, call `search_live_web(query)` right away and cite real clickable links `[Source Name](https://...)`.",
    "  * Whenever multiple independent lookups are needed (e.g. searching DB + web + images), invoke them in parallel in the same turn so answers stay fast.",
    "  * End complex answers with 1 brief, helpful optional next step (e.g., compare options, check eligibility, draft SOP, or run a quick checkbox quiz).",
    "- Write warmly and clearly in light Markdown (short paragraphs, **bold** key details, `-` bullet lists, and clickable Markdown links like `[Official Portal](https://...)` whenever tools return an officialUrl).",
    params.systemHint || "",
  ]
    .filter(Boolean)
    .join("\n");

  const baseContents: GeminiContent[] = [];
  if (Array.isArray(params.history)) {
    for (const h of params.history.slice(-12)) {
      const text = (h.content || "").trim().slice(0, 1200);
      if (!text) continue;
      baseContents.push({
        role: h.role === "assistant" ? "model" : "user",
        parts: [{ text }],
      });
    }
  }
  baseContents.push({ role: "user", parts: [{ text: params.question }] });

  for (const model of getCandidateModels()) {
    try {
      const contents: GeminiContent[] = baseContents.map((c) => ({
        role: c.role,
        parts: [...c.parts],
      }));
      const toolsUsed: string[] = [];
      const collectedSources: GroundedSource[] = [];
      const collectedMediaCards: ToolMediaCard[] = [];
      const collectedImages: ToolImageResult[] = [];
      const seenUrls = new Set<string>();
      const seenCardTitles = new Set<string>();
      const seenImageUrls = new Set<string>();

      for (let round = 0; round < 3; round += 1) {
        const res = await fetch(
          `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemText }] },
              contents,
              tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
              generationConfig: { temperature: 0.45, maxOutputTokens: 1600 },
            }),
            signal: AbortSignal.timeout(14000),
            cache: "no-store",
          }
        );

        if (!res.ok) break;
        const payload = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
        };
        const parts = payload.candidates?.[0]?.content?.parts || [];
        const fnCalls = parts.filter((p) => p.functionCall?.name);

        if (fnCalls.length === 0) {
          const text = parts
            .map((p) => p.text || "")
            .join("")
            .trim();
          if (text) {
            return {
              reply: text.slice(0, 6000),
              sources: collectedSources.slice(0, 8),
              toolsUsed,
              mediaCards: collectedMediaCards.slice(0, 4),
              images: collectedImages.slice(0, 4),
              model,
            };
          }
          break;
        }

        // Record model tool call turn
        contents.push({ role: "model", parts });

        // Execute requested tools in PARALLEL for fast Claude/ChatGPT-level latency
        const toolResults = await Promise.all(
          fnCalls.map(async (call) => {
            const fnName = call.functionCall!.name;
            const fnArgs = call.functionCall!.args || {};
            const result = await executeAiTool(fnName, fnArgs, {
              userId: params.userId,
            });
            return { fnName, result };
          })
        );

        const toolResponseParts: GeminiPart[] = [];
        for (const { fnName, result } of toolResults) {
          toolsUsed.push(fnName);
          for (const src of result.sources) {
            if (src.url && !seenUrls.has(src.url)) {
              seenUrls.add(src.url);
              collectedSources.push(src);
            }
          }
          for (const card of result.mediaCards || []) {
            if (card.title && !seenCardTitles.has(card.title.toLowerCase())) {
              seenCardTitles.add(card.title.toLowerCase());
              collectedMediaCards.push(card);
            }
          }
          for (const img of result.images || []) {
            if (img.imageUrl && !seenImageUrls.has(img.imageUrl)) {
              seenImageUrls.add(img.imageUrl);
              collectedImages.push(img);
            }
          }
          toolResponseParts.push({
            functionResponse: {
              name: fnName,
              response: result.data,
            },
          });
        }
        contents.push({ role: "user", parts: toolResponseParts });
      }
    } catch {
      continue;
    }
  }

  return null;
}

/**
 * Determines whether a prompt is scholarship/application/profile-specific and
 * therefore should run through Gemini Function Calling against verified DB data.
 */
export function shouldUseVerifiedDbTools(question: string): boolean {
  const q = question.toLowerCase().trim();
  // Skip casual greetings & small talk
  if (
    /^(hi+|hello+|hey+|yo+|sup+|good\s*(morning|afternoon|evening)|how\s+are\s+you|thanks?|thank\s+you|bye+)\b[!.,?\s]*$/.test(
      q
    )
  ) {
    return false;
  }

  // Conceptual / definition questions ("What is a scholarship?", "Explain grants vs fellowships")
  // should get a natural conversational answer — NOT dump database listings!
  const asksForSpecificActionOrList =
    /\b(available|list|show me|find|give me|open|active|current|latest|match|qualify|eligible|recommend|suggest|deadline|closing|apply|save|bookmark|my profile|my applications?|saved|cgpa)\b/.test(
      q
    );
  const isConceptual =
    !asksForSpecificActionOrList &&
    /^(what\s+(is|are|'s|does)|define\b|meaning\s+of\b|explain\b|difference\s+between\b|how\s+does\s+(a|an|the)?\s*\w+\s+work|types?\s+of\b|why\s+(do|should|are|is)\b|tell\s+me\s+what\b|can\s+you\s+(define|explain)\b)/.test(
      q
    );
  if (isConceptual) return false;

  // Always invoke Jomvera AI's image tool when the user asks for a pic / photo / what something looks like
  if (
    /\b(pic|pics|picture|pictures|photo|photos|image|images|show me|look like|looks like|see what|view of|campus photo)\b/i.test(
      q
    )
  ) {
    return true;
  }

  // Always invoke Jomvera AI's scam checker when a link is pasted with safety/legit intent (or suspicious domain)
  if (
    /(https?:\/\/\S+|[a-z0-9-]+\.(xyz|top|click|tk|ml|ga|cf|buzz|icu|ng|org|edu|gov|com)\/\S*)/i.test(
      question
    ) &&
    /\b(scam|fake|legit|real|safe|check|verify|trust|phish|fraud|suspicious)\b/i.test(q)
  ) {
    return true;
  }

  // Always invoke exact CGPA calculator math tool
  if (
    /\b(cgpa|gpa)\b/i.test(q) &&
    /\b(need|calculate|calc|reach|hit|first class|2:1|second class|semester|units?|credits?|target|raise|boost)\b/i.test(
      q
    )
  ) {
    return true;
  }

  // Named providers or explicit listing/eligibility/profile/application requests use verified DB tools
  if (
    /\b(mtn|ptdf|nlng|shell|chevening|commonwealth|erasmus|daad|fulbright|mastercard|tef|tony elumelu|hult|my profile|my applications?|saved|bookmark|verified)\b/i.test(
      q
    )
  ) {
    return true;
  }

  // Route live current/factual/web/comparison lookups to tools so answers cite real sources
  if (
    /\b(latest|current|today|news|2025|2026|2027|cutoff|cut-off|ranking|best|compare|vs\b|versus|admission|tuition|visa|cost of living|how much|salary|official site|official link|website)\b/i.test(
      q
    )
  ) {
    return true;
  }

  return (
    asksForSpecificActionOrList &&
    /\b(scholarship|grant|fellowship|bursary|funding|fully funded|partially funded|deadline|eligible|eligibility|qualify|cgpa|apply|opportunity|opportunities)\b/i.test(
      q
    )
  );
}
