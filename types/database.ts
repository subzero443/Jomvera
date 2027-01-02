export const ACCOUNT_ROLES = [
  "standard",
  "creator_pro",
  "business",
] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number];
export type UserRole = AccountRole | "super_admin";

export type UserStatus = "active" | "suspended" | "pending_verification";

export type SubscriptionTier =
  | "STANDARD"
  | "CREATOR_PRO"
  | "BUSINESS";
export type BillingCycle = "monthly" | "yearly";

export type PillarCategory =
  | "entertainment"
  | "education"
  | "careers"
  | "earnings";

export type PostStatus = "published" | "scheduled" | "draft";
export type MediaType = "none" | "image" | "video";
export type ContentType =
  | "text"
  | "image"
  | "carousel"
  | "short_video"
  | "long_video";

export type PaymentStatus = "pending" | "success" | "failed" | "abandoned";
export type PaymentPurpose =
  | "subscription"
  | "promoted_post"
  | "opportunity_boost";

export interface NotificationPreferences {
  follow: boolean;
  like: boolean;
  comment: boolean;
  repost: boolean;
  mention: boolean;
}

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  handle: string | null;
  phone: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  bio: string | null;
  campus: string | null;
  campus_id: string | null;
  country: string | null;
  website_url: string | null;
  theme_color: string;
  is_verified: boolean;
  is_private: boolean;
  interest_tags: string[];
  notification_prefs: NotificationPreferences;
  role: UserRole;
  account_roles: AccountRole[];
  subscription_tier: SubscriptionTier;
  business_category?: string | null;
  status: UserStatus;
  followers_count: number;
  following_count: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Post {
  id: string;
  author_id: string;
  pillar: PillarCategory;
  content_type: ContentType;
  content: string;
  media_url: string | null;
  media_type: MediaType;
  storage_provider?: string | null;
  storage_path?: string | null;
  expires_at?: string | null;
  expired_at?: string | null;
  deletion_status?:
    | "active"
    | "pending_deletion"
    | "deleting"
    | "deleted"
    | "failed"
    | "retained_external";
  deletion_attempts?: number;
  last_deletion_error?: string | null;
  deleted_media_at?: string | null;
  media_items: {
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
  }[];
  hashtags: string[];
  mentions: string[];
  sponsor_meta: Record<string, unknown>;
  target_campus: string | null;
  linked_opportunity_id: string | null;
  status: PostStatus;
  scheduled_at: string | null;
  likes_count: number;
  reposts_count: number;
  comments_count: number;
  bookmarks_count: number;
  shares_count: number;
  views_count: number;
  is_pinned: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface PostComment {
  id: string;
  post_id: string;
  author_id: string;
  parent_comment_id: string | null;
  content: string;
  likes_count: number;
  created_at: string;
  updated_at: string;
  author?: Profile;
}

export interface Campus {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  region: string | null;
  country: string;
  status: "active" | "pending_review" | "inactive";
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileCampus {
  profile_id: string;
  campus_id: string;
  is_primary: boolean;
  created_at: string;
}

export interface PostMedia {
  id: string;
  post_id: string;
  position: number;
  media_type: "image" | "video";
  media_url: string;
  storage_path: string | null;
  alt_text: string | null;
  duration_seconds: number | null;
  created_at: string;
}

export interface PostMention {
  post_id: string;
  mentioned_user_id: string;
  mentioned_by: string;
  handle: string;
  created_at: string;
}

export interface Hashtag {
  id: string;
  tag: string;
  posts_count: number;
  created_at: string;
}

export interface Follow {
  follower_id: string;
  following_id: string;
  status: "accepted" | "pending";
  created_at: string;
}

export interface PostLike {
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface PostRepost {
  user_id: string;
  post_id: string;
  quote_text: string | null;
  created_at: string;
}

export interface SavedPost {
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface PostReport {
  id: string;
  reporter_id: string;
  post_id: string;
  reason: string;
  details: string | null;
  status: "pending" | "removed" | "dismissed";
  reviewed_by: string | null;
  moderation_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface BusinessCategory {
  id: string;
  label: string;
  emoji: string;
  is_active: boolean;
  created_at: string;
}

export interface Business {
  id: string;
  owner_id: string | null;
  slug: string;
  name: string;
  category: string;
  category_id: string;
  business_type: "Local Business" | "Corporate Brand";
  description: string;
  logo_url: string | null;
  cover_url: string | null;
  campus: string;
  campus_id: string | null;
  location: string;
  phone: string | null;
  whatsapp_number: string | null;
  operating_hours: string | null;
  promo_offer: string | null;
  promo_video_url: string | null;
  gallery_images: string[];
  is_featured: boolean;
  is_verified: boolean;
  followers_count: number;
  enquiries_count: number;
  rating: number;
  created_at: string;
  updated_at: string;
}

export interface BusinessFollower {
  business_id: string;
  user_id: string;
  created_at: string;
}

export interface CampusEvent {
  id: string;
  organizer_id: string | null;
  title: string;
  category: "Concert" | "Student Party" | "Technology Event" | "Hackathon" | "Career Fair" | "Seminar" | "Entrepreneurship" | "Fashion Show";
  organizer: string;
  campus: string;
  campus_id: string | null;
  venue: string;
  date_label: string;
  starts_at: string | null;
  ends_at: string | null;
  ticket_price: string;
  ticket_price_amount: number | null;
  currency: string;
  description: string;
  image_url: string | null;
  registration_url: string | null;
  is_sponsored: boolean;
  attendees_count: number;
  created_at: string;
}

export interface CampusEventAttendee {
  event_id: string;
  user_id: string;
  status: "interested" | "attending" | "cancelled";
  created_at: string;
}

export interface BusinessProduct {
  id: string;
  business_id: string;
  name: string;
  price: string;
  description: string | null;
  created_at: string;
}

export interface AdCampaign {
  id: string;
  advertiser_id: string;
  business_id: string | null;
  name: string;
  objective: "awareness" | "engagement" | "traffic" | "event";
  budget: number;
  currency: string;
  status: "draft" | "pending_review" | "active" | "paused" | "completed" | "rejected";
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Advertisement {
  id: string;
  campaign_id: string;
  business_id: string | null;
  post_id: string | null;
  event_id: string | null;
  ad_format: "sponsored_post" | "featured_business" | "promotional_video" | "campus_campaign" | "event_promotion";
  headline: string;
  body: string | null;
  creative_url: string | null;
  destination_url: string | null;
  status: "draft" | "pending_review" | "approved" | "rejected" | "paused" | "completed";
  created_at: string;
  updated_at: string;
}

export interface OpportunityRecord {
  id: string;
  slug: string | null;
  poster_id: string | null;
  pillar: Exclude<PillarCategory, "entertainment">;
  category: string;
  emoji: string;
  title: string;
  short_title: string | null;
  summary: string;
  reward: string;
  location: string;
  sponsor: string;
  deadline: string | null;
  external_url: string | null;
  highlights: string[];
  eligibility: string[];
  tags: string[];
  featured: boolean;
  status: "open" | "closed" | "draft";
  created_at: string;
  updated_at: string;
}

export interface SavedOpportunity {
  user_id: string;
  opportunity_id: string;
  created_at: string;
}

export interface OpportunityApplication {
  id: string;
  user_id: string;
  opportunity_id: string;
  full_name: string;
  email: string;
  campus: string | null;
  portfolio_url: string | null;
  status: "submitted" | "reviewing" | "shortlisted" | "accepted" | "declined";
  created_at: string;
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_tier: SubscriptionTier;
  billing_cycle: BillingCycle;
  amount: number;
  currency: string;
  status: "active" | "expired" | "cancelled";
  cancel_at_period_end: boolean;
  starts_at: string;
  expires_at: string;
  payment_reference: string | null;
  paystack_subscription_code: string | null;
  paystack_customer_code: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  reference: string;
  status: PaymentStatus;
  purpose: PaymentPurpose;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string | null;
  post_id: string | null;
  opportunity_id: string | null;
  title: string;
  message: string;
  type: "follow" | "like" | "comment" | "repost" | "mention" | "opportunity" | "event" | "business" | "referral" | "earning" | "info" | "success";
  is_read: boolean;
  created_at: string;
}

export interface ReferralCode {
  id: string;
  user_id: string;
  code: string;
  is_active: boolean;
  created_at: string;
}

export interface Referral {
  id: string;
  referral_code_id: string | null;
  referrer_id: string;
  referred_user_id: string;
  status: "registered" | "qualified" | "rejected";
  qualified_at: string | null;
  created_at: string;
}

export interface ReferralRewardRule {
  id: string;
  rule_key: string;
  referrals_required: number;
  reward_amount: number;
  currency: string;
  is_active: boolean;
  created_at: string;
}

export interface ReferralReward {
  id: string;
  referrer_id: string;
  rule_id: string;
  amount: number;
  currency: string;
  status: "pending_review" | "approved" | "paid" | "rejected";
  created_at: string;
  paid_at: string | null;
}

export interface CreatorEarning {
  id: string;
  creator_id: string;
  source_type: "content" | "referral" | "contract" | "campaign" | "grant" | "other";
  source_id: string | null;
  description: string;
  amount: number;
  currency: string;
  status: "pending" | "approved" | "paid" | "rejected";
  earned_at: string;
  paid_at: string | null;
  metadata: Record<string, unknown>;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: "post" | "profile" | "business" | "event";
  target_id: string;
  reason: string;
  details: string | null;
  status: "pending" | "reviewing" | "actioned" | "dismissed";
  reviewed_by: string | null;
  reviewed_at: string | null;
  moderation_note: string | null;
  created_at: string;
}

export interface AdminAction {
  id: string;
  admin_id: string | null;
  action: string;
  target_type: "post" | "profile" | "report" | "business" | "event";
  target_id: string;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export const SUBSCRIPTION_PLANS: Record<
  SubscriptionTier,
  { name: string; amount: number; currency: string; benefits: string }
> = {
  STANDARD: {
    name: "Standard",
    amount: 0,
    currency: "NGN",
    benefits: "Post, follow, repost, basic analytics",
  },
  CREATOR_PRO: {
    name: "Jomvera Profile Premium",
    amount: 1500,
    currency: "NGN",
    benefits:
      "Light yellow verified badge, priority campus audience reach, faster follower growth, full Creator Studio analytics, and early creator monetisation tracking.",
  },
  BUSINESS: {
    name: "Business Profile",
    amount: 8000,
    currency: "NGN",
    benefits:
      "Launch a Verified Campus Business Profile with logo, gallery, WhatsApp orders, student discounts, and campus discovery.",
  },
};

export interface CreatorProBenefitItem {
  id: string;
  title: string;
  description: string;
}

export const CREATOR_PRO_BENEFITS: readonly CreatorProBenefitItem[] = [
  {
    id: "light_yellow_badge",
    title: "Light Yellow Verified Badge",
    description:
      "Awarded immediately after payment across your profile, posts, comments, Inbox, and campus search.",
  },
  {
    id: "audience_reach",
    title: "Priority Campus Audience & Reach",
    description:
      "Higher discovery visibility across campus feeds and Suggested On Campus rankings so more students find your content.",
  },
  {
    id: "follower_growth",
    title: "Faster Follower Growth & Trust",
    description:
      "Verified credibility converts more profile visitors into loyal followers across FUTA, UNILAG, FUOYE, and all campuses.",
  },
  {
    id: "creator_studio",
    title: "Full Creator Studio & 14-Day Analytics",
    description:
      "Unlock CreatorRank scores, engagement velocity, profile visits, follower trends, and Creator Boost promotions.",
  },
  {
    id: "brand_bounties",
    title: "Verified Brand Bounties & Leaderboards",
    description:
      "Qualify for verified campus brand collaborations and stand out on Top, Rising & Trending leaderboards.",
  },
] as const;

export interface MonetisationRequirementSpec {
  id:
    | "age_18_plus"
    | "verified_account"
    | "min_500_followers"
    | "active_paying_followers"
    | "verified_email"
    | "active_2m_last_30d"
    | "profile_3m_complete";
  title: string;
  detail: string;
}

export const CREATOR_MONETISATION_REQUIREMENTS: readonly MonetisationRequirementSpec[] =
  [
    {
      id: "age_18_plus",
      title: "18 years old or above",
      detail: "Creator must be at least 18 years old to qualify for payouts.",
    },
    {
      id: "verified_account",
      title: "A verified account",
      detail:
        "Maintain an active Jomvera Profile Premium subscription with the Light Yellow verified badge.",
    },
    {
      id: "min_500_followers",
      title: "Minimum of 500 followers and above",
      detail: "Build an organic campus community of at least 500 followers.",
    },
    {
      id: "active_paying_followers",
      title: "50 active paying followers",
      detail:
        "Have at least 50 active paying followers subscribed to your creator tier.",
    },
    {
      id: "verified_email",
      title: "Verified email address",
      detail: "Keep a confirmed, verified email address linked to your account.",
    },
    {
      id: "active_2m_last_30d",
      title: "Account at least 2 months old & active in the last 30 days",
      detail:
        "Account must be at least 2 months old with consistent activity within the last 30 days.",
    },
    {
      id: "profile_3m_complete",
      title: "Account age & complete profile (3+ months)",
      detail:
        "Have an account active for at least 3 months with a display name, bio, profile picture, and header image.",
    },
  ] as const;

export const CREATOR_PAYOUTS_COMING_SOON_NOTICE =
  "Creator Subscription Features & Payouts is coming soon....";

export type CampusBusinessPlanTier = "basic" | "premium";

export interface CampusBusinessPlanSpec {
  id: CampusBusinessPlanTier;
  name: string;
  badge: string;
  amount: number;
  currency: "NGN";
  tagline: string;
  features: readonly string[];
}

export const CAMPUS_BUSINESS_PLANS: Record<
  CampusBusinessPlanTier,
  CampusBusinessPlanSpec
> = {
  basic: {
    id: "basic",
    name: "Basic Business Profile",
    badge: "Essential",
    amount: 8000,
    currency: "NGN",
    tagline: "Everything you need to list your business and receive student orders.",
    features: [
      "Dedicated Campus Business Profile in Discover (separate from personal account)",
      "Verified blue business badge, logo, cover photo & photo/video gallery",
      "Direct WhatsApp order button, phone & campus gate directions",
      "Products/services catalog, operating hours & student discount banner",
      "Student follow button & live campus directory search listing",
    ],
  },
  premium: {
    id: "premium",
    name: "Premium Business Profile",
    badge: "Maximum Reach",
    amount: 12000,
    currency: "NGN",
    tagline: "All Basic features plus advanced multi-campus student audience reach.",
    features: [
      "Everything included in Basic Business Profile (₦8,000/mo)",
      "Featured Top Placement in Discover & Trending Campus Spots",
      "Cross-Campus Audience Reach across FUTA, UNILAG, FUOYE & all Nigerian campuses",
      "Priority student offer spotlight & direct follower promo updates",
      "Profile visit, follower & WhatsApp click reach insights + priority support",
    ],
  },
};

export const BUSINESS_PROFILE_CATEGORIES = [
  "Financial Services",
  "Technology & Software",
  "Food & Restaurant",
  "Fashion & Clothing",
  "Beauty & Personal Care",
  "Retail & Shopping",
  "Education & Training",
  "Creative & Media",
  "Transportation & Delivery",
  "Accommodation & Hostels",
  "Events & Entertainment",
  "Health & Wellness",
] as const;

export type SponsoredAdCampaignId =
  | "PROMO_1_DAY"
  | "PROMO_3_DAYS"
  | "PROMO_7_DAYS"
  | "PROMO_14_DAYS"
  | "PROMO_30_DAYS";

export interface SponsoredAdCampaignPlan {
  id: SponsoredAdCampaignId;
  label: string;
  durationDays: number;
  amount: number;
  currency: "NGN";
  summary: string;
}

export const SPONSORED_AD_CAMPAIGN_IDS = [
  "PROMO_1_DAY",
  "PROMO_3_DAYS",
  "PROMO_7_DAYS",
  "PROMO_14_DAYS",
  "PROMO_30_DAYS",
] as const;

export const SPONSORED_AD_CAMPAIGNS: Record<
  SponsoredAdCampaignId,
  SponsoredAdCampaignPlan
> = {
  PROMO_1_DAY: {
    id: "PROMO_1_DAY",
    label: "1-day promotion",
    durationDays: 1,
    amount: 2000,
    currency: "NGN",
    summary:
      "Fast 24-hour spotlight for urgent campus announcements, flash sales, and events.",
  },
  PROMO_3_DAYS: {
    id: "PROMO_3_DAYS",
    label: "3-day promotion",
    durationDays: 3,
    amount: 5000,
    currency: "NGN",
    summary:
      "Quick flash campaign for campus events, weekend drops, and student offers.",
  },
  PROMO_7_DAYS: {
    id: "PROMO_7_DAYS",
    label: "7-day promotion",
    durationDays: 7,
    amount: 10000,
    currency: "NGN",
    summary:
      "Full-week sponsored placement promoting your product or service to students.",
  },
  PROMO_14_DAYS: {
    id: "PROMO_14_DAYS",
    label: "14-day promotion",
    durationDays: 14,
    amount: 20000,
    currency: "NGN",
    summary:
      "Two weeks of sustained campus feed and Discover visibility for growing brands.",
  },
  PROMO_30_DAYS: {
    id: "PROMO_30_DAYS",
    label: "30-day promotion",
    durationDays: 30,
    amount: 35000,
    currency: "NGN",
    summary:
      "Full-month campus brand promotion across student feeds, events, and Discover.",
  },
};

export type SponsoredEventTierId =
  | "EVENT_50K"
  | "EVENT_150K"
  | "EVENT_300K"
  | "EVENT_500K";

export interface SponsoredEventTierPlan {
  id: SponsoredEventTierId;
  label: string;
  amount: number;
  currency: "NGN";
  durationDays: number;
  reservedSeatsLabel: string;
  summary: string;
}

export const SPONSORED_EVENT_TIER_IDS = [
  "EVENT_50K",
  "EVENT_150K",
  "EVENT_300K",
  "EVENT_500K",
] as const;

export const SPONSORED_EVENT_TIERS: Record<
  SponsoredEventTierId,
  SponsoredEventTierPlan
> = {
  EVENT_50K: {
    id: "EVENT_50K",
    label: "Starter Hall",
    amount: 50000,
    currency: "NGN",
    durationDays: 7,
    reservedSeatsLabel: "Up to 250 reserved seats",
    summary: "7-day Sponsored Event placement for departmental events & meetups.",
  },
  EVENT_150K: {
    id: "EVENT_150K",
    label: "Campus Main",
    amount: 150000,
    currency: "NGN",
    durationDays: 14,
    reservedSeatsLabel: "Up to 1,000 reserved seats",
    summary: "14-day featured event spotlight across selected campuses.",
  },
  EVENT_300K: {
    id: "EVENT_300K",
    label: "Multi-Campus Arena",
    amount: 300000,
    currency: "NGN",
    durationDays: 21,
    reservedSeatsLabel: "Up to 3,000 reserved seats",
    summary: "21-day high-visibility campaign for major tech fests & concerts.",
  },
  EVENT_500K: {
    id: "EVENT_500K",
    label: "Grand Stadium / National",
    amount: 500000,
    currency: "NGN",
    durationDays: 30,
    reservedSeatsLabel: "10,000+ large reserved seats",
    summary: "30-day flagship nationwide placement with large reserved audience capacity.",
  },
};

export function resolveSponsoredEventTier(
  rawTierId: unknown
): SponsoredEventTierPlan {
  if (
    typeof rawTierId === "string" &&
    rawTierId in SPONSORED_EVENT_TIERS
  ) {
    return SPONSORED_EVENT_TIERS[rawTierId as SponsoredEventTierId];
  }
  return SPONSORED_EVENT_TIERS.EVENT_50K;
}

export type SponsoredAdDestinationType = "website" | "whatsapp" | "contact";

export type SponsoredAdStatus =
  | "draft"
  | "pending_payment"
  | "pending_review"
  | "active"
  | "paused"
  | "completed"
  | "cancelled";

export const ALL_NIGERIA_CAMPUSES_VALUE = "All Campuses in Nigeria";

export const SPONSORED_AD_CAMPUSES = [
  {
    code: ALL_NIGERIA_CAMPUSES_VALUE,
    label: "All Campuses in Nigeria (Nationwide Reach)",
    available: true,
    note: "Nationwide",
  },
  {
    code: "FUTA",
    label: "FUTA — Federal University of Technology, Akure",
    available: true,
    note: "Active",
  },
  {
    code: "UNILAG",
    label: "UNILAG — University of Lagos",
    available: true,
    note: "Active",
  },
  {
    code: "FUOYE",
    label: "FUOYE — Federal University Oye-Ekiti",
    available: true,
    note: "Active",
  },
  {
    code: "OAU",
    label: "OAU — Obafemi Awolowo University, Ile-Ife",
    available: true,
    note: "Active",
  },
  {
    code: "UI",
    label: "UI — University of Ibadan",
    available: true,
    note: "Active",
  },
  {
    code: "UNIBEN",
    label: "UNIBEN — University of Benin",
    available: true,
    note: "Active",
  },
  {
    code: "UNN",
    label: "UNN — University of Nigeria, Nsukka",
    available: true,
    note: "Active",
  },
  {
    code: "UNILORIN",
    label: "UNILORIN — University of Ilorin",
    available: true,
    note: "Active",
  },
  {
    code: "ABU",
    label: "ABU — Ahmadu Bello University, Zaria",
    available: true,
    note: "Active",
  },
  {
    code: "UNIPORT",
    label: "UNIPORT — University of Port Harcourt",
    available: true,
    note: "Active",
  },
  {
    code: "LASU",
    label: "LASU — Lagos State University",
    available: true,
    note: "Active",
  },
  {
    code: "FUNAAB",
    label: "FUNAAB — Federal University of Agriculture, Abeokuta",
    available: true,
    note: "Active",
  },
  {
    code: "EKSU",
    label: "EKSU — Ekiti State University",
    available: true,
    note: "Active",
  },
  {
    code: "AAUA",
    label: "AAUA — Adekunle Ajasin University, Akungba",
    available: true,
    note: "Active",
  },
  {
    code: "OOU",
    label: "OOU — Olabisi Onabanjo University",
    available: true,
    note: "Active",
  },
  {
    code: "UNIZIK",
    label: "UNIZIK — Nnamdi Azikiwe University, Awka",
    available: true,
    note: "Active",
  },
  {
    code: "BUK",
    label: "BUK — Bayero University, Kano",
    available: true,
    note: "Active",
  },
  {
    code: "UNIJOS",
    label: "UNIJOS — University of Jos",
    available: true,
    note: "Active",
  },
  {
    code: "FUTO",
    label: "FUTO — Federal University of Technology, Owerri",
    available: true,
    note: "Active",
  },
  {
    code: "FUTMINNA",
    label: "FUTMINNA — Federal University of Technology, Minna",
    available: true,
    note: "Active",
  },
  {
    code: "LAUTECH",
    label: "LAUTECH — Ladoke Akintola University of Technology",
    available: true,
    note: "Active",
  },
  {
    code: "DELSU",
    label: "DELSU — Delta State University, Abraka",
    available: true,
    note: "Active",
  },
  {
    code: "UNICAL",
    label: "UNICAL — University of Calabar",
    available: true,
    note: "Active",
  },
  {
    code: "UNIABUJA",
    label: "UNIABUJA — University of Abuja",
    available: true,
    note: "Active",
  },
  {
    code: "UNIUYO",
    label: "UNIUYO — University of Uyo",
    available: true,
    note: "Active",
  },
  {
    code: "RSU",
    label: "RSU — Rivers State University",
    available: true,
    note: "Active",
  },
  {
    code: "MOUAU",
    label: "MOUAU — Michael Okpara University of Agriculture",
    available: true,
    note: "Active",
  },
  {
    code: "UDUSOK",
    label: "UDUSOK — Usmanu Danfodiyo University, Sokoto",
    available: true,
    note: "Active",
  },
  {
    code: "ATBU",
    label: "ATBU — Abubakar Tafawa Balewa University, Bauchi",
    available: true,
    note: "Active",
  },
  {
    code: "BSU",
    label: "BSU — Benue State University",
    available: true,
    note: "Active",
  },
  {
    code: "KWASU",
    label: "KWASU — Kwara State University",
    available: true,
    note: "Active",
  },
  {
    code: "UNIOSUN",
    label: "UNIOSUN — Osun State University",
    available: true,
    note: "Active",
  },
  {
    code: "TASUED",
    label: "TASUED — Tai Solarin University of Education",
    available: true,
    note: "Active",
  },
  {
    code: "Covenant University",
    label: "Covenant University, Ota",
    available: true,
    note: "Active",
  },
  {
    code: "Babcock University",
    label: "Babcock University, Ilishan-Remo",
    available: true,
    note: "Active",
  },
  {
    code: "ABUAD",
    label: "ABUAD — Afe Babalola University, Ado-Ekiti",
    available: true,
    note: "Active",
  },
  {
    code: "Bowen University",
    label: "Bowen University, Iwo",
    available: true,
    note: "Active",
  },
  {
    code: "Bells University",
    label: "Bells University of Technology, Ota",
    available: true,
    note: "Active",
  },
  {
    code: "Redeemer's University",
    label: "Redeemer's University, Ede",
    available: true,
    note: "Active",
  },
  {
    code: "Landmark University",
    label: "Landmark University, Omu-Aran",
    available: true,
    note: "Active",
  },
  {
    code: "Nile University",
    label: "Nile University of Nigeria, Abuja",
    available: true,
    note: "Active",
  },
  {
    code: "Pan-Atlantic University",
    label: "Pan-Atlantic University, Lagos",
    available: true,
    note: "Active",
  },
  {
    code: "YABATECH",
    label: "YABATECH — Yaba College of Technology",
    available: true,
    note: "Active",
  },
  {
    code: "FedPoly Ado",
    label: "Federal Polytechnic, Ado-Ekiti",
    available: true,
    note: "Active",
  },
  {
    code: "Poly Ibadan",
    label: "The Polytechnic, Ibadan",
    available: true,
    note: "Active",
  },
] as const;

export interface SponsoredAdCampaignRecord {
  id: string;
  advertiser_id: string;
  business_id: string | null;
  ad_format:
    | "sponsored_post"
    | "featured_business"
    | "promotional_video"
    | "campus_campaign"
    | "event_promotion";
  title: string;
  brand_name: string | null;
  caption: string | null;
  campaign_plan_id: SponsoredAdCampaignId | null;
  duration_days: number;
  media_url: string | null;
  media_type: "none" | "image" | "video";
  media_storage_path: string | null;
  destination_type: SponsoredAdDestinationType;
  destination_url: string | null;
  cta_label: string;
  post_id: string | null;
  payment_reference: string | null;
  payment_status: "pending" | "paid" | "failed";
  target_campuses: string[];
  budget: number;
  currency: string;
  impressions_count: number;
  clicks_count: number;
  engagements_count: number;
  status: SponsoredAdStatus;
  starts_at: string | null;
  ends_at: string | null;
  paused_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  payment?: {
    reference: string;
    status: string;
    channel: string | null;
    paid_at: string | null;
    created_at: string;
    amount: number;
    currency: string;
  } | null;
}
