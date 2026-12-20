import { PostContentType, VideoDeletionStatus } from "./media-config";
import { PillarCategory } from "@/types/database";

export interface MediaItem {
  id: string;
  url: string;
  type: "image" | "video";
  alt?: string;
  durationSeconds?: number;
  storagePath?: string;
  thumbnailUrl?: string;
  thumbnailStoragePath?: string;
  provider?: "supabase" | "external";
  mimeType?: string;
  fileSizeBytes?: number;
  width?: number;
  height?: number;
}

export interface PostCommentItem {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  content: string;
  createdAt: string;
  likesCount?: number;
  repostsCount?: number;
  repliesCount?: number;
  sharesCount?: number;
}

export interface SponsorMeta {
  campaignId?: string;
  adFormat:
    | "Sponsored Post"
    | "Promotional Video"
    | "Campus Campaign"
    | "Event Promotion";
  ctaLabel: string;
  ctaHref: string;
  destinationType?: "website" | "whatsapp" | "contact";
  durationDays?: number;
  targetCampuses: string[];
}

export interface SocialPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorBadge?: "Verified" | "Creator Pro" | "Business" | null;
  authorCampus?: string;
  isPrivateAuthor?: boolean;
  isSponsored?: boolean;
  sponsorMeta?: SponsorMeta;
  pillar: PillarCategory;
  contentType: PostContentType;
  caption: string;
  hashtags: string[];
  mentions: string[];
  selectedCampuses?: string[];
  audience?: "everyone" | "followers" | "selected_campuses";
  media: MediaItem[];
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  sharesCount: number;
  viewsCount?: number;
  createdAtIso: string;
  timestampLabel: string;
  deletedAt?: string | null;
  expiresAt?: string | null;
  expiredAt?: string | null;
  storageProvider?: string | null;
  storagePath?: string | null;
  deletionStatus?: VideoDeletionStatus;
  comments: PostCommentItem[];
}

export interface CreatorSummary {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  banner: string;
  bio: string;
  campus: string;
  website?: string;
  badge?: "Verified" | "Creator Pro" | "Business" | null;
  isVerified?: boolean;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  interests: string[];
}

export interface SocialNotification {
  id: string;
  type: "follow" | "like" | "comment" | "repost" | "mention";
  actors: { name: string; username: string; avatar: string }[];
  postId?: string;
  postPreview?: string;
  timestamp: string;
  isRead: boolean;
}

export interface ModerationReport {
  id: string;
  postId: string;
  postPreview: string;
  reportedAuthor: string;
  reporterHandle: string;
  reason: string;
  status: "pending" | "removed" | "dismissed";
  createdAt: string;
}

/**
 * Defined Trending Ranking Mechanism:
 * Score = (Likes * 1.5 + Comments * 2.5 + Reposts * 3.0 + Shares * 2.0) / ((AgeInHours + 2) ^ 1.35)
 * Ensures content is only labelled "Trending" when it satisfies a transparent, reproducible score.
 */
export function computeTrendingScore(post: SocialPost, nowMs = Date.now()): number {
  const ageHours = Math.max(
    0,
    (nowMs - new Date(post.createdAtIso).getTime()) / (1000 * 60 * 60)
  );
  const engagement =
    post.likesCount * 1.5 +
    post.commentsCount * 2.5 +
    post.repostsCount * 3.0 +
    post.sharesCount * 2.0;
  return Number((engagement / Math.pow(ageHours + 2, 1.35)).toFixed(2));
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]+/g) || [];
  return Array.from(new Set(matches.map((t) => t.toLowerCase())));
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@[a-zA-Z0-9_]+/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase())));
}

export const INITIAL_CREATORS: CreatorSummary[] = [
  {
    id: "user-tobi",
    username: "tobi_unilag",
    displayName: "Tobi Adeyemi",
    avatar:
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
    banner:
      "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80",
    bio: "UNILAG CS & Campus Comedy Plug. Posting hostel memes by day, hunting $500+ remote SWE gigs by night.",
    campus: "UNILAG • Lagos",
    website: "https://github.com/tobi-unilag",
    badge: "Creator Pro",
    isPrivate: false,
    followersCount: 14820,
    followingCount: 384,
    interests: ["Memes & Comedy", "Software Engineering", "Campus Gist"],
  },
  {
    id: "user-amara",
    username: "amara_designs",
    displayName: "Amara Nwosu",
    avatar:
      "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=200&q=80",
    banner:
      "https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=1200&q=80",
    bio: "Brand & Motion Designer at UNN. Turned Jomvera threads into a ₦500,000/mo design retainer.",
    campus: "UNN • Nsukka",
    website: "https://behance.net/amaradesigns",
    badge: "Business",
    isPrivate: false,
    followersCount: 9640,
    followingCount: 215,
    interests: ["Graphic Design", "Freelancing", "Branding"],
  },
  {
    id: "user-opps",
    username: "jomvera_opps",
    displayName: "Jomvera Opportunities",
    avatar:
      "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80",
    banner:
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80",
    bio: "Verified scholarships, remote internships, grants, and Pan-African startup competitions.",
    campus: "Pan-African Hub",
    website: "https://jomvera.vercel.app",
    badge: "Verified",
    isPrivate: false,
    followersCount: 84200,
    followingCount: 42,
    interests: ["Scholarships", "Internships", "Startup Grants"],
  },
  {
    id: "user-kwame",
    username: "kwame_legon",
    displayName: "Kwame Mensah",
    avatar:
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
    banner:
      "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80",
    bio: "University of Ghana Economics & Startup Founder. Building campus fintech.",
    campus: "Univ. of Ghana • Accra",
    badge: "Creator Pro",
    isPrivate: false,
    followersCount: 6150,
    followingCount: 410,
    interests: ["Startups", "Campus Gist", "African Food Debates"],
  },
  {
    id: "user-zainab",
    username: "zainab_private",
    displayName: "Zainab Bello",
    avatar:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
    banner:
      "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
    bio: "ABU Zaria Architecture • Private circle only.",
    campus: "ABU Zaria",
    badge: null,
    isPrivate: true,
    followersCount: 312,
    followingCount: 189,
    interests: ["Architecture", "Photography"],
  },
];

export const INITIAL_SOCIAL_POSTS: SocialPost[] = [
  {
    id: "sp-1",
    authorId: "user-tobi",
    authorName: "Tobi Adeyemi",
    authorHandle: "tobi_unilag",
    authorAvatar: INITIAL_CREATORS[0].avatar,
    authorBadge: "Creator Pro",
    authorCampus: "UNILAG",
    pillar: "entertainment",
    contentType: "text",
    caption:
      "Lecturer: 'This test will be very simple, just read Chapter 1.'\nChapter 1: 142 pages, 3 appendices, and a diagram from 1987 😭📚💀 cc @kwame_legon #CampusGist #UNILAG #ExamSeason",
    hashtags: ["#campusgist", "#unilag", "#examseason"],
    mentions: ["kwame_legon"],
    media: [],
    likesCount: 1840,
    commentsCount: 2,
    repostsCount: 490,
    sharesCount: 145,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    timestampLabel: "35m",
    comments: [
      {
        id: "c-1",
        authorName: "Kwame Mensah",
        authorHandle: "kwame_legon",
        authorAvatar: INITIAL_CREATORS[3].avatar,
        content: "Happened to us in Legon last Tuesday. Pure heartbreak 😂",
        createdAt: "20m ago",
      },
      {
        id: "c-2",
        authorName: "Amara Nwosu",
        authorHandle: "amara_designs",
        authorAvatar: INITIAL_CREATORS[1].avatar,
        content: "Stay strong, remember there's a $500/mo SWE gig waiting after exams!",
        createdAt: "12m ago",
      },
    ],
  },
  {
    id: "sp-2",
    authorId: "user-opps",
    authorName: "Jomvera Opportunities",
    authorHandle: "jomvera_opps",
    authorAvatar: INITIAL_CREATORS[2].avatar,
    authorBadge: "Verified",
    authorCampus: "Pan-African Hub",
    pillar: "education",
    contentType: "image",
    caption:
      "🎓 Fully funded scholarship opportunity in Canada is OPEN! 100% tuition + living stipend + airfare for African students. Tag someone in #Nigeria #Ghana #Kenya who needs this! #Scholarships #CanadaScholarship",
    hashtags: ["#nigeria", "#ghana", "#kenya", "#scholarships", "#canadascholarship"],
    mentions: [],
    media: [
      {
        id: "m-2",
        url: "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80",
        type: "image",
        alt: "University graduation and campus scholarship",
      },
    ],
    likesCount: 3420,
    commentsCount: 1,
    repostsCount: 1290,
    sharesCount: 870,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
    timestampLabel: "1h",
    comments: [
      {
        id: "c-3",
        authorName: "Tobi Adeyemi",
        authorHandle: "tobi_unilag",
        authorAvatar: INITIAL_CREATORS[0].avatar,
        content: "Applying right after my 2pm lab!",
        createdAt: "45m ago",
      },
    ],
  },
  {
    id: "sp-3",
    authorId: "user-amara",
    authorName: "Amara Nwosu",
    authorHandle: "amara_designs",
    authorAvatar: INITIAL_CREATORS[1].avatar,
    authorBadge: "Business",
    authorCampus: "UNN",
    pillar: "earnings",
    contentType: "carousel",
    caption:
      "Swipe through my 3-slide brand redesign that landed a ₦500,000/month graphic design contract right here on Jomvera 🎨🔥 Came for hostel memes, stayed for real income. #DesignNigeria #CreativeEconomy #RemoteWork",
    hashtags: ["#designnigeria", "#creativeeconomy", "#remotework"],
    mentions: [],
    media: [
      {
        id: "m-3a",
        url: "https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=1200&q=80",
        type: "image",
        alt: "Design workstation slide 1",
      },
      {
        id: "m-3b",
        url: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=1200&q=80",
        type: "image",
        alt: "Brand colour palette slide 2",
      },
      {
        id: "m-3c",
        url: "https://images.unsplash.com/photo-1542744094-3a31f272c490?auto=format&fit=crop&w=1200&q=80",
        type: "image",
        alt: "Final brand presentation slide 3",
      },
    ],
    likesCount: 2790,
    commentsCount: 0,
    repostsCount: 640,
    sharesCount: 410,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 180).toISOString(),
    timestampLabel: "3h",
    comments: [],
  },
  {
    id: "sp-4",
    authorId: "user-kwame",
    authorName: "Kwame Mensah",
    authorHandle: "kwame_legon",
    authorAvatar: INITIAL_CREATORS[3].avatar,
    authorBadge: "Creator Pro",
    authorCampus: "Univ. of Ghana",
    pillar: "careers",
    contentType: "short_video",
    caption:
      "60-second breakdown: How our student team prepped our pitch deck for the ₦2 million Pan-African Startup Competition 🚀 @tobi_unilag watch slide 3! #StartupsAfrica #PitchDay #Founders",
    hashtags: ["#startupsafrica", "#pitchday", "#founders"],
    mentions: ["tobi_unilag"],
    media: [
      {
        id: "m-4",
        url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        type: "video",
        durationSeconds: 45,
        alt: "Short pitch prep reel",
      },
    ],
    likesCount: 1120,
    commentsCount: 0,
    repostsCount: 280,
    sharesCount: 95,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
    timestampLabel: "4h",
    comments: [],
  },
  {
    id: "sp-5",
    authorId: "user-opps",
    authorName: "Jomvera Opportunities",
    authorHandle: "jomvera_opps",
    authorAvatar: INITIAL_CREATORS[2].avatar,
    authorBadge: "Verified",
    authorCampus: "Pan-African Hub",
    pillar: "careers",
    contentType: "long_video",
    caption:
      "Full 6-minute workshop: Passing remote technical interviews for $500/month software engineering internships + free company-sponsored cloud certifications 📚💼 #TechCareers #Internships #RemoteWork",
    hashtags: ["#techcareers", "#internships", "#remotework"],
    mentions: [],
    media: [
      {
        id: "m-5",
        url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        type: "video",
        durationSeconds: 360,
        alt: "Remote engineering workshop video",
      },
    ],
    likesCount: 1950,
    commentsCount: 0,
    repostsCount: 730,
    sharesCount: 520,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 320).toISOString(),
    timestampLabel: "5h",
    comments: [],
  },
  {
    id: "sp-6",
    authorId: "user-tobi",
    authorName: "Tobi Adeyemi",
    authorHandle: "tobi_unilag",
    authorAvatar: INITIAL_CREATORS[0].avatar,
    authorBadge: "Creator Pro",
    authorCampus: "UNILAG",
    pillar: "entertainment",
    contentType: "text",
    caption:
      "Hostel generator went off the exact second I clicked 'Submit Assignment' 😭🙏🏽 thankfully Jomvera auto-saved my draft! #CampusGist #StudentLife",
    hashtags: ["#campusgist", "#studentlife"],
    mentions: [],
    media: [],
    likesCount: 890,
    commentsCount: 0,
    repostsCount: 190,
    sharesCount: 64,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 480).toISOString(),
    timestampLabel: "8h",
    comments: [],
  },
  {
    id: "sp-7",
    authorId: "user-zainab",
    authorName: "Zainab Bello",
    authorHandle: "zainab_private",
    authorAvatar: INITIAL_CREATORS[4].avatar,
    authorBadge: null,
    authorCampus: "ABU Zaria",
    isPrivateAuthor: true,
    pillar: "entertainment",
    contentType: "text",
    caption:
      "Studio crit ran till 11pm tonight, only my close circle sees these drafts! #Architecture",
    hashtags: ["#architecture"],
    mentions: [],
    media: [],
    likesCount: 24,
    commentsCount: 0,
    repostsCount: 0,
    sharesCount: 0,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 600).toISOString(),
    timestampLabel: "10h",
    comments: [],
  },
  {
    id: "sp-ad-1",
    authorId: "biz-paygrid",
    authorName: "PayGrid Student",
    authorHandle: "paygrid_student",
    authorAvatar:
      "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=200&q=80",
    authorBadge: "Business",
    authorCampus: "UNILAG • UNN • Univ. of Ghana",
    isSponsored: true,
    sponsorMeta: {
      adFormat: "Campus Campaign",
      ctaLabel: "Claim ₦1,500 Student Bonus",
      ctaHref: "/discover/paygrid-student-fintech",
      targetCampuses: ["UNILAG", "UNN", "Univ. of Ghana"],
    },
    pillar: "earnings",
    contentType: "image",
    caption:
      "Zero-fee campus transfers + instant virtual USD cards for Figma, AWS & scholarship payments 💳⚡ Verify with your student ID and get ₦1,500 welcome bonus! #PayGridCampus #StudentFintech",
    hashtags: ["#paygridcampus", "#studentfintech"],
    mentions: [],
    media: [
      {
        id: "m-ad-1",
        url: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=80",
        type: "image",
        alt: "PayGrid student fintech campaign",
      },
    ],
    likesCount: 640,
    commentsCount: 0,
    repostsCount: 112,
    sharesCount: 84,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 50).toISOString(),
    timestampLabel: "Sponsored",
    comments: [],
  },
  {
    id: "sp-ad-2",
    authorId: "biz-bukka",
    authorName: "Bukka Express & Grill",
    authorHandle: "bukka_unilag",
    authorAvatar:
      "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=200&q=80",
    authorBadge: "Business",
    authorCampus: "UNILAG",
    isSponsored: true,
    sponsorMeta: {
      adFormat: "Promotional Video",
      ctaLabel: "Order via WhatsApp (15% Off)",
      ctaHref: "/discover/mama-put-campus-kitchen",
      targetCampuses: ["UNILAG"],
    },
    pillar: "entertainment",
    contentType: "short_video",
    caption:
      "Exam week midnight jollof & suya bowls delivered to Moremi, Jaja & Biobaku halls in 20 minutes 🔥🍲 Tap below for 15% student meal pass! #UNILAGFood #CampusEats",
    hashtags: ["#unilagfood", "#campuseats"],
    mentions: [],
    media: [
      {
        id: "m-ad-2",
        url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
        type: "video",
        durationSeconds: 30,
        alt: "Bukka Express food promo video",
      },
    ],
    likesCount: 410,
    commentsCount: 0,
    repostsCount: 68,
    sharesCount: 53,
    createdAtIso: new Date(Date.now() - 1000 * 60 * 75).toISOString(),
    timestampLabel: "Sponsored",
    comments: [],
  },
];

export const INITIAL_NOTIFICATIONS: SocialNotification[] = [
  {
    id: "n-1",
    type: "like",
    actors: [
      {
        name: "Amara Nwosu",
        username: "amara_designs",
        avatar: INITIAL_CREATORS[1].avatar,
      },
      {
        name: "Kwame Mensah",
        username: "kwame_legon",
        avatar: INITIAL_CREATORS[3].avatar,
      },
    ],
    postId: "sp-1",
    postPreview: "Lecturer: 'This test will be very simple, just read Chapter 1.'",
    timestamp: "8m ago",
    isRead: false,
  },
  {
    id: "n-2",
    type: "follow",
    actors: [
      {
        name: "Jomvera Opportunities",
        username: "jomvera_opps",
        avatar: INITIAL_CREATORS[2].avatar,
      },
    ],
    timestamp: "32m ago",
    isRead: false,
  },
  {
    id: "n-3",
    type: "mention",
    actors: [
      {
        name: "Kwame Mensah",
        username: "kwame_legon",
        avatar: INITIAL_CREATORS[3].avatar,
      },
    ],
    postId: "sp-4",
    postPreview: "60-second breakdown: How our student team prepped our pitch deck...",
    timestamp: "2h ago",
    isRead: false,
  },
  {
    id: "n-4",
    type: "comment",
    actors: [
      {
        name: "Amara Nwosu",
        username: "amara_designs",
        avatar: INITIAL_CREATORS[1].avatar,
      },
    ],
    postId: "sp-1",
    postPreview: "Stay strong, remember there's a $500/mo SWE gig waiting after exams!",
    timestamp: "3h ago",
    isRead: true,
  },
  {
    id: "n-5",
    type: "repost",
    actors: [
      {
        name: "Tobi Adeyemi",
        username: "tobi_unilag",
        avatar: INITIAL_CREATORS[0].avatar,
      },
    ],
    postId: "sp-2",
    postPreview: "Fully funded scholarship opportunity in Canada is OPEN!",
    timestamp: "5h ago",
    isRead: true,
  },
];

export const INITIAL_REPORTS: ModerationReport[] = [
  {
    id: "rep-1",
    postId: "sp-6",
    postPreview:
      "Hostel generator went off the exact second I clicked 'Submit Assignment'...",
    reportedAuthor: "@tobi_unilag",
    reporterHandle: "@anonymous_student",
    reason: "Spam or misleading tag",
    status: "pending",
    createdAt: "25m ago",
  },
  {
    id: "rep-2",
    postId: "sp-4",
    postPreview:
      "60-second breakdown: How our student team prepped our pitch deck...",
    reportedAuthor: "@kwame_legon",
    reporterHandle: "@campus_mod",
    reason: "Needs link verification",
    status: "pending",
    createdAt: "1h ago",
  },
];
