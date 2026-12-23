import type { PillarCategory } from "@/types/database";
import type { SocialPost } from "@/lib/jomvera-social";

export type FeedPostCategoryId =
  | "opportunity"
  | "project"
  | "collaboration"
  | "knowledge"
  | "achievement"
  | "business"
  | "campus";

export interface FeedPostCategory {
  id: FeedPostCategoryId;
  label: string;
  shortLabel: string;
  contextLabel: string;
  emoji: string;
  pillar: PillarCategory;
  hashtag: string;
  placeholder: string;
  badgeClass: string;
  accentBarClass: string;
  actionLabel: string;
  actionStarter: string;
  starterPrompt: string;
}

export const FEED_POST_CATEGORIES: FeedPostCategory[] = [
  {
    id: "opportunity",
    label: "Opportunity",
    shortLabel: "Opportunity",
    contextLabel: "Opportunity Brief",
    emoji: "🎓",
    pillar: "education",
    hashtag: "Opportunity",
    placeholder:
      "Share a scholarship, grant, fellowship, or internship — include eligibility, benefits & deadline...",
    badgeClass:
      "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300",
    accentBarClass: "bg-emerald-500",
    actionLabel: "Ask / Save",
    actionStarter: "Thanks for sharing this opportunity! Quick question about eligibility: ",
    starterPrompt: "🎓 Opportunity Alert:\n• Eligibility:\n• Benefit:\n• Deadline:",
  },
  {
    id: "project",
    label: "Project Showcase",
    shortLabel: "Project",
    contextLabel: "Builder Project",
    emoji: "🚀",
    pillar: "careers",
    hashtag: "Project",
    placeholder:
      "Showcase an app, startup, design, research work, or student initiative you are building...",
    badgeClass:
      "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300",
    accentBarClass: "bg-sky-500",
    actionLabel: "Give Feedback",
    actionStarter: "Love this project! Here's a quick thought / feedback: ",
    starterPrompt: "🚀 Building:\nProblem it solves:\nWhat I need feedback on:",
  },
  {
    id: "collaboration",
    label: "Find Collaborators",
    shortLabel: "Collaborate",
    contextLabel: "Team & Co-Founder Call",
    emoji: "🤝",
    pillar: "careers",
    hashtag: "Collaborate",
    placeholder:
      "Looking for a co-founder, developer, designer, writer, or hackathon teammate? Share what you're building...",
    badgeClass:
      "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-[#FCBC0C]",
    accentBarClass: "bg-[#FCBC0C]",
    actionLabel: "Collaborate",
    actionStarter: "I'd love to collaborate on this! My skills / background: ",
    starterPrompt: "🤝 Looking for:\nProject / Idea:\nHow to reach me:",
  },
  {
    id: "knowledge",
    label: "Knowledge & Insight",
    shortLabel: "Knowledge",
    contextLabel: "Knowledge Share",
    emoji: "💡",
    pillar: "education",
    hashtag: "Knowledge",
    placeholder:
      "Share a career tip, study strategy, tutorial, book takeaway, or lesson learned with students across Africa...",
    badgeClass:
      "border-indigo-200 bg-indigo-50 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300",
    accentBarClass: "bg-indigo-500",
    actionLabel: "Add Insight",
    actionStarter: "Great point — adding my experience here: ",
    starterPrompt: "💡 Key lesson:\n1. \n2. \n3. ",
  },
  {
    id: "achievement",
    label: "Win & Achievement",
    shortLabel: "Win",
    contextLabel: "Milestone & Win",
    emoji: "🏆",
    pillar: "earnings",
    hashtag: "Win",
    placeholder:
      "Celebrate a milestone, award, certification, internship offer, pitch win, or launch...",
    badgeClass:
      "border-yellow-300 bg-yellow-50 text-amber-900 dark:border-yellow-500/30 dark:bg-yellow-500/15 dark:text-yellow-300",
    accentBarClass: "bg-amber-400",
    actionLabel: "Celebrate",
    actionStarter: "Huge congratulations on this milestone! ",
    starterPrompt: "🏆 Proud milestone:\nWhat helped me get here:",
  },
  {
    id: "business",
    label: "Campus Business",
    shortLabel: "Business",
    contextLabel: "Campus Commerce",
    emoji: "🏪",
    pillar: "earnings",
    hashtag: "CampusBusiness",
    placeholder:
      "Introduce your product, service, student discount, or campus brand launch...",
    badgeClass:
      "border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300",
    accentBarClass: "bg-orange-500",
    actionLabel: "Inquire",
    actionStarter: "Hi! I'd like to learn more about this offer: ",
    starterPrompt: "🏪 What we offer:\nLocation / Delivery:\nHow to order:",
  },
  {
    id: "campus",
    label: "Campus Life",
    shortLabel: "Campus Life",
    contextLabel: "Community Thread",
    emoji: "💬",
    pillar: "entertainment",
    hashtag: "CampusLife",
    placeholder:
      "Start a meaningful campus discussion, share a story, or highlight what's happening in your community...",
    badgeClass:
      "border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
    accentBarClass: "bg-neutral-400",
    actionLabel: "Join Discussion",
    actionStarter: "",
    starterPrompt: "",
  },
];

export const FEED_POST_CATEGORY_MAP = new Map<
  FeedPostCategoryId,
  FeedPostCategory
>(FEED_POST_CATEGORIES.map((c) => [c.id, c]));

const TAG_TO_CATEGORY: Record<string, FeedPostCategoryId> = {
  opportunity: "opportunity",
  opportunities: "opportunity",
  scholarship: "opportunity",
  scholarships: "opportunity",
  grant: "opportunity",
  grants: "opportunity",
  internship: "opportunity",
  internships: "opportunity",
  fellowship: "opportunity",
  project: "project",
  projects: "project",
  startup: "project",
  buildinpublic: "project",
  collaborate: "collaboration",
  collaboration: "collaboration",
  cofounder: "collaboration",
  teamup: "collaboration",
  knowledge: "knowledge",
  insight: "knowledge",
  tips: "knowledge",
  guide: "knowledge",
  learning: "knowledge",
  win: "achievement",
  milestone: "achievement",
  achievement: "achievement",
  campusbusiness: "business",
  business: "business",
  campuslife: "campus",
  campusgist: "campus",
  discussion: "campus",
};

export function detectPostCategory(
  post: Pick<SocialPost, "hashtags" | "pillar" | "caption">
): FeedPostCategory {
  const tags = Array.isArray(post.hashtags) ? post.hashtags : [];
  for (const raw of tags) {
    const normalized = raw.replace(/^#/, "").trim().toLowerCase();
    const mapped = TAG_TO_CATEGORY[normalized];
    if (mapped) {
      return FEED_POST_CATEGORY_MAP.get(mapped)!;
    }
  }

  // Fallback by existing database pillar so older posts also receive clean category labels
  switch (post.pillar) {
    case "education":
      return FEED_POST_CATEGORY_MAP.get("opportunity")!;
    case "careers":
      return FEED_POST_CATEGORY_MAP.get("project")!;
    case "earnings":
      return FEED_POST_CATEGORY_MAP.get("achievement")!;
    default:
      return FEED_POST_CATEGORY_MAP.get("campus")!;
  }
}
