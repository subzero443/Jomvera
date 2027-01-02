export type PillarId = "entertainment" | "education" | "careers" | "earnings";

export interface Pillar {
  id: PillarId;
  title: string;
  tagline: string;
  description: string;
  highlights: string[];
  accentBg: string;
  accentText: string;
  borderColor: string;
  badgeColor: string;
}

import { BUSINESS_SUBSCRIPTION_ENABLED } from "./subscriptions";

export interface OpportunityItem {
  id: string;
  emoji: string;
  title: string;
  shortTitle: string;
  pillar: Exclude<PillarId, "entertainment">;
  categoryLabel: string;
  reward: string;
  location: string;
  sponsor: string;
  deadline: string;
  summary: string;
  highlights: string[];
  eligibility: string[];
  tags: string[];
  sourceName?: string;
  sourceUrl?: string;
  verifiedSource?: boolean;
  featured?: boolean;
  mediaImage?: string;
}

export interface FeedPost {
  id: string;
  author: string;
  handle: string;
  campus: string;
  avatar: string;
  type: "entertainment" | "opportunity";
  pillarLabel: string;
  timeAgo: string;
  content: string;
  mediaImage?: string;
  linkedOpportunityId?: string;
  likes: number;
  comments: number;
  shares: number;
}

export const PILLARS: Pillar[] = [
  {
    id: "entertainment",
    title: "Entertainment",
    tagline: "What brings you in",
    description: "Memes, trends, campus gist and conversations.",
    highlights: [
      "Campus Gist & Banter",
      "Viral Memes & Skits",
      "Trending Videos & Polls",
      "Student Communities",
    ],
    accentBg: "bg-amber-50",
    accentText: "text-amber-700",
    borderColor: "border-amber-200",
    badgeColor: "bg-[#FCBC0C] text-neutral-950",
  },
  {
    id: "education",
    title: "Education",
    tagline: "Level up your knowledge",
    description: "Scholarships, certifications and learning programmes.",
    highlights: [
      "Fully Funded Scholarships",
      "International Exchanges",
      "Sponsored Certifications",
      "Bootcamps & Fellowships",
    ],
    accentBg: "bg-emerald-50",
    accentText: "text-emerald-700",
    borderColor: "border-emerald-200",
    badgeColor: "bg-emerald-600 text-white",
  },
  {
    id: "careers",
    title: "Careers",
    tagline: "Launch your trajectory",
    description: "Jobs, internships, freelance work and recruitment.",
    highlights: [
      "Remote Paid Internships",
      "Graduate & Entry Roles",
      "Founder Networking",
      "Direct Recruiter Access",
    ],
    accentBg: "bg-sky-50",
    accentText: "text-sky-700",
    borderColor: "border-sky-200",
    badgeColor: "bg-sky-600 text-white",
  },
  {
    id: "earnings",
    title: "Earnings",
    tagline: "Turn talent into income",
    description: "Creator rewards, paid projects and business opportunities.",
    highlights: [
      "Paid Design & Tech Contracts",
      "Startup Pitch Prizes",
      "Small Business Grants",
      "Creator Monetization",
    ],
    accentBg: "bg-violet-50",
    accentText: "text-violet-700",
    borderColor: "border-violet-200",
    badgeColor: "bg-violet-600 text-white",
  },
];

export const OPPORTUNITIES: OpportunityItem[] = [
  {
    id: "canada-scholarship",
    emoji: "🎓",
    title: "Fully Funded Scholarship Opportunity in Canada",
    shortTitle: "Canada Full Scholarship",
    pillar: "education",
    categoryLabel: "Scholarship",
    reward: "100% Tuition + Living Stipend",
    location: "Toronto & Vancouver, Canada",
    sponsor: "Global Scholars Africa & Partner Universities",
    deadline: "Closes in 18 days",
    summary:
      "Full undergraduate and postgraduate tuition coverage, round-trip airfare, health insurance, and monthly living allowance for high-potential African students.",
    highlights: [
      "Covers 100% of tuition and academic fees",
      "Monthly accommodation & living stipend included",
      "Visa guidance and pre-departure mentorship",
    ],
    eligibility: [
      "Open to African students & recent graduates",
      "Strong academic record or community leadership",
      "No application fee required",
    ],
    tags: ["Fully Funded", "Canada", "Undergraduate & Masters"],
    sourceName: "Global Scholars Africa Official Portal",
    sourceUrl: "https://www.educanada.ca/scholarships-bourses/index.aspx?lang=eng",
    verifiedSource: true,
    featured: true,
    mediaImage:
      "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=90",
  },
  {
    id: "remote-swe-internship",
    emoji: "💼",
    title: "Remote Software Engineering Internship",
    shortTitle: "Remote SWE Internship",
    pillar: "careers",
    categoryLabel: "Internship",
    reward: "$500 / month",
    location: "100% Remote (Africa-wide)",
    sponsor: "PayGrid & Diaspora Tech Collective",
    deadline: "Rolling Applications",
    summary:
      "Work alongside senior engineers building real fintech and SaaS products using TypeScript, React, and Node.js while still in university or freshly graduated.",
    highlights: [
      "$500 monthly stipend paid directly in USD/local currency",
      "Flexible 20–25 hrs/week schedule around lectures",
      "Direct pathway to full-time junior engineering offer",
    ],
    eligibility: [
      "Portfolio or GitHub projects in JS/TS or Python",
      "Reliable internet connection & team communication",
      "Open to students across Africa",
    ],
    tags: ["Remote", "$500/mo", "Engineering"],
    sourceName: "PayGrid Careers Portal",
    sourceUrl: "https://jomvera.vercel.app/opportunities/remote-swe-internship",
    verifiedSource: true,
    featured: true,
    mediaImage:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=90",
  },
  {
    id: "graphic-design-contract",
    emoji: "🎨",
    title: "Graphic Design Monthly Retainer Contract",
    shortTitle: "Graphic Design Contract",
    pillar: "earnings",
    categoryLabel: "Paid Contract",
    reward: "₦500,000 / month",
    location: "Lagos / Remote",
    sponsor: "VerveStudio Creative Network",
    deadline: "Closes in 9 days",
    summary:
      "Monthly brand & social creative retainer for a fast-growing consumer brand. Deliver campaign visuals, social carousels, and pitch decks on your own schedule.",
    highlights: [
      "₦500,000 monthly contract with 6-month renewal",
      "Milestone-protected payout via Jomvera Escrow",
      "Creative credit & portfolio showcase to global clients",
    ],
    eligibility: [
      "Figma, Photoshop, or Illustrator portfolio",
      "3+ sample brand or social media campaigns",
      "Available for weekly creative syncs",
    ],
    tags: ["₦500,000/mo", "Design", "Freelance Contract"],
    sourceName: "VerveStudio Talent Portal",
    sourceUrl: "https://jomvera.vercel.app/opportunities/graphic-design-contract",
    verifiedSource: true,
    featured: true,
    mediaImage:
      "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: "startup-competition",
    emoji: "🚀",
    title: "Pan-African Student Startup Competition",
    shortTitle: "Startup Competition",
    pillar: "earnings",
    categoryLabel: "Pitch & Prizes",
    reward: "₦2,000,000 in Prizes",
    location: "Lagos, Nairobi & Virtual Finals",
    sponsor: "Jomvera Ventures & Campus Founders Hub",
    deadline: "Closes in 24 days",
    summary:
      "Pitch your campus or early-stage startup to active angel investors and ecosystem operators for a share of ₦2 million in equity-free prize money.",
    highlights: [
      "₦2M total equity-free prize pool for top 3 teams",
      "Cloud credits, legal setup, and 1-on-1 founder coaching",
      "Live demo day streamed across 40+ campuses",
    ],
    eligibility: [
      "Teams of 1–4 students or recent grads (under 28)",
      "MVP, prototype, or validated customer traction",
      "Solving a real African or campus problem",
    ],
    tags: ["₦2M Prizes", "Startups", "Equity-Free"],
    sourceName: "Jomvera Ventures Demo Day",
    sourceUrl: "https://jomvera.vercel.app/opportunities/startup-competition",
    verifiedSource: true,
    featured: true,
    mediaImage:
      "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: "international-exchange",
    emoji: "🌍",
    title: "International Student Exchange Programme",
    shortTitle: "Exchange Programme",
    pillar: "education",
    categoryLabel: "Exchange",
    reward: "Sponsored Semester Abroad",
    location: "UK, Germany & South Africa",
    sponsor: "AfriLink Academic Mobility Initiative",
    deadline: "Closes in 30 days",
    summary:
      "Spend an unforgettable semester at a partner international university, earn transferable credits, and build a cross-border network of young leaders.",
    highlights: [
      "Flights, housing, and cultural immersion covered",
      "Academic credit transfer with home universities",
      "Access to global alumni fellowship",
    ],
    eligibility: [
      "200-level to 400-level enrolled university students",
      "Good academic standing & personal statement",
      "Leadership or campus club involvement",
    ],
    tags: ["Global Exchange", "Sponsored", "Leadership"],
    sourceName: "AfriLink Mobility Official",
    sourceUrl: "https://jomvera.vercel.app/opportunities/international-exchange",
    verifiedSource: true,
    mediaImage:
      "https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: "free-certification",
    emoji: "📚",
    title: "Free Company-Sponsored Professional Certification",
    shortTitle: "Free Pro Certification",
    pillar: "education",
    categoryLabel: "Certification",
    reward: "100% Free ($350 Value)",
    location: "Online Self-Paced",
    sponsor: "CloudScale Africa & DataCamp Partners",
    deadline: "Open Cohort",
    summary:
      "Earn industry-recognized certifications in Cloud Architecture, Data Analytics, Product Management, or Cybersecurity—fully paid for by hiring partners.",
    highlights: [
      "Official exam voucher included at zero cost",
      "Weekly live study jams with campus ambassadors",
      "Verified Jomvera badge visible to recruiters",
    ],
    eligibility: [
      "Open to all Jomvera members",
      "Commitment to complete within 8 weeks",
      "No prior degree in tech required",
    ],
    tags: ["Free Cert", "Tech & Business", "Job-Ready"],
    sourceName: "CloudScale Africa Academy",
    sourceUrl: "https://jomvera.vercel.app/opportunities/free-certification",
    verifiedSource: true,
    mediaImage:
      "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: "small-business-grant",
    emoji: "💰",
    title: "Micro-Grant for Student Small Businesses",
    shortTitle: "Small Business Grant",
    pillar: "earnings",
    categoryLabel: "Business Grant",
    reward: "₦300,000 – ₦750,000 Grant",
    location: "Nigeria, Ghana & Kenya",
    sponsor: "Kolawole Youth Enterprise Fund",
    deadline: "Closes in 14 days",
    summary:
      "Whether you run a campus fashion brand, food delivery hustle, photography studio, or digital agency—get non-repayable capital to buy equipment and scale.",
    highlights: [
      "Zero equity, zero interest, non-repayable grant",
      "2-minute mobile application with business reel",
      "Free bookkeeping & growth mentorship",
    ],
    eligibility: [
      "Student or youth entrepreneur (18–29)",
      "Active side hustle or registered micro-business",
      "Clear plan for how the grant grows revenue",
    ],
    tags: ["Grant", "Small Business", "Non-Repayable"],
    sourceName: "Kolawole Enterprise Portal",
    sourceUrl: "https://jomvera.vercel.app/opportunities/small-business-grant",
    verifiedSource: true,
    mediaImage:
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=85",
  },
  {
    id: "founder-networking",
    emoji: "🤝",
    title: "Founders & Industry Professionals Mixer",
    shortTitle: "Founder Networking",
    pillar: "careers",
    categoryLabel: "Fellowship & Networking",
    reward: "VIP Access & Mentorship",
    location: "Lagos, Accra, Nairobi & Online",
    sponsor: "Jomvera Circle",
    deadline: "Next Session: This Saturday",
    summary:
      "Skip cold DMs. Join curated small-group roundtables and live AMAs with startup founders, hiring managers, creative directors, and scholarship alumni.",
    highlights: [
      "Direct 15-minute portfolio & CV reviews",
      "In-person campus mixers + virtual breakout rooms",
      "Exclusive invite-only WhatsApp & Jomvera rooms",
    ],
    eligibility: [
      "Verified Jomvera profile",
      "Prepare a 30-second intro or portfolio link",
      "Limited to 120 attendees per city",
    ],
    tags: ["Mentorship", "Founders", "Fellowship"],
    sourceName: "Jomvera Circle Fellowship",
    sourceUrl: "https://jomvera.vercel.app/opportunities/founder-networking",
    verifiedSource: true,
    mediaImage:
      "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=900&q=85",
  },
];

export interface AccountTier {
  id: string;
  name: string;
  benefits: string;
  features: string[];
  badge?: string;
  ctaLabel: string;
  highlighted?: boolean;
}

export const ACCOUNT_TIERS: AccountTier[] = [
  {
    id: "standard",
    name: "Standard",
    benefits: "Post, follow, repost, basic analytics",
    features: [
      "Post memes, campus gist & updates",
      "Follow friends, creators & opportunity hubs",
      "Repost trending content & threads",
      "Basic post reach & profile analytics",
    ],
    ctaLabel: "Choose Standard",
  },
  {
    id: "creator-pro",
    name: "Jomvera Profile Premium",
    benefits: "Advanced analytics, scheduling, profile customisation",
    features: [
      "Advanced audience & engagement analytics",
      "Post & thread scheduling tools",
      "Custom profile themes & featured links",
      "Priority visibility in campus feeds",
    ],
    badge: "Popular",
    ctaLabel: "Choose Profile Premium",
    highlighted: true,
  },
  ...(BUSINESS_SUBSCRIPTION_ENABLED
    ? [
        {
          id: "business-account",
          name: "Business Profile",
          benefits:
            "Verified blue business badge, company profile, recruitment and advertising tools",
          features: [
            "Verified company & organization profile",
            "Post internships, jobs & scholarships",
            "Targeted campus & Pan-African advertising",
            "Dedicated recruitment & talent pipeline",
          ],
          ctaLabel: "Choose Business",
        },
      ]
    : []),
];

export const FEED_POSTS: FeedPost[] = [
  {
    id: "post-1",
    author: "Tobi " + "“CampusPlug”" + " Adeyemi",
    handle: "@tobi_unilag",
    campus: "UNILAG • Year 3",
    avatar:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
    type: "entertainment",
    pillarLabel: "Campus Gist & Memes",
    timeAgo: "12m ago",
    content:
      "Lecturer: 'This test will be very simple, just read Chapter 1.'\nChapter 1: 142 pages, 3 appendices, and a diagram from 1987 😭📚💀 Who else is surviving on gala and pure vibes right now?",
    mediaImage:
      "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=90",
    likes: 1840,
    comments: 214,
    shares: 490,
  },
  {
    id: "post-2",
    author: "Jomvera Opportunities",
    handle: "@jomvera_opps",
    campus: "Verified Drop • Education",
    avatar:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80",
    type: "opportunity",
    pillarLabel: "Education • Scholarship",
    timeAgo: "28m ago",
    content:
      "🎓 Fully funded scholarship opportunity in Canada just dropped! Covers 100% tuition, flights, and monthly living stipend for African students. Tag a friend who needs to see this before the deadline.",
    mediaImage:
      "https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?auto=format&fit=crop&w=900&q=85",
    linkedOpportunityId: "canada-scholarship",
    likes: 3420,
    comments: 412,
    shares: 1290,
  },
  {
    id: "post-3",
    author: "Amara Nwosu",
    handle: "@amara_designs",
    campus: "UNN • Final Year",
    avatar:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=200&q=80",
    type: "opportunity",
    pillarLabel: "Earnings • Design Contract",
    timeAgo: "1h ago",
    content:
      "Came to Jomvera last month to watch hostel comedy skits, ended up landing a ₦500,000/month graphic design retainer through the Earnings tab. 😭🔥 Don't sleep on the opportunity drops!",
    mediaImage:
      "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=900&q=85",
    linkedOpportunityId: "graphic-design-contract",
    likes: 2790,
    comments: 186,
    shares: 640,
  },
  {
    id: "post-4",
    author: "Kwame Mensah",
    handle: "@kwame_legon",
    campus: "Univ. of Ghana • Year 2",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    type: "entertainment",
    pillarLabel: "Trends & Campus Gist",
    timeAgo: "2h ago",
    content:
      "Friday night jollof debate on campus got so heated the hostel rep had to call a town hall 😂 Drop your vote: Nigerian smoky party jollof or Ghanaian waakye + jollof?",
    mediaImage:
      "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85",
    likes: 1520,
    comments: 530,
    shares: 310,
  },
];
