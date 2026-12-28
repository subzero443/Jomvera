import { callGeminiJson } from "@/lib/opportunities/gemini-client";

const PRIVATE_HOST_PATTERN =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|0\.0\.0\.0)/i;

function isSafePublicUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname || !u.hostname.includes(".")) return null;
    if (PRIVATE_HOST_PATTERN.test(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

export interface WebDiscoveredScholarship {
  id: string;
  slug: string | null;
  title: string;
  sponsor: string;
  summary: string;
  reward: string;
  fundingType: string;
  fundingCoverage: string;
  location: string;
  deadline: string;
  deadlineAt: null;
  externalUrl: string;
  sourceName: string;
  sourceDomain: string;
  verifiedSource: false;
  sourceOrigin: "web_discovery";
  linkStatus: "live" | "check";
  lastVerifiedAt: string;
  minCgpa5: null;
  verifiedCriteria: string[];
  requiredDocuments: Array<{ docType: string; label: string; required: boolean }>;
  ogImage: string | null;
  iconUrl: string | null;
}

interface RawGeminiScholarship {
  title?: string;
  sponsor?: string;
  officialUrl?: string;
  reward?: string;
  fundingType?: string;
  location?: string;
  deadline?: string;
  summary?: string;
  eligibility?: string[];
}

async function enrichOfficialMetadata(rawUrl: string): Promise<{
  finalUrl: string;
  domain: string;
  linkStatus: "live" | "check";
  ogImage: string | null;
  iconUrl: string;
  metaDescription: string | null;
}> {
  const parsed = isSafePublicUrl(rawUrl);
  if (!parsed) {
    throw new Error("Unsafe URL");
  }
  const domain = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const favicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`;

  try {
    const res = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; JomveraBot/1.0; +https://jomvera.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(4500),
    });

    const finalParsed = isSafePublicUrl(res.url || parsed.toString()) || parsed;
    const finalDomain = finalParsed.hostname.replace(/^www\./, "").toLowerCase();
    const linkStatus: "live" | "check" = res.ok ? "live" : "check";
    const ctype = res.headers.get("content-type") || "";

    if (!res.ok || !ctype.includes("text/html")) {
      return {
        finalUrl: finalParsed.toString(),
        domain: finalDomain,
        linkStatus,
        ogImage: null,
        iconUrl: favicon,
        metaDescription: null,
      };
    }

    const html = (await res.text()).slice(0, 75000);
    const pick = (re: RegExp): string | null => {
      const m = html.match(re);
      if (!m?.[1]) return null;
      try {
        const abs = isSafePublicUrl(new URL(m[1].trim(), finalParsed.toString()).toString());
        return abs ? abs.toString() : null;
      } catch {
        return null;
      }
    };

    const ogImage =
      pick(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      pick(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
      pick(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);

    const iconUrl =
      pick(/<link[^>]+rel=["']apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ||
      pick(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']apple-touch-icon[^"']*["']/i) ||
      favicon;

    const descMatch =
      html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{20,320})["']/i) ||
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{20,320})["']/i);
    const metaDescription = descMatch?.[1]
      ? descMatch[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim()
      : null;

    return {
      finalUrl: finalParsed.toString(),
      domain: finalDomain,
      linkStatus,
      ogImage,
      iconUrl,
      metaDescription,
    };
  } catch {
    return {
      finalUrl: parsed.toString(),
      domain,
      linkStatus: "check",
      ogImage: null,
      iconUrl: favicon,
      metaDescription: null,
    };
  }
}

function mapFundingCoverage(fundingType: string, reward: string): string {
  const f = (fundingType || "").toLowerCase();
  const r = (reward || "").toLowerCase();
  if (f === "fully_funded" || r.includes("full tuition") || r.includes("fully funded") || r.includes("100%")) {
    return "Fully Funded";
  }
  if (f === "grant" || r.includes("grant") || r.includes("seed")) return "Grant / Seed";
  if (f === "partially_funded" || r.includes("partial")) return "Partially Funded";
  return "Check Portal";
}

/**
 * Discovers real matching scholarships from the broader web using Gemini 3.5 Flash-Lite
 * and enriches every result with live metadata (og:image, apple-touch-icon, HTTP status)
 * directly from the official provider's website.
 */
export async function searchWebScholarships(params: {
  query: string;
  degreeLevel?: string;
  country?: string;
  fundingType?: string;
  existingTitles: Set<string>;
  limit?: number;
}): Promise<WebDiscoveredScholarship[]> {
  const q = params.query.trim().slice(0, 120);
  if (q.length < 2) return [];
  const limit = Math.min(6, Math.max(1, params.limit || 5));

  const filterHints = [
    params.degreeLevel ? `Degree/Level: ${params.degreeLevel}` : "",
    params.country ? `Eligible Country/Nationality: ${params.country}` : "",
    params.fundingType && params.fundingType !== "all"
      ? `Funding Type: ${params.fundingType}`
      : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const prompt = [
    `Find up to ${limit} real, distinct, legitimate scholarships, grants, or fellowships matching the search query: "${q}".`,
    filterHints ? `Additional filters: ${filterHints}` : "",
    "CRITICAL RULES:",
    "- Every item MUST be a REAL existing scholarship with its REAL official university, government, or foundation website URL (never blogs, aggregator spam, or fake URLs).",
    "- Keep each scholarship distinct (no duplicate awards pointing to the same exact URL).",
    "- Never invent fake deadlines — use the real recurring cycle (e.g. 'Annual Cycle · Jan') or 'Check official portal'.",
    'Return ONLY a valid JSON array: [{"title":"","sponsor":"","officialUrl":"https://...","reward":"","fundingType":"fully_funded|partially_funded|grant|unknown","location":"","deadline":"","summary":"","eligibility":["criterion 1","criterion 2"]}]',
  ]
    .filter(Boolean)
    .join("\n");

  const aiRes = await callGeminiJson<RawGeminiScholarship[]>(prompt, {
    temperature: 0.15,
    useSearchGrounding: false,
    timeoutMs: 14000,
  });

  const rawItems = Array.isArray(aiRes?.data) ? aiRes.data : [];
  if (rawItems.length === 0) return [];

  const seenUrls = new Set<string>();
  const uniqueRaw: RawGeminiScholarship[] = [];
  for (const item of rawItems) {
    const title = String(item.title || "").trim();
    const urlStr = String(item.officialUrl || "").trim();
    const parsed = isSafePublicUrl(urlStr);
    if (!title || !parsed) continue;
    const normTitle = title.toLowerCase();
    const normUrl = parsed.toString().replace(/\/+$/, "").toLowerCase();
    if (params.existingTitles.has(normTitle)) continue;
    if (seenUrls.has(normUrl)) continue;
    seenUrls.add(normUrl);
    uniqueRaw.push({ ...item, title, officialUrl: parsed.toString() });
    if (uniqueRaw.length >= limit) break;
  }

  const nowIso = new Date().toISOString();
  const enriched = await Promise.all(
    uniqueRaw.map(async (item, idx): Promise<WebDiscoveredScholarship | null> => {
      try {
        const meta = await enrichOfficialMetadata(String(item.officialUrl));
        const fundingType = String(item.fundingType || "unknown");
        const reward = String(item.reward || "Funding available — check official portal");
        const slugBase = String(item.title || "scholarship")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .slice(0, 42);

        return {
          id: `web-${slugBase}-${idx}`,
          slug: null,
          title: String(item.title),
          sponsor: String(item.sponsor || meta.domain),
          summary: String(item.summary || meta.metaDescription || "Visit the official portal for full program details."),
          reward,
          fundingType,
          fundingCoverage: mapFundingCoverage(fundingType, reward),
          location: String(item.location || "International"),
          deadline: String(item.deadline || "Check official portal"),
          deadlineAt: null,
          externalUrl: meta.finalUrl,
          sourceName: String(item.sponsor || meta.domain),
          sourceDomain: meta.domain,
          verifiedSource: false as const,
          sourceOrigin: "web_discovery" as const,
          linkStatus: meta.linkStatus,
          lastVerifiedAt: nowIso,
          minCgpa5: null,
          verifiedCriteria: Array.isArray(item.eligibility)
            ? item.eligibility.map(String).filter(Boolean).slice(0, 4)
            : ["Confirm full eligibility criteria on the official portal."],
          requiredDocuments: [
            { docType: "transcript", label: "Academic Transcript", required: true },
            { docType: "cv", label: "Updated CV / Resume", required: true },
            { docType: "sop", label: "Statement of Purpose", required: true },
          ],
          ogImage: meta.ogImage,
          iconUrl: meta.iconUrl,
        } satisfies WebDiscoveredScholarship;
      } catch {
        return null;
      }
    })
  );

  return enriched.filter((x): x is WebDiscoveredScholarship => x !== null);
}
