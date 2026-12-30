import { createAdminClient } from "@/lib/supabase/admin";
import { assessStructuredEligibility } from "@/lib/opportunities/eligibility-engine";
import {
  mapDbRowToFullProfile,
  type FullStudentProfile,
} from "@/lib/opportunities/student-profile";
import { resolveScholarshipCardPhoto } from "@/lib/opportunities/scholarship-images";

export const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: "search_verified_scholarships",
    description:
      "Search Jomvera's verified PostgreSQL scholarship & opportunity database. ALWAYS call this BEFORE answering any specific scholarship, grant, fellowship, funding, deadline, or eligibility question. Never invent scholarships or URLs.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Keywords like MTN, Chevening, engineering, masters, Nigeria, UK, startup grant, etc.",
        },
        funding_type: {
          type: "string",
          enum: ["fully_funded", "partially_funded", "grant", "paid_internship", "prize", "all"],
          description: "Optional funding filter.",
        },
        degree_level: {
          type: "string",
          description: "Optional degree level such as undergraduate, masters, phd, postgraduate.",
        },
        limit: {
          type: "integer",
          description: "Maximum results to return (1-8).",
        },
      },
    },
  },
  {
    name: "get_student_profile",
    description:
      "Retrieve the authenticated student's saved academic profile (ONLY call when the user asks about THEIR own eligibility, personal matches, profile completion, or personalized recommendations — NEVER call for casual greetings or unrelated questions).",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "check_scholarship_eligibility",
    description:
      "Evaluate the authenticated student's eligibility against a specific scholarship's verified criteria in Jomvera's database. Returns match score, eligibility status, reasons, missing requirements, and disqualifying conditions.",
    parameters: {
      type: "object",
      properties: {
        scholarship_query: {
          type: "string",
          description: "Exact scholarship title, sponsor, or UUID.",
        },
      },
      required: ["scholarship_query"],
    },
  },
  {
    name: "get_my_applications",
    description:
      "List the authenticated student's saved scholarships and tracked applications (status, progress percentage, and deadlines).",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "find_images",
    description:
      "Fetch real high-resolution photographs (universities, campuses, cities, landmarks, countries, people, science, objects) to display directly inside the chat. ALWAYS call this whenever the user asks for a picture, photo, image, 'show me', or 'what does X look like'. NEVER say you cannot send pictures.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Clear Wikipedia search term, e.g. 'Trent University', 'University of Oxford', 'Lagos skyline', 'Eiffel Tower'.",
        },
        limit: {
          type: "integer",
          description: "Number of photos to return (1-4).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "check_scam_link",
    description:
      "Verify whether a scholarship, grant, or job link sent to a student (e.g. from WhatsApp, TikTok, or email) is safe/legitimate or a likely scam. Checks HTTPS, Jomvera's verified source registry, suspicious TLDs, processing fee language, free-email contacts, and HTTP status.",
    parameters: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The URL to inspect, e.g. https://example.xyz/mtn-grant",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "calculate_cgpa_target",
    description:
      "Perform EXACT mathematical CGPA target calculations (never guess GPA math!). Use whenever a student asks what GPA they need in remaining semesters/credits to graduate with First Class (4.5), 2:1 (3.5), or meet a scholarship cutoff.",
    parameters: {
      type: "object",
      properties: {
        current_cgpa: {
          type: "number",
          description: "Current cumulative GPA, e.g. 3.6",
        },
        completed_units_or_semesters: {
          type: "number",
          description: "Number of semesters or credit units already completed (e.g. 4 semesters or 80 units).",
        },
        remaining_units_or_semesters: {
          type: "number",
          description: "Number of semesters or credit units left (e.g. 2 semesters or 40 units).",
        },
        target_cgpa: {
          type: "number",
          description: "Desired final CGPA, e.g. 4.5 for First Class or 3.5 for MTN.",
        },
        scale: {
          type: "number",
          description: "Grading scale maximum: 5.0 (default for Nigeria) or 4.0.",
        },
      },
      required: [
        "current_cgpa",
        "completed_units_or_semesters",
        "remaining_units_or_semesters",
        "target_cgpa",
      ],
    },
  },
  {
    name: "search_live_web",
    description:
      "Fast live web & encyclopedia lookup for real-world facts, universities, countries, deadlines, tech companies, admission cutoffs, definitions, news, or scholarships NOT yet in Jomvera's internal verified database. Returns concise snippets and verified clickable URLs.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Concise search query (e.g. 'Chevening Nigeria 2027 deadline', 'FUTA admission cutoff Computer Science', 'best tech internships Africa').",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "save_scholarship",
    description:
      "Bookmark a verified scholarship into the authenticated student's Saved Scholarships list when the user explicitly asks to save or bookmark it.",
    parameters: {
      type: "object",
      properties: {
        opportunity_id: { type: "string", description: "Opportunity ID from search_verified_scholarships." },
        title: { type: "string", description: "Exact scholarship title." },
        sponsor: { type: "string", description: "Sponsor / organization name." },
        deadline: { type: "string", description: "Deadline label." },
        source_url: { type: "string", description: "Official verified portal URL." },
      },
      required: ["opportunity_id", "title"],
    },
  },
] as const;

export interface ToolExecutionContext {
  userId: string | null;
  sessionHasProfile?: boolean;
}

export interface ToolMediaCard {
  slug?: string | null;
  title: string;
  sponsor: string;
  reward: string;
  deadline: string;
  location: string;
  officialUrl: string | null;
  photoUrl: string;
}

export interface ToolImageResult {
  title: string;
  imageUrl: string;
  pageUrl: string;
}

export interface ExecutedToolResult {
  name: string;
  data: Record<string, unknown>;
  sources: Array<{ title: string; url: string }>;
  mediaCards: ToolMediaCard[];
  images: ToolImageResult[];
}

export async function executeAiTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<ExecutedToolResult> {
  const admin = createAdminClient();
  const sources: Array<{ title: string; url: string }> = [];
  const mediaCards: ToolMediaCard[] = [];
  const images: ToolImageResult[] = [];

  if (name === "search_verified_scholarships") {
    const query = String(args.query || "").trim().toLowerCase().slice(0, 100);
    const fundingType = String(args.funding_type || "all").trim();
    const degreeLevel = String(args.degree_level || "").trim().toLowerCase();
    const limit = Math.min(8, Math.max(1, Number(args.limit || 6)));
    const nowIso = new Date().toISOString();

    let dbQuery = admin
      .from("scholarships")
      .select(
        "id, slug, title, short_title, sponsor, reward, funding_type, location, deadline, deadline_at, external_url, logo_url, cover_url, source_name, verified_source, link_status, last_verified_at, min_cgpa_5, eligibility, tags, summary"
      )
      .eq("status", "open")
      .is("archived_at", null)
      .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
      .order("featured", { ascending: false })
      .order("last_verified_at", { ascending: false, nullsFirst: false })
      .limit(50);

    if (fundingType && fundingType !== "all") {
      dbQuery = dbQuery.eq("funding_type", fundingType);
    }

    const { data, error } = await dbQuery;
    if (error) {
      return { name, data: { error: error.message, results: [] }, sources, mediaCards, images };
    }

    const matches = (data || [])
      .filter((r) => {
        const hay = [
          r.title,
          r.sponsor,
          r.summary,
          r.location,
          r.reward,
          ...(Array.isArray(r.eligibility) ? r.eligibility : []),
          ...(Array.isArray(r.tags) ? r.tags : []),
        ]
          .join(" ")
          .toLowerCase();
        if (query && !query.split(/\s+/).filter(Boolean).some((t) => hay.includes(t))) {
          return false;
        }
        if (degreeLevel && !hay.includes(degreeLevel)) {
          return false;
        }
        return true;
      })
      .slice(0, limit);

    const results = matches.map((r) => {
      if (r.external_url) {
        sources.push({
          title: `${r.short_title || r.title} (Official Portal)`,
          url: String(r.external_url),
        });
      }
      mediaCards.push({
        slug: r.slug ? String(r.slug) : null,
        title: String(r.title),
        sponsor: String(r.sponsor || ""),
        reward: String(r.reward || ""),
        deadline: String(r.deadline || "Check official portal"),
        location: String(r.location || ""),
        officialUrl: r.external_url ? String(r.external_url) : null,
        photoUrl:
          (r.cover_url ? String(r.cover_url) : "") ||
          (r.logo_url ? String(r.logo_url) : "") ||
          resolveScholarshipCardPhoto({
            slug: r.slug ? String(r.slug) : null,
            title: String(r.title),
            location: String(r.location || ""),
            sponsor: String(r.sponsor || ""),
          }),
      });
      return {
        id: r.id,
        title: r.title,
        sponsor: r.sponsor,
        reward: r.reward,
        fundingType: r.funding_type,
        location: r.location,
        deadline: r.deadline || "Check official portal",
        officialUrl: r.external_url || null,
        verifiedSource: Boolean(r.verified_source),
        linkStatus: r.link_status || "unchecked",
        lastVerifiedAt: r.last_verified_at || null,
        minCgpa5: r.min_cgpa_5 ?? null,
        eligibility: Array.isArray(r.eligibility) ? r.eligibility.slice(0, 4) : [],
      };
    });

    return {
      name,
      data: {
        count: results.length,
        source: "Jomvera Verified PostgreSQL Scholarship Database",
        results,
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "get_student_profile") {
    if (!ctx.userId) {
      return {
        name,
        data: {
          authenticated: false,
          note: "User is not signed in. Ask them to share their course, level, country, and CGPA in chat or sign in.",
        },
        sources,
        mediaCards,
        images,
      };
    }
    const { data } = await admin
      .from("student_profiles")
      .select("*")
      .eq("user_id", ctx.userId)
      .maybeSingle();

    if (!data) {
      return {
        name,
        data: {
          authenticated: true,
          profileExists: false,
          note: "No saved student profile yet. Invite the user to share their details in chat or complete the Profile tab.",
        },
        sources,
        mediaCards,
        images,
      };
    }
    const p = mapDbRowToFullProfile(data);
    return {
      name,
      data: {
        authenticated: true,
        profileExists: p.completionPct > 0,
        completionPct: p.completionPct,
        profile: p,
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "check_scholarship_eligibility") {
    const q = String(args.scholarship_query || "").trim().toLowerCase();
    if (!q) {
      return { name, data: { error: "Provide a scholarship name or ID." }, sources, mediaCards, images };
    }

    let profile: FullStudentProfile | null = null;
    if (ctx.userId) {
      const { data: profRow } = await admin
        .from("student_profiles")
        .select("*")
        .eq("user_id", ctx.userId)
        .maybeSingle();
      if (profRow) profile = mapDbRowToFullProfile(profRow);
    }

    const { data: rows } = await admin
      .from("scholarships")
      .select("*")
      .eq("status", "open")
      .is("archived_at", null)
      .limit(50);

    const found = (rows || []).find(
      (r) =>
        String(r.id).toLowerCase() === q ||
        String(r.title || "").toLowerCase().includes(q) ||
        String(r.sponsor || "").toLowerCase().includes(q)
    );

    if (!found) {
      return {
        name,
        data: {
          found: false,
          note: `No exact verified scholarship matching "${args.scholarship_query}" was found in Jomvera's database. Be honest and do not invent eligibility criteria.`,
        },
        sources,
        mediaCards,
        images,
      };
    }

    if (found.external_url) {
      sources.push({
        title: `${found.short_title || found.title} (Official Portal)`,
        url: String(found.external_url),
      });
    }
    mediaCards.push({
      slug: found.slug ? String(found.slug) : null,
      title: String(found.title),
      sponsor: String(found.sponsor || ""),
      reward: String(found.reward || ""),
      deadline: String(found.deadline || "Check official portal"),
      location: String(found.location || ""),
      officialUrl: found.external_url ? String(found.external_url) : null,
      photoUrl:
        (found.cover_url ? String(found.cover_url) : "") ||
        (found.logo_url ? String(found.logo_url) : "") ||
        resolveScholarshipCardPhoto({
          slug: found.slug ? String(found.slug) : null,
          title: String(found.title),
          location: String(found.location || ""),
          sponsor: String(found.sponsor || ""),
        }),
    });

    const assessment = assessStructuredEligibility({
      profile,
      scholarship: {
        title: String(found.title || ""),
        summary: String(found.summary || ""),
        reward: String(found.reward || ""),
        fundingType: String(found.funding_type || "unknown"),
        location: String(found.location || ""),
        minCgpa5: typeof found.min_cgpa_5 === "number" ? found.min_cgpa_5 : null,
        verifiedCriteria: Array.isArray(found.verified_criteria)
          ? found.verified_criteria.map(String)
          : Array.isArray(found.eligibility)
            ? found.eligibility.map(String)
            : [],
        excludedConditions: Array.isArray(found.excluded_conditions)
          ? found.excluded_conditions.map(String)
          : [],
        degreeLevels: Array.isArray(found.degree_levels)
          ? found.degree_levels.map(String)
          : [],
        academicLevels: Array.isArray(found.academic_levels)
          ? found.academic_levels.map(String)
          : [],
        eligibleNationalities: Array.isArray(found.eligible_nationalities)
          ? found.eligible_nationalities.map(String)
          : [],
        requiredCourses: Array.isArray(found.required_courses)
          ? found.required_courses.map(String)
          : [],
        tags: Array.isArray(found.tags) ? found.tags.map(String) : [],
      },
    });

    return {
      name,
      data: {
        found: true,
        scholarship: {
          id: found.id,
          title: found.title,
          sponsor: found.sponsor,
          deadline: found.deadline,
          officialUrl: found.external_url,
          lastVerifiedAt: found.last_verified_at,
        },
        assessment,
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "get_my_applications") {
    if (!ctx.userId) {
      return {
        name,
        data: { authenticated: false, saved: [], applications: [] },
        sources,
        mediaCards,
        images,
      };
    }
    const [savedRes, appsRes] = await Promise.all([
      admin
        .from("saved_scholarships")
        .select("opportunity_id, title, sponsor, deadline, source_url")
        .eq("user_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("scholarship_applications")
        .select("opportunity_id, title, sponsor, status, progress_pct, deadline, source_url")
        .eq("user_id", ctx.userId)
        .order("updated_at", { ascending: false })
        .limit(20),
    ]);
    return {
      name,
      data: {
        authenticated: true,
        savedCount: savedRes.data?.length || 0,
        saved: savedRes.data || [],
        applicationsCount: appsRes.data?.length || 0,
        applications: appsRes.data || [],
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "find_images") {
    const query = String(args.query || "").trim().slice(0, 120);
    const limit = Math.min(4, Math.max(1, Number(args.limit || 4)));
    if (!query) {
      return { name, data: { count: 0, images: [] }, sources, mediaCards, images };
    }

    try {
      const ua = "JomveraVera/1.0 (https://jomvera.com; marvinsdev401@gmail.com)";
      const searchRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json`,
        { headers: { "User-Agent": ua }, signal: AbortSignal.timeout(5500) }
      );
      const searchData = (await searchRes.json()) as {
        query?: { search?: Array<{ title?: string }> };
      };
      const topTitle = searchData.query?.search?.[0]?.title;
      if (topTitle) {
        const imgRes = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(topTitle)}&generator=images&gimlimit=18&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json`,
          { headers: { "User-Agent": ua }, signal: AbortSignal.timeout(5500) }
        );
        const imgData = (await imgRes.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title?: string;
                imageinfo?: Array<{
                  url?: string;
                  thumburl?: string;
                  descriptionurl?: string;
                  mime?: string;
                  width?: number;
                  height?: number;
                }>;
              }
            >;
          };
        };

        const found = Object.values(imgData.query?.pages || {})
          .map((p) => {
            const info = p.imageinfo?.[0];
            if (!info) return null;
            if (!/^image\/(jpeg|png|webp)$/i.test(info.mime || "")) return null;
            if ((info.width || 0) < 400 || (info.height || 0) < 250) return null;
            const rawTitle = String(p.title || "");
            if (/logo|icon|seal|crest|flag|coat_of_arms|map|wordmark|signature|locator|commons-logo|wiki|ambox/i.test(rawTitle)) {
              return null;
            }
            const imgUrl = info.thumburl || info.url;
            if (!imgUrl) return null;
            return {
              title: rawTitle
                .replace(/^File:/i, "")
                .replace(/\.[a-z]+$/i, "")
                .replace(/_/g, " ")
                .trim()
                .slice(0, 72),
              imageUrl: imgUrl,
              pageUrl: info.descriptionurl || imgUrl,
            };
          })
          .filter((x): x is ToolImageResult => x !== null)
          .slice(0, limit);

        for (const item of found) {
          images.push(item);
        }
      }
    } catch {
      // Fail gracefully without crashing chat
    }

    return {
      name,
      data: {
        count: images.length,
        note:
          images.length > 0
            ? `Real photographs for "${query}" are now displayed directly in the chat above/below your message. Briefly describe them warmly!`
            : `No freely licensed photo was found for "${query}". Describe it vividly and share a Google Images search suggestion.`,
        images,
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "check_scam_link") {
    const rawUrl = String(args.url || "").trim();
    const withProto = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let parsed: URL | null = null;
    try {
      const candidate = new URL(withProto);
      if (
        (candidate.protocol === "https:" || candidate.protocol === "http:") &&
        candidate.hostname.includes(".")
      ) {
        parsed = candidate;
      }
    } catch {
      parsed = null;
    }

    if (!parsed) {
      return {
        name,
        data: {
          verdict: "High Risk",
          riskScore: 95,
          reasons: ["The link is not a valid web address."],
        },
        sources,
        mediaCards,
        images,
      };
    }

    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    const isPrivate =
      /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|0\.0\.0\.0)/i.test(
        host
      );
    if (isPrivate) {
      return {
        name,
        data: {
          verdict: "High Risk",
          riskScore: 90,
          reasons: ["Link points to an internal/private address."],
        },
        sources,
        mediaCards,
        images,
      };
    }

    const reasons: string[] = [];
    let riskScore = 0;

    // 1. Cross-check Jomvera verified registry first
    const { data: verifiedMatch } = await admin
      .from("opportunity_sources")
      .select("source_name, official_url, verified, last_verified_at")
      .ilike("domain", host)
      .limit(1)
      .maybeSingle();

    if (verifiedMatch?.verified) {
      return {
        name,
        data: {
          url: parsed.toString(),
          domain: host,
          verdict: "Safe (Verified by Jomvera)",
          riskScore: 0,
          officialSource: verifiedMatch.source_name,
          lastVerifiedAt: verifiedMatch.last_verified_at,
          reasons: [
            `Matches Jomvera's independently verified provider registry (${verifiedMatch.source_name}).`,
            parsed.protocol === "https:"
              ? "Uses encrypted HTTPS connection."
              : "Warning: URL uses HTTP instead of HTTPS — switch to https://.",
          ],
        },
        sources: [
          ...sources,
          {
            title: `${verifiedMatch.source_name} (Verified Official Portal)`,
            url: String(verifiedMatch.official_url),
          },
        ],
        mediaCards,
        images,
      };
    }

    // 2. Heuristic checks on URL structure
    if (parsed.protocol !== "https:") {
      riskScore += 25;
      reasons.push("Uses unencrypted HTTP instead of HTTPS.");
    }
    if (/\.(xyz|top|click|tk|ml|ga|cf|zip|mov|buzz|gq|work|icu)$/i.test(host)) {
      riskScore += 35;
      reasons.push(`Suspicious high-risk domain extension (.${host.split(".").pop()}).`);
    }
    if (/bit\.ly|tinyurl\.com|t\.co|rb\.gy|cutt\.ly|shorturl/i.test(host)) {
      riskScore += 25;
      reasons.push("Uses a URL shortener that hides the real destination website.");
    }
    if (/(free|win|claim|bonus|urgent|mtn-?grant|govt-?relief|bursary-?pay|cash-?app)/i.test(parsed.href)) {
      riskScore += 30;
      reasons.push("URL contains classic scam/phishing keywords.");
    }
    if (/(blogspot\.|wordpress\.com|wixsite\.|sites\.google\.|netlify\.app|glitch\.me)/i.test(host)) {
      riskScore += 20;
      reasons.push("Hosted on a free blog/subdomain platform — legitimate scholarship bodies usually own their official domain.");
    }

    // 3. Safe live HTML snippet scan (strict 4.5s timeout, 40 KB cap)
    let pageTitle = "";
    try {
      const res = await fetch(parsed.toString(), {
        headers: { "User-Agent": "JomveraLinkGuard/1.0 (+https://jomvera.com)" },
        redirect: "follow",
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) {
        riskScore += 15;
        reasons.push(`Website returned HTTP ${res.status} (could be expired, broken, or blocking bots).`);
      }
      const ctype = res.headers.get("content-type") || "";
      if (ctype.includes("text/html")) {
        const html = (await res.text()).slice(0, 40000);
        const tMatch = html.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
        pageTitle = tMatch?.[1]?.replace(/\s+/g, " ").trim() || "";
        const plain = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, " ");
        if (/(processing fee|pay\s+₦?\s?\d+|registration fee|bank transfer|send money|western union|whatsapp group to claim|share to \d+ (groups|friends))/i.test(plain)) {
          riskScore += 45;
          reasons.push("Page text mentions fees, transfers, or WhatsApp chain-sharing — classic scholarship scam red flags!");
        }
        if (/(@gmail\.com|@yahoo\.com|@hotmail\.com)/i.test(plain) && !/\.edu|\.gov|\.org/i.test(host)) {
          riskScore += 15;
          reasons.push("Uses a free personal email (Gmail/Yahoo) instead of an official domain email.");
        }
      }
    } catch {
      reasons.push("Could not reach the page directly (timed out or blocked). Verify manually on the sponsor's main site.");
      riskScore += 10;
    }

    const clamped = Math.min(100, riskScore);
    const verdict =
      clamped >= 45
        ? "High Risk — Likely Scam"
        : clamped >= 20
          ? "Be Careful — Verify Manually"
          : "Looks Reasonable (Not Yet Verified by Jomvera)";

    if (reasons.length === 0) {
      reasons.push(
        "No obvious scam keywords or suspicious extensions detected — still confirm the link directly on the official organization's website or social handle."
      );
    }

    return {
      name,
      data: {
        url: parsed.toString(),
        domain: host,
        pageTitle,
        verdict,
        riskScore: clamped,
        reasons,
        goldenRule: "Legitimate scholarships NEVER ask you to pay a processing fee or forward WhatsApp links to unlock awards.",
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "calculate_cgpa_target") {
    const current = Number(args.current_cgpa);
    const completed = Number(args.completed_units_or_semesters);
    const remaining = Number(args.remaining_units_or_semesters);
    const target = Number(args.target_cgpa);
    const scale = Number(args.scale) === 4 ? 4.0 : 5.0;

    if (
      !Number.isFinite(current) ||
      !Number.isFinite(completed) ||
      !Number.isFinite(remaining) ||
      !Number.isFinite(target) ||
      completed <= 0 ||
      remaining <= 0 ||
      current < 0 ||
      current > scale ||
      target <= 0 ||
      target > scale
    ) {
      return {
        name,
        data: {
          error: "Invalid CGPA numbers. Please confirm current CGPA, completed semesters/units, remaining semesters/units, target CGPA, and scale (5.0 or 4.0).",
        },
        sources,
        mediaCards,
        images,
      };
    }

    const total = completed + remaining;
    const requiredPoints = target * total - current * completed;
    const requiredGpa = requiredPoints / remaining;
    const maxPossibleFinal = (current * completed + scale * remaining) / total;
    const roundedRequired = Number(requiredGpa.toFixed(2));
    const roundedMax = Number(maxPossibleFinal.toFixed(2));

    let status: string;
    if (requiredGpa <= current) {
      status = "Comfortably Achievable (Already ahead of pace!)";
    } else if (requiredGpa <= scale - 0.15) {
      status = "Achievable with Focused Effort";
    } else if (requiredGpa <= scale) {
      status = "Very Tight — Requires Near-Perfect Grades";
    } else {
      status = "Mathematically Above Scale Maximum";
    }

    return {
      name,
      data: {
        currentCgpa: current,
        targetCgpa: target,
        scale,
        completed,
        remaining,
        requiredAverageGpa: roundedRequired,
        maxPossibleFinalCgpa: roundedMax,
        status,
        note:
          requiredGpa > scale
            ? `Even with a perfect ${scale.toFixed(2)} in every remaining semester/unit, your highest possible CGPA is ${roundedMax.toFixed(2)}/${scale.toFixed(2)}.`
            : `You need an average GPA of ${roundedRequired.toFixed(2)}/${scale.toFixed(2)} across your remaining ${remaining} semester(s)/unit(s) to hit ${target.toFixed(2)}.`,
      },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "save_scholarship") {
    if (!ctx.userId) {
      return {
        name,
        data: { saved: false, error: "Sign in to save scholarships." },
        sources,
        mediaCards,
        images,
      };
    }
    const opportunityId = String(args.opportunity_id || "").trim().slice(0, 160);
    const title = String(args.title || "").trim().slice(0, 200);
    if (!opportunityId || !title) {
      return { name, data: { saved: false, error: "Missing scholarship ID or title." }, sources, mediaCards, images };
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      opportunityId
    );
    const { error } = await admin.from("saved_scholarships").upsert(
      {
        user_id: ctx.userId,
        opportunity_id: opportunityId,
        opportunity_db_id: isUuid ? opportunityId : null,
        title,
        sponsor: String(args.sponsor || "").slice(0, 140),
        deadline: String(args.deadline || "").slice(0, 120),
        source_url: args.source_url ? String(args.source_url).slice(0, 400) : null,
      },
      { onConflict: "user_id,opportunity_id" }
    );
    return {
      name,
      data: error ? { saved: false, error: error.message } : { saved: true, title },
      sources,
      mediaCards,
      images,
    };
  }

  if (name === "search_live_web") {
    const query = String(args.query || "").trim().slice(0, 160);
    if (!query) {
      return { name, data: { results: [] }, sources, mediaCards, images };
    }

    const webResults: Array<{ title: string; snippet: string; url: string; source: string }> = [];
    const seen = new Set<string>();

    const pushResult = (item: { title: string; snippet: string; url: string; source: string }) => {
      if (!item.url || !item.url.startsWith("http") || seen.has(item.url)) return;
      seen.add(item.url);
      webResults.push(item);
      sources.push({ title: item.title.slice(0, 72), url: item.url });
    };

    const wikiTask = (async () => {
      try {
        const res = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&utf8=&format=json&origin=*`,
          { signal: AbortSignal.timeout(3500), cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          query?: { search?: Array<{ title: string; snippet: string }> };
        };
        for (const r of json.query?.search || []) {
          const clean = String(r.snippet || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
          const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(r.title.replace(/ /g, "_"))}`;
          pushResult({ title: r.title, snippet: clean.slice(0, 260), url, source: "Wikipedia" });
        }
      } catch {
        // Ignore timeout/network
      }
    })();

    const ddgTask = (async () => {
      try {
        const res = await fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
          { signal: AbortSignal.timeout(3500), cache: "no-store" }
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          Heading?: string;
          AbstractText?: string;
          AbstractURL?: string;
          RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
        };
        if (json.AbstractText && json.AbstractURL) {
          pushResult({
            title: json.Heading || query,
            snippet: String(json.AbstractText).slice(0, 280),
            url: json.AbstractURL,
            source: "Web Reference",
          });
        }
        for (const rt of (json.RelatedTopics || []).slice(0, 4)) {
          if (rt.Text && rt.FirstURL) {
            pushResult({
              title: rt.Text.split(" - ")[0].slice(0, 72),
              snippet: rt.Text.slice(0, 220),
              url: rt.FirstURL,
              source: "Web Reference",
            });
          }
        }
      } catch {
        // Ignore timeout/network
      }
    })();

    const ddgLiteTask = (async () => {
      try {
        const res = await fetch(
          `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
          {
            headers: { "User-Agent": "Mozilla/5.0 (compatible; JomveraAI/1.0)" },
            signal: AbortSignal.timeout(4000),
            cache: "no-store",
          }
        );
        if (!res.ok) return;
        const html = await res.text();
        const blockRe = /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:class="result__snippet"[^>]*>([\s\S]*?)<\/a>|class="result__snippet"[^>]*>([\s\S]*?)<\/div>)/gi;
        let match: RegExpExecArray | null;
        let count = 0;
        while ((match = blockRe.exec(html)) !== null && count < 4) {
          let href = match[1] || "";
          const uddg = href.match(/[?&]uddg=([^&]+)/);
          if (uddg) href = decodeURIComponent(uddg[1]);
          const title = (match[2] || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
          const snip = (match[3] || match[4] || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
          if (href.startsWith("http") && title) {
            pushResult({ title, snippet: snip.slice(0, 260), url: href, source: "Live Web" });
            count += 1;
          }
        }
      } catch {
        // Ignore timeout/network
      }
    })();

    await Promise.all([wikiTask, ddgTask, ddgLiteTask]);
    return {
      name,
      data: { query, count: webResults.length, results: webResults.slice(0, 6) },
      sources,
      mediaCards,
      images,
    };
  }

  return { name, data: { error: `Unknown tool: ${name}` }, sources, mediaCards, images };
}
