import { OPPORTUNITIES, type OpportunityItem } from "@/lib/jomvera-data";

export type PillarOneCategoryId =
  | "scholarships"
  | "grants_fellowships"
  | "internships_graduate"
  | "entrepreneurship_startups"
  | "competitions_innovation"
  | "career_development";

export const PILLAR_ONE_CATEGORIES: Array<{
  id: PillarOneCategoryId;
  label: string;
  shortLabel: string;
  emoji: string;
}> = [
  {
    id: "scholarships",
    label: "Local & International Scholarships",
    shortLabel: "Scholarships",
    emoji: "🎓",
  },
  {
    id: "grants_fellowships",
    label: "Educational Grants & Fellowships",
    shortLabel: "Grants & Fellowships",
    emoji: "📚",
  },
  {
    id: "internships_graduate",
    label: "Internships & Graduate Roles",
    shortLabel: "Internships & Grads",
    emoji: "💼",
  },
  {
    id: "entrepreneurship_startups",
    label: "Entrepreneurship Grants & Startups",
    shortLabel: "Startups & Grants",
    emoji: "🚀",
  },
  {
    id: "competitions_innovation",
    label: "Competitions & Innovation Programmes",
    shortLabel: "Competitions",
    emoji: "🏆",
  },
  {
    id: "career_development",
    label: "Career Development & Networking",
    shortLabel: "Career Growth",
    emoji: "🤝",
  },
];

export type ApplicationTrackStatus =
  | "not_applied"
  | "saved"
  | "in_progress"
  | "applied";

export interface StudentAiProfile {
  country: string;
  institution: string;
  academicLevel: string;
  course: string;
  cgpa: string;
  cgpaScale: "5.00" | "4.00";
  interests: string;
  preferredFunding: string;
}

export const EXAMPLE_STUDENT_AI_PROFILE: StudentAiProfile = {
  country: "Nigeria",
  institution: "Federal University of Technology, Akure",
  academicLevel: "300 level",
  course: "Urban and Regional Planning",
  cgpa: "4.9",
  cgpaScale: "5.00",
  interests: "Technology, entrepreneurship and international education",
  preferredFunding: "Fully funded scholarships and grants",
};

export const ACADEMIC_LEVEL_OPTIONS = [
  "100 level",
  "200 level",
  "300 level",
  "400 level",
  "500 level",
  "Final Year",
  "Recent Graduate",
  "Postgraduate / Masters",
] as const;

export const FUNDING_PREFERENCE_OPTIONS = [
  "Fully funded scholarships and grants",
  "Local and international scholarships",
  "Educational grants and fellowships",
  "Paid internships and graduate roles",
  "Entrepreneurship & startup funding",
  "All opportunity types",
] as const;

export const INTEREST_SUGGESTIONS = [
  "Technology",
  "Entrepreneurship",
  "International education",
  "Urban planning & sustainability",
  "Design & media",
  "Engineering",
  "Finance & fintech",
  "Research & innovation",
  "Leadership & policy",
] as const;

export interface AiCriterionEvaluation {
  id:
    | "academic"
    | "nationality"
    | "course"
    | "cgpa"
    | "deadline"
    | "funding";
  label: string;
  status: "match" | "partial" | "check";
  detail: string;
  score: number;
  maxScore: number;
}

export type OpportunitySourceType = "verified" | "ai_recommendation";

export interface AiOpportunityMatch {
  opportunity: OpportunityItem & {
    aiCategory: PillarOneCategoryId;
    deadlineAt?: string | null;
    posterId?: string | null;
    minCgpa5?: number | null;
    lastVerifiedAt?: string | null;
    linkStatus?: "live" | "check" | "broken" | "unchecked";
  };
  matchScore: number;
  sourceType: OpportunitySourceType;
  eligibilityExplanation: string;
  criteria: AiCriterionEvaluation[];
}

export type ExtendedOpportunityItem = OpportunityItem & {
  aiCategory: PillarOneCategoryId;
  deadlineAt?: string | null;
  posterId?: string | null;
  minCgpa5?: number | null;
  lastVerifiedAt?: string | null;
  linkStatus?: "live" | "check" | "broken" | "unchecked";
};

/**
 * Additional Pillar 1 opportunities covering every category (local/international
 * scholarships, grants & fellowships, internships/graduate, entrepreneurship &
 * startups, competitions & innovation, career development).
 * Official provider URLs are verified; AI-suggested leads are explicitly marked
 * `verifiedSource: false`.
 */
export const PILLAR_ONE_EXTRA_OPPORTUNITIES: ExtendedOpportunityItem[] = [
  {
    id: "commonwealth-africa-scholarships",
    emoji: "🌍",
    title: "Commonwealth & Partner Africa Merit Scholarship Guide",
    shortTitle: "Commonwealth Africa Guide",
    pillar: "education",
    aiCategory: "scholarships",
    categoryLabel: "International Scholarship",
    reward: "Full Tuition + Stipend + Flights",
    location: "United Kingdom & Africa",
    sponsor: "Commonwealth Scholarship Commission",
    deadline: "Annual Cycle · Check Portal",
    summary:
      "Fully funded postgraduate scholarships for high-achieving students from Commonwealth African nations including Nigeria, focused on sustainable development, urban planning, technology, and public policy.",
    highlights: [
      "Full tuition fees and round-trip airfare covered",
      "Monthly living allowance & thesis grant",
      "Strong fit for high-CGPA students preparing for graduation",
    ],
    eligibility: [
      "Citizen of Nigeria or eligible Commonwealth country",
      "First-class or strong Upper Second Class honours (3.8–5.0/5.00 CGPA)",
      "Demonstrated commitment to national/African development",
    ],
    tags: [
      "Fully Funded",
      "Nigeria",
      "International Education",
      "Urban Planning",
      "Technology",
    ],
    sourceName: "Commonwealth Scholarship Commission",
    sourceUrl: "https://cscuk.fcdo.gov.uk/scholarships/",
    verifiedSource: true,
    featured: true,
    minCgpa5: 4.0,
  },
  {
    id: "mtn-foundation-science-tech",
    emoji: "🎓",
    title: "MTN Foundation Science & Technology Scholarship",
    shortTitle: "MTN Foundation Scholarship",
    pillar: "education",
    aiCategory: "scholarships",
    categoryLabel: "Local Scholarship",
    reward: "₦300,000 / academic session",
    location: "All Public Universities, Nigeria",
    sponsor: "MTN Foundation Nigeria",
    deadline: "Closes Soon · Annual Cohort",
    summary:
      "Annual merit scholarship supporting high-performing 300-level Nigerian undergraduates in public universities across science, technology, engineering, and related disciplines.",
    highlights: [
      "₦300,000 renewable annual tuition & study grant",
      "Access to employability workshops & leadership bootcamps",
      "Open to Federal & State university students (FUTA, UNILAG, OAU, UI & more)",
    ],
    eligibility: [
      "Nigerian citizen in 300 level at a public university",
      "Minimum 3.5 / 5.00 CGPA (First Class or Second Class Upper)",
      "Science, Technology, Engineering, or Environmental/Planning courses",
    ],
    tags: ["Nigeria", "300 level", "Grant", "Technology", "Scholarship"],
    sourceName: "MTN Nigeria Foundation",
    sourceUrl: "https://www.mtn.ng/foundation/scholarships/",
    verifiedSource: true,
    featured: true,
    minCgpa5: 3.5,
  },
  {
    id: "chevening-leadership-fellowship",
    emoji: "🏛️",
    title: "Chevening Leadership & Global Study Fellowship",
    shortTitle: "Chevening Fellowship",
    pillar: "education",
    aiCategory: "grants_fellowships",
    categoryLabel: "Educational Fellowship",
    reward: "100% Fully Funded Masters",
    location: "United Kingdom",
    sponsor: "UK FCDO / Chevening",
    deadline: "Upcoming Cycle",
    summary:
      "Prestigious international fellowship for emerging African leaders with strong academic records, entrepreneurship potential, and clear plans to impact urban development, technology, or policy.",
    highlights: [
      "Full university tuition & monthly UK living stipend",
      "Travel costs, arrival allowance & visa fee covered",
      "Global alumni network of innovators and policymakers",
    ],
    eligibility: [
      "Citizen of Nigeria or Chevening-eligible country",
      "Undergraduate degree (on track for strong CGPA / First Class)",
      "Leadership, entrepreneurship, or community impact experience",
    ],
    tags: [
      "Fully Funded",
      "Fellowship",
      "Leadership",
      "International Education",
      "Entrepreneurship",
    ],
    sourceName: "Chevening Official Portal",
    sourceUrl: "https://www.chevening.org/scholarships/",
    verifiedSource: true,
    minCgpa5: 3.5,
  },
  {
    id: "ai-smart-cities-grant-lead",
    emoji: "🏙️",
    title: "AI Recommendation: African Smart Cities & Urban Innovation Grant",
    shortTitle: "Smart Cities Urban Grant",
    pillar: "earnings",
    aiCategory: "competitions_innovation",
    categoryLabel: "Innovation Challenge",
    reward: "Up to $5,000 Seed Grant + Mentorship",
    location: "Pan-African / Hybrid",
    sponsor: "AI Discovery Lead · Verify Official Call",
    deadline: "Rolling Calls — Verify Provider",
    summary:
      "AI-recommended grant track tailored for students combining urban and regional planning with technology, climate resilience, and entrepreneurship across fast-growing African cities.",
    highlights: [
      "Targets urban planning, GIS, housing & smart-city tech ideas",
      "Equity-free prototype grant & accelerator mentorship",
      "AI-generated match — verify current cohort window before applying",
    ],
    eligibility: [
      "African university students (200 level to graduate)",
      "Project aligned with urban planning, sustainability, or civic tech",
      "Team or individual proposal with clear campus/city impact",
    ],
    tags: [
      "Urban Planning",
      "Technology",
      "Entrepreneurship",
      "Competition",
      "Grant",
      "Africa",
    ],
    verifiedSource: false,
    minCgpa5: 3.0,
  },
  {
    id: "tony-elumelu-entrepreneurship-grant",
    emoji: "💡",
    title: "Tony Elumelu Foundation Entrepreneurship Programme",
    shortTitle: "TEF Entrepreneurship Grant",
    pillar: "earnings",
    aiCategory: "entrepreneurship_startups",
    categoryLabel: "Startup Grant",
    reward: "$5,000 Non-Refundable Seed Capital",
    location: "Nigeria & All 54 African Countries",
    sponsor: "Tony Elumelu Foundation",
    deadline: "Annual Cohort · Verify Dates",
    summary:
      "Pan-African entrepreneurship training, mentorship, and $5,000 non-refundable seed funding for student founders and early-stage ventures across Africa.",
    highlights: [
      "$5,000 equity-free, non-refundable seed capital",
      "12-week online business management training & mentorship",
      "Access to Africa-wide TEFConnect founder network",
    ],
    eligibility: [
      "African citizen (Nigeria & all African countries)",
      "Student founder with a business idea or early startup (0–5 yrs)",
      "Any academic course or level (technology & impact welcome)",
    ],
    tags: [
      "Entrepreneurship",
      "Nigeria",
      "Africa",
      "Grant",
      "Fully Funded",
      "Startup",
    ],
    sourceName: "Tony Elumelu Foundation",
    sourceUrl: "https://www.tonyelumelufoundation.org/",
    verifiedSource: true,
    featured: true,
    minCgpa5: null,
  },
  {
    id: "hult-prize-campus-innovation",
    emoji: "🏆",
    title: "Hult Prize Campus Social Enterprise Competition",
    shortTitle: "Hult Prize Innovation",
    pillar: "earnings",
    aiCategory: "competitions_innovation",
    categoryLabel: "Competition",
    reward: "Global Finals · Up to $1M Grand Prize",
    location: "Nigerian Campuses & Global",
    sponsor: "Hult Prize Foundation",
    deadline: "Campus Round Open Annually",
    summary:
      "Global student startup competition challenging university teams to build scalable impact ventures tackling urban, climate, technology, and community challenges.",
    highlights: [
      "Represent your university (e.g. FUTA, UNILAG, OAU) globally",
      "Hands-on pitch mentorship from global startup operators",
      "Accelerator funding pathway for top social enterprises",
    ],
    eligibility: [
      "Currently enrolled undergraduate or postgraduate student",
      "Teams of 2–4 students from any discipline",
      "High interest in entrepreneurship & social innovation",
    ],
    tags: [
      "Competition",
      "Entrepreneurship",
      "Technology",
      "Urban Planning",
      "Africa",
    ],
    sourceName: "Hult Prize Official",
    sourceUrl: "https://www.hultprize.org/",
    verifiedSource: true,
    minCgpa5: null,
  },
  {
    id: "ai-masters-exchange-lead",
    emoji: "✈️",
    title: "AI Recommendation: Erasmus+ & African Exchange Prep Track",
    shortTitle: "Erasmus+ Exchange Track",
    pillar: "education",
    aiCategory: "grants_fellowships",
    categoryLabel: "Exchange & Fellowship",
    reward: "Tuition Waiver + Monthly Travel Stipend",
    location: "Europe & Partner Universities",
    sponsor: "AI Discovery Lead · Verify Official Call",
    deadline: "Seasonal Window — Verify Official Portal",
    summary:
      "AI-recommended international mobility pathway for high-CGPA 300-level and final-year African students exploring funded masters and semester exchanges in technology, planning, and sustainability.",
    highlights: [
      "Covers tuition, travel grant & living allowance when awarded",
      "Ideal preparation timeline starting at 300 level",
      "AI-generated recommendation — confirm exact partner call online",
    ],
    eligibility: [
      "Strong academic standing (typically 3.8+/5.00 CGPA)",
      "300 level, final year, or recent undergraduate",
      "Interest in international education & cross-cultural research",
    ],
    tags: [
      "International Education",
      "Fully Funded",
      "300 level",
      "Scholarship",
      "Urban Planning",
    ],
    sourceName: "Erasmus Mundus Official Catalogue (EACEA)",
    sourceUrl: "https://www.eacea.ec.europa.eu/scholarships/erasmus-mundus-catalogue_en",
    verifiedSource: false,
    minCgpa5: 3.8,
  },
];

export function resolveOfficialSiteUrl(params: {
  sourceUrl?: string | null;
  title?: string;
  sponsor?: string;
}): { url: string; isDirect: boolean } | null {
  const raw = (params.sourceUrl || "").trim();
  if (raw) {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    try {
      const parsed = new URL(withProtocol);
      const isValidProtocol =
        parsed.protocol === "https:" || parsed.protocol === "http:";
      const isPlaceholderInternal =
        /jomvera\.vercel\.app/i.test(parsed.hostname) &&
        parsed.pathname.startsWith("/opportunities/");
      if (isValidProtocol && !isPlaceholderInternal) {
        return { url: parsed.toString(), isDirect: true };
      }
    } catch {
      // Fall through to provider search fallback
    }
  }

  const queryParts = [params.title, params.sponsor]
    .map((part) => (part || "").replace(/^AI Recommendation:\s*/i, "").replace(/AI Discovery Lead.*$/i, "").trim())
    .filter(Boolean);

  if (queryParts.length === 0) return null;

  return {
    url: `https://www.google.com/search?q=${encodeURIComponent(`${queryParts.join(" ")} official site`)}`,
    isDirect: false,
  };
}

const CATEGORY_FALLBACK_IMAGES: Record<PillarOneCategoryId, string> = {
  scholarships: "/images/students-reading-together.jpg",
  grants_fellowships:
    "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85",
  internships_graduate:
    "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=85",
  entrepreneurship_startups:
    "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=85",
  competitions_innovation:
    "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=1200&q=85",
  career_development:
    "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=85",
};

const EXCLUDED_PROVIDER_DOMAINS = new Set([
  "jomvera.vercel.app",
  "jomvera.com",
  "google.com",
  "vertexaisearch.cloud.google.com",
  "cloud.google.com",
  "localhost",
  "127.0.0.1",
]);

const KNOWN_PROVIDER_DOMAINS: Array<{ pattern: RegExp; domain: string }> = [
  { pattern: /(?:\bmtn\b|mtnng|mtn\.ng|mtn\s+foundation|mtn\s+nigeria)/i, domain: "mtn.ng" },
  { pattern: /(?:\bptdf\b|petroleum\s+technology\s+development)/i, domain: "ptdf.gov.ng" },
  { pattern: /(?:\bnlng\b|nigeria\s+lng)/i, domain: "nlng.com" },
  { pattern: /(?:\bnelfund\b|\bnelf\b|nigerian\s+education\s+loan)/i, domain: "nelf.gov.ng" },
  { pattern: /(?:\bnddc\b|niger\s+delta\s+development)/i, domain: "nddc.gov.ng" },
  { pattern: /(?:\btetfund\b)/i, domain: "tetfund.gov.ng" },
  { pattern: /(?:\bspdc\b|\bsnepco\b|\bshell\b)/i, domain: "shell.com.ng" },
  { pattern: /(?:totalenergies|total\s+energies)/i, domain: "totalenergies.ng" },
  { pattern: /(?:agbami|\bchevron\b)/i, domain: "chevron.com" },
  { pattern: /(?:exxonmobil|\bexxon\b|\bmobil\b)/i, domain: "exxonmobil.com" },
  { pattern: /\bseplat\b/i, domain: "seplatenergy.com" },
  { pattern: /\boando\b/i, domain: "oandoplc.com" },
  { pattern: /\bchevening\b/i, domain: "chevening.org" },
  { pattern: /(?:commonwealth|\bcscuk\b)/i, domain: "cscuk.fcdo.gov.uk" },
  { pattern: /(?:tony\s+elumelu|\btef\b)/i, domain: "tonyelumelufoundation.org" },
  { pattern: /(?:hult\s+prize|\bhultprize\b)/i, domain: "hultprize.org" },
  { pattern: /\berasmus\b/i, domain: "eacea.ec.europa.eu" },
  { pattern: /(?:educanada|canada\s+scholarship|fully\s+funded\s+scholarship\s+opportunity\s+in\s+canada)/i, domain: "educanada.ca" },
  { pattern: /(?:mastercard\s+foundation|mastercardfdn)/i, domain: "mastercardfdn.org" },
  { pattern: /\bfulbright\b/i, domain: "foreign.fulbrightonline.org" },
  { pattern: /\bdaad\b/i, domain: "daad.de" },
  { pattern: /\bmext\b/i, domain: "studyinjapan.go.jp" },
  { pattern: /gates\s+cambridge/i, domain: "gatescambridge.org" },
  { pattern: /mandela\s+rhodes/i, domain: "mandelarhodes.org" },
  { pattern: /(?:rhodes\s+scholarship|rhodes\s+trust|rhodes\s+house)/i, domain: "rhodeshouse.ox.ac.uk" },
  { pattern: /\bschwarzman\b/i, domain: "schwarzmanscholars.org" },
  { pattern: /jim\s+ovia/i, domain: "jimoviafoundation.org" },
  { pattern: /(?:federal\s+scholarship|bilateral\s+education|\bfsb\b)/i, domain: "education.gov.ng" },
  { pattern: /\bnnpc\b/i, domain: "nnpcgroup.com" },
  { pattern: /\bdangote\b/i, domain: "dangote.com" },
  { pattern: /access\s+bank/i, domain: "accessbankplc.com" },
  { pattern: /(?:\bgtbank\b|\bgtco\b|guaranty\s+trust)/i, domain: "gtbank.com" },
  { pattern: /(?:first\s+bank|\bfirstbank\b)/i, domain: "firstbanknigeria.com" },
  { pattern: /zenith\s+bank/i, domain: "zenithbank.com" },
  { pattern: /(?:uba\s+foundation|\buba\b)/i, domain: "ubagroup.com" },
  { pattern: /fidelity\s+bank/i, domain: "fidelitybank.ng" },
  { pattern: /\bairtel\b/i, domain: "airtel.com.ng" },
  { pattern: /(?:\bglobacom\b|\bglo\b)/i, domain: "gloworld.com" },
  { pattern: /ihs\s+towers/i, domain: "ihstowers.com" },
  { pattern: /\balx\b/i, domain: "alxafrica.com" },
  { pattern: /\btech4dev\b/i, domain: "tech4dev.com" },
  { pattern: /\bunesco\b/i, domain: "unesco.org" },
  { pattern: /african\s+union/i, domain: "au.int" },
  { pattern: /\boxford\b/i, domain: "ox.ac.uk" },
  { pattern: /\bcambridge\b/i, domain: "cam.ac.uk" },
  { pattern: /\bharvard\b/i, domain: "harvard.edu" },
  { pattern: /\bstanford\b/i, domain: "stanford.edu" },
  { pattern: /\bmit\b/i, domain: "mit.edu" },
  { pattern: /\bashinaga\b/i, domain: "ashinaga.org" },
  { pattern: /\byali\b/i, domain: "yali.state.gov" },
  { pattern: /\bmicrosoft\b/i, domain: "microsoft.com" },
  { pattern: /\bgoogle\b/i, domain: "google.com" },
];

function extractCleanHostname(raw: string | null | undefined): string | null {
  const input = (raw || "").trim();
  if (!input) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(input)
      ? input
      : `https://${input}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    if (!host || !host.includes(".") || /\s/.test(host)) return null;
    if (EXCLUDED_PROVIDER_DOMAINS.has(host)) return null;
    if (host.endsWith("google.com") && host !== "withgoogle.com") return null;
    return host;
  } catch {
    return null;
  }
}

export function matchKnownProviderDomain(
  ...texts: Array<string | null | undefined>
): string | null {
  const combined = texts
    .map((t) => (t || "").trim())
    .filter(Boolean)
    .join(" ");
  if (!combined) return null;
  for (const entry of KNOWN_PROVIDER_DOMAINS) {
    if (entry.pattern.test(combined)) {
      return entry.domain;
    }
  }
  return null;
}

export function resolveProviderDomain(params: {
  sourceUrl?: string | null;
  sponsor?: string | null;
  title?: string | null;
  question?: string | null;
  sources?: Array<{ title?: string; url?: string }>;
}): string | null {
  // 1. Explicit official provider source URL (unless placeholder/excluded)
  const fromSourceUrl = extractCleanHostname(params.sourceUrl);
  if (fromSourceUrl) return fromSourceUrl;

  // 2. Known Nigerian & international provider names (e.g. mtnng -> mtn.ng)
  const fromKnown = matchKnownProviderDomain(
    params.question,
    params.sponsor,
    params.title
  );
  if (fromKnown) return fromKnown;

  // 3. Grounded Gemini web sources (check title first because Gemini redirect URIs hide the real domain)
  if (Array.isArray(params.sources)) {
    for (const src of params.sources) {
      const fromTitle = extractCleanHostname(src.title);
      if (fromTitle && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(fromTitle)) {
        return fromTitle;
      }
      const fromUrl = extractCleanHostname(src.url);
      if (fromUrl) return fromUrl;
    }
  }

  return null;
}

export interface OpportunityVisual {
  logoUrl: string | null;
  fallbackLogoUrl: string | null;
  coverUrl: string;
  providerDomain: string | null;
  providerInitials: string;
  hasCustomPhoto: boolean;
}

function buildProviderInitials(text: string): string {
  const clean = text
    .replace(/^AI Recommendation:\s*/i, "")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim();
  if (!clean) return "JV";
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 3).toUpperCase();
  }
  return words
    .slice(0, 3)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function resolveOpportunityImage(params: {
  mediaImage?: string | null;
  aiCategory?: PillarOneCategoryId;
  title?: string;
}): string {
  const raw = (params.mediaImage || "").trim();
  if (raw && (/^https?:\/\//i.test(raw) || raw.startsWith("/"))) {
    return raw;
  }
  const titleLower = (params.title || "").toLowerCase();
  if (/canada|uk|chevening|commonwealth|erasmus|exchange|abroad/.test(titleLower)) {
    return "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=85";
  }
  if (/mtn|nigeria|undergraduate|planning|urban/.test(titleLower)) {
    return "/images/students-reading-together.jpg";
  }
  if (/internship|software|tech|engineer|remote/.test(titleLower)) {
    return CATEGORY_FALLBACK_IMAGES.internships_graduate;
  }
  if (/startup|entrepreneur|business|elumelu|seed/.test(titleLower)) {
    return CATEGORY_FALLBACK_IMAGES.entrepreneurship_startups;
  }
  if (/hult|competition|pitch|hackathon|prize|innovation/.test(titleLower)) {
    return CATEGORY_FALLBACK_IMAGES.competitions_innovation;
  }
  return (
    (params.aiCategory && CATEGORY_FALLBACK_IMAGES[params.aiCategory]) ||
    "/images/students-reading-together.jpg"
  );
}

export function resolveOpportunityVisual(params: {
  mediaImage?: string | null;
  aiCategory?: PillarOneCategoryId;
  title?: string;
  sponsor?: string | null;
  sourceUrl?: string | null;
  question?: string | null;
  sources?: Array<{ title?: string; url?: string }>;
}): OpportunityVisual {
  const rawMedia = (params.mediaImage || "").trim();
  const hasCustomPhoto = Boolean(
    rawMedia && (/^https?:\/\//i.test(rawMedia) || rawMedia.startsWith("/"))
  );
  const providerDomain = resolveProviderDomain({
    sourceUrl: params.sourceUrl,
    sponsor: params.sponsor,
    title: params.title,
    question: params.question,
    sources: params.sources,
  });

  const logoUrl = providerDomain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(providerDomain)}&sz=256`
    : null;
  const fallbackLogoUrl = providerDomain
    ? `https://icons.duckduckgo.com/ip3/${encodeURIComponent(providerDomain)}.ico`
    : null;

  return {
    logoUrl,
    fallbackLogoUrl,
    coverUrl: resolveOpportunityImage({
      mediaImage: params.mediaImage,
      aiCategory: params.aiCategory,
      title: params.title,
    }),
    providerDomain,
    providerInitials: buildProviderInitials(
      params.sponsor || providerDomain?.split(".")[0] || params.title || "JV"
    ),
    hasCustomPhoto,
  };
}

export function inferAiCategory(opp: OpportunityItem): PillarOneCategoryId {
  const haystack =
    `${opp.categoryLabel} ${opp.title} ${opp.summary} ${opp.tags.join(" ")}`.toLowerCase();

  if (
    /competition|pitch|hackathon|prize|challenge|innovation programme/.test(
      haystack
    )
  ) {
    return "competitions_innovation";
  }
  if (/startup|small business|business grant|entrepreneur|micro-grant|seed/.test(haystack)) {
    return "entrepreneurship_startups";
  }
  if (/internship|remote|graduate|retainer|freelance|contract|job/.test(haystack)) {
    return "internships_graduate";
  }
  if (/fellowship|exchange|research grant|certification|study/.test(haystack)) {
    return "grants_fellowships";
  }
  if (/network|mixer|mentor|career|founder/.test(haystack)) {
    return "career_development";
  }
  return "scholarships";
}

export function normalizeBaseOpportunity(
  opp: OpportunityItem & {
    deadlineAt?: string | null;
    posterId?: string | null;
    aiCategory?: PillarOneCategoryId;
    minCgpa5?: number | null;
    lastVerifiedAt?: string | null;
    linkStatus?: "live" | "check" | "broken" | "unchecked";
  }
): ExtendedOpportunityItem {
  return {
    ...opp,
    aiCategory: opp.aiCategory || inferAiCategory(opp),
    minCgpa5:
      opp.minCgpa5 !== undefined ? opp.minCgpa5 : extractMinCgpa5(opp),
  };
}

export function getMergedPillarOneCatalog(
  liveOpps: Array<
    OpportunityItem & { deadlineAt?: string | null; posterId?: string | null }
  > = []
): ExtendedOpportunityItem[] {
  const seen = new Set<string>();
  const combined: ExtendedOpportunityItem[] = [];

  for (const item of [
    ...liveOpps,
    ...PILLAR_ONE_EXTRA_OPPORTUNITIES,
    ...OPPORTUNITIES,
  ]) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    combined.push(normalizeBaseOpportunity(item));
  }

  return combined;
}

function tokenize(text: string): string[] {
  const stop = new Set([
    "and",
    "the",
    "for",
    "with",
    "from",
    "into",
    "that",
    "this",
    "your",
    "all",
    "are",
    "open",
    "students",
    "student",
    "program",
    "programme",
    "opportunities",
    "opportunity",
  ]);
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stop.has(w));
}

function extractMinCgpa5(opp: OpportunityItem): number | null {
  const text = `${opp.summary} ${opp.eligibility.join(" ")}`.toLowerCase();
  const match = text.match(/(\d\.\d{1,2})\s*(?:\/\s*5(?:\.0{1,2})?)?\s*(?:cgpa|gpa)/);
  if (match) {
    const val = Number.parseFloat(match[1]);
    if (Number.isFinite(val) && val > 0 && val <= 5) return val;
  }
  if (/first[\s-]class/.test(text)) return 4.5;
  if (/second[\s-]class upper|2:1/.test(text)) return 3.5;
  return null;
}

function normalizeCgpaTo5(rawCgpa: string, scale: "5.00" | "4.00"): number | null {
  const parsed = Number.parseFloat(rawCgpa.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const max = scale === "4.00" ? 4 : 5;
  const clamped = Math.min(parsed, max);
  return scale === "4.00" ? Number(((clamped / 4) * 5).toFixed(2)) : clamped;
}

/**
 * Evaluates a student's Pillar 1 profile against opportunities across all 6
 * required AI matching dimensions:
 * 1. Academic eligibility
 * 2. Nationality and residency requirements
 * 3. Course and degree requirements
 * 4. Minimum CGPA requirements
 * 5. Application deadlines
 * 6. Funding coverage and benefits
 */
export function evaluateOpportunityMatches(
  profile: StudentAiProfile,
  catalog: ExtendedOpportunityItem[]
): AiOpportunityMatch[] {
  const country = profile.country.trim() || "Nigeria";
  const institution = profile.institution.trim();
  const level = profile.academicLevel.trim() || "300 level";
  const course = profile.course.trim();
  const interests = profile.interests.trim();
  const fundingPref = profile.preferredFunding.trim().toLowerCase();
  const cgpa5 = normalizeCgpaTo5(profile.cgpa, profile.cgpaScale);

  const levelLower = level.toLowerCase();
  const isPostgrad = /postgraduate|masters|phd/.test(levelLower);
  const isGraduate = /graduate|final/.test(levelLower);
  const isMidUndergrad = /200|300|400|500/.test(levelLower);

  const courseTokens = tokenize(course);
  const interestTokens = tokenize(interests);
  const countryLower = country.toLowerCase();
  const africanCountries = [
    "nigeria",
    "ghana",
    "kenya",
    "south africa",
    "uganda",
    "rwanda",
    "egypt",
    "ethiopia",
    "tanzania",
    "senegal",
    "cameroon",
    "africa",
  ];
  const isAfrican = africanCountries.some((c) => countryLower.includes(c));

  const results = catalog.map<AiOpportunityMatch>((opp) => {
    const fullText = [
      opp.title,
      opp.categoryLabel,
      opp.summary,
      opp.reward,
      opp.location,
      opp.sponsor,
      ...opp.highlights,
      ...opp.eligibility,
      ...opp.tags,
    ]
      .join(" ")
      .toLowerCase();

    // 1. Academic Eligibility (max 18)
    let academicScore = 13;
    let academicStatus: "match" | "partial" | "check" = "partial";
    let academicDetail = `Generally open for ${level} applicants; review full academic standing details.`;

    if (
      (isMidUndergrad && /undergraduate|200|300|400|enrolled|all.*students|any.*level|public universit/.test(fullText)) ||
      (isPostgrad && /postgraduate|masters|graduate/.test(fullText)) ||
      (isGraduate && /recent grad|graduate|final|undergraduate|masters|young/.test(fullText)) ||
      /any academic|open to all/.test(fullText)
    ) {
      academicScore = 18;
      academicStatus = "match";
      academicDetail = institution
        ? `Matches ${level} students at ${institution}.`
        : `Matches your current ${level} academic stage.`;
    } else if (/300 level/.test(fullText) && /300/.test(levelLower)) {
      academicScore = 18;
      academicStatus = "match";
      academicDetail = `Explicitly targets 300 level university students.`;
    } else if (isMidUndergrad && /postgraduate|masters/.test(fullText) && !/undergraduate/.test(fullText)) {
      academicScore = 12;
      academicStatus = "partial";
      academicDetail = `Postgraduate cycle — great target to prepare for from ${level}.`;
    }

    // 2. Nationality & Residency (max 18)
    let natScore = 12;
    let natStatus: "match" | "partial" | "check" = "check";
    let natDetail = `Verify whether ${country} residency is eligible on the official portal.`;

    if (fullText.includes(countryLower)) {
      natScore = 18;
      natStatus = "match";
      natDetail = `Explicitly open to applicants from ${country}.`;
    } else if (
      isAfrican &&
      /africa|pan-african|commonwealth|developing|international|global|all countries|remote/.test(
        fullText
      )
    ) {
      natScore = 16;
      natStatus = "match";
      natDetail = `Eligible for African students including ${country}.`;
    } else if (/online|remote|global|international/.test(fullText)) {
      natScore = 14;
      natStatus = "partial";
      natDetail = `Remote/global listing — confirm ${country} eligibility during application.`;
    }

    // 3. Course, Degree & Interests Fit (max 22)
    const matchedCourseTokens = courseTokens.filter((t) => fullText.includes(t));
    const matchedInterestTokens = interestTokens.filter((t) =>
      fullText.includes(t)
    );
    const broadOpenField =
      /any discipline|any course|any academic|all fields|all jomvera|solving a real african|high-potential|entrepreneur|leadership/.test(
        fullText
      );

    let courseScore = 11;
    let courseStatus: "match" | "partial" | "check" = "partial";
    let courseDetail = course
      ? `Broad opportunity — align your ${course} experience in your application statement.`
      : "Add your course & interests for sharper subject-area matching.";

    const combinedHits = Array.from(
      new Set([...matchedCourseTokens, ...matchedInterestTokens])
    );

    if (matchedCourseTokens.length >= 1 && matchedInterestTokens.length >= 1) {
      courseScore = 22;
      courseStatus = "match";
      courseDetail = `Strong overlap with ${course || "your course"} and interests (${combinedHits.slice(0, 3).join(", ")}).`;
    } else if (matchedInterestTokens.length >= 2) {
      courseScore = 20;
      courseStatus = "match";
      courseDetail = `Closely matches your interests in ${matchedInterestTokens.slice(0, 3).join(", ")}.`;
    } else if (matchedCourseTokens.length >= 1 || matchedInterestTokens.length === 1) {
      courseScore = 17;
      courseStatus = "match";
      courseDetail = `Matches key area: ${combinedHits.slice(0, 2).join(", ")}.`;
    } else if (broadOpenField) {
      courseScore = 15;
      courseStatus = "partial";
      courseDetail = `Open to multiple disciplines including ${course || "your field"}.`;
    }

    // 4. Minimum CGPA Requirement (max 16)
    const minCgpa5 = opp.minCgpa5 ?? extractMinCgpa5(opp);
    let cgpaScore = 13;
    let cgpaStatus: "match" | "partial" | "check" = "partial";
    let cgpaDetail = "No strict minimum CGPA listed — verify full criteria.";

    if (cgpa5 === null) {
      cgpaScore = 10;
      cgpaStatus = "check";
      cgpaDetail = minCgpa5
        ? `Requires approx. ${minCgpa5.toFixed(1)}/5.00 CGPA. Add your CGPA for exact check.`
        : "No minimum CGPA specified. Add your CGPA to improve ranking.";
    } else if (minCgpa5 === null) {
      cgpaScore = cgpa5 >= 4.0 ? 15 : 13;
      cgpaStatus = "match";
      cgpaDetail = `No hard CGPA cutoff; your ${profile.cgpa}/${profile.cgpaScale} profile is competitive.`;
    } else if (cgpa5 >= minCgpa5 + 0.4) {
      cgpaScore = 16;
      cgpaStatus = "match";
      cgpaDetail = `Exceeds minimum ${minCgpa5.toFixed(1)}/5.00 requirement with ${profile.cgpa}/${profile.cgpaScale}.`;
    } else if (cgpa5 >= minCgpa5) {
      cgpaScore = 14;
      cgpaStatus = "match";
      cgpaDetail = `Meets minimum ${minCgpa5.toFixed(1)}/5.00 requirement with ${profile.cgpa}/${profile.cgpaScale}.`;
    } else {
      cgpaScore = 6;
      cgpaStatus = "check";
      cgpaDetail = `Listed cutoff is ~${minCgpa5.toFixed(1)}/5.00; your ${profile.cgpa}/${profile.cgpaScale} is below threshold.`;
    }

    // 5. Application Deadline Status (max 10)
    let deadlineScore = 8;
    let deadlineStatus: "match" | "partial" | "check" = "match";
    let deadlineDetail = `Active listing (${opp.deadline}).`;

    if (opp.deadlineAt) {
      const daysLeft = Math.ceil(
        (new Date(opp.deadlineAt).getTime() - Date.now()) /
          (1000 * 60 * 60 * 24)
      );
      if (daysLeft <= 0) {
        deadlineScore = 1;
        deadlineStatus = "check";
        deadlineDetail = "Deadline may have passed — confirm before applying.";
      } else if (daysLeft <= 7) {
        deadlineScore = 9;
        deadlineStatus = "match";
        deadlineDetail = `Closing soon (${daysLeft}d left) — prioritize application.`;
      } else {
        deadlineScore = 10;
        deadlineStatus = "match";
        deadlineDetail = `Open with ${daysLeft} days left to prepare documents.`;
      }
    } else if (/rolling|open cohort|this saturday|days/.test(opp.deadline.toLowerCase())) {
      deadlineScore = 10;
      deadlineStatus = "match";
      deadlineDetail = `Open now — ${opp.deadline}.`;
    } else if (/verify|annual|upcoming/.test(opp.deadline.toLowerCase())) {
      deadlineScore = 7;
      deadlineStatus = "partial";
      deadlineDetail = `${opp.deadline} — track dates on the provider site.`;
    }

    // 6. Funding Coverage & Benefits (max 16)
    let fundingScore = 10;
    let fundingStatus: "match" | "partial" | "check" = "partial";
    let fundingDetail = `Reward/coverage: ${opp.reward}.`;

    const isFullFunded = /100%|fully funded|full tuition|stipend|all expenses|non-refundable|equity-free|free/.test(
      fullText
    );
    const isGrantOrScholarship = /scholarship|grant|fellowship|tuition|bursary/.test(
      fullText
    );
    const isPaidWork = /\/ month|\/month|₦|\$|retainer|internship|contract/.test(
      fullText
    );

    if (/fully funded|scholarships and grants/.test(fundingPref)) {
      if (isFullFunded && isGrantOrScholarship) {
        fundingScore = 16;
        fundingStatus = "match";
        fundingDetail = `Strong match for fully funded preference: ${opp.reward}.`;
      } else if (isFullFunded || isGrantOrScholarship) {
        fundingScore = 14;
        fundingStatus = "match";
        fundingDetail = `Matches your funding preference: ${opp.reward}.`;
      } else if (isPaidWork) {
        fundingScore = 10;
        fundingStatus = "partial";
        fundingDetail = `Paid opportunity (${opp.reward}) — supplemental to scholarship goals.`;
      }
    } else if (/scholarship/.test(fundingPref) && /scholarship/.test(fullText)) {
      fundingScore = 16;
      fundingStatus = "match";
      fundingDetail = `Directly matches scholarship preference: ${opp.reward}.`;
    } else if (/grant|fellowship/.test(fundingPref) && /grant|fellowship/.test(fullText)) {
      fundingScore = 16;
      fundingStatus = "match";
      fundingDetail = `Matches grant/fellowship preference: ${opp.reward}.`;
    } else if (/internship|graduate/.test(fundingPref) && isPaidWork) {
      fundingScore = 16;
      fundingStatus = "match";
      fundingDetail = `Matches paid career/internship preference: ${opp.reward}.`;
    } else if (/startup|entrepreneur/.test(fundingPref) && /startup|entrepreneur|business grant|seed|prize/.test(fullText)) {
      fundingScore = 16;
      fundingStatus = "match";
      fundingDetail = `Matches entrepreneurship funding preference: ${opp.reward}.`;
    } else if (/all/.test(fundingPref)) {
      fundingScore = isFullFunded || isPaidWork ? 15 : 13;
      fundingStatus = "match";
      fundingDetail = `Covers: ${opp.reward}.`;
    }

    const criteria: AiCriterionEvaluation[] = [
      {
        id: "academic",
        label: "Academic eligibility",
        status: academicStatus,
        detail: academicDetail,
        score: academicScore,
        maxScore: 18,
      },
      {
        id: "nationality",
        label: "Nationality & residency",
        status: natStatus,
        detail: natDetail,
        score: natScore,
        maxScore: 18,
      },
      {
        id: "course",
        label: "Course & interest fit",
        status: courseStatus,
        detail: courseDetail,
        score: courseScore,
        maxScore: 22,
      },
      {
        id: "cgpa",
        label: "Minimum CGPA check",
        status: cgpaStatus,
        detail: cgpaDetail,
        score: cgpaScore,
        maxScore: 16,
      },
      {
        id: "deadline",
        label: "Application deadline",
        status: deadlineStatus,
        detail: deadlineDetail,
        score: deadlineScore,
        maxScore: 10,
      },
      {
        id: "funding",
        label: "Funding coverage & benefits",
        status: fundingStatus,
        detail: fundingDetail,
        score: fundingScore,
        maxScore: 16,
      },
    ];

    const totalScore = criteria.reduce((sum, c) => sum + c.score, 0);
    const matchScore = Math.max(42, Math.min(98, Math.round(totalScore)));
    const sourceType: OpportunitySourceType = opp.verifiedSource
      ? "verified"
      : "ai_recommendation";

    const strongLabels = criteria
      .filter((c) => c.status === "match")
      .map((c) => c.label.toLowerCase());

    const eligibilityExplanation =
      strongLabels.length >= 4
        ? `Strong ${matchScore}% fit for a ${level} ${course || "student"} in ${country}${cgpa5 ? ` (${profile.cgpa}/${profile.cgpaScale} CGPA)` : ""}: aligns closely on ${strongLabels.slice(0, 3).join(", ")}.`
        : strongLabels.length >= 2
          ? `Good ${matchScore}% match based on ${strongLabels.slice(0, 2).join(" and ")}. Check the remaining criteria before applying.`
          : `Potential ${matchScore}% match — verify full course, residency, and deadline details on the provider site.`;

    return {
      opportunity: opp,
      matchScore,
      sourceType,
      eligibilityExplanation,
      criteria,
    };
  });

  return results.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (a.sourceType !== b.sourceType) {
      return a.sourceType === "verified" ? -1 : 1;
    }
    return 0;
  });
}
