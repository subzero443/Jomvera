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
    name: "Jomvera Creator Pro",
    amount: 3500,
    currency: "NGN",
    benefits:
      "Premium creator tools, verified yellow badge, content & monetisation analytics, and exclusive creator benefits",
  },
  BUSINESS: {
    name: "Business Profile",
    amount: 5000,
    currency: "NGN",
    benefits:
      "Turn your normal account into a Verified Business Profile — square brand avatar, royal blue business badge, business category label, and campus advertising tools",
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
  "PROMO_3_DAYS",
  "PROMO_7_DAYS",
  "PROMO_14_DAYS",
  "PROMO_30_DAYS",
] as const;

export const SPONSORED_AD_CAMPAIGNS: Record<
  SponsoredAdCampaignId,
  SponsoredAdCampaignPlan
> = {
  PROMO_3_DAYS: {
    id: "PROMO_3_DAYS",
    label: "3-day promotion",
    durationDays: 3,
    amount: 3000,
    currency: "NGN",
    summary:
      "Quick flash campaign for campus events, weekend drops, and student offers.",
  },
  PROMO_7_DAYS: {
    id: "PROMO_7_DAYS",
    label: "7-day promotion",
    durationDays: 7,
    amount: 5000,
    currency: "NGN",
    summary:
      "Full-week sponsored placement promoting your product or service to students.",
  },
  PROMO_14_DAYS: {
    id: "PROMO_14_DAYS",
    label: "14-day promotion",
    durationDays: 14,
    amount: 9000,
    currency: "NGN",
    summary:
      "Two weeks of sustained campus feed and Discover visibility for growing brands.",
  },
  PROMO_30_DAYS: {
    id: "PROMO_30_DAYS",
    label: "30-day promotion",
    durationDays: 30,
    amount: 15000,
    currency: "NGN",
    summary:
      "Full-month campus brand promotion across student feeds, events, and Discover.",
  },
};

export type SponsoredAdDestinationType = "website" | "whatsapp" | "contact";

export type SponsoredAdStatus =
  | "draft"
  | "pending_payment"
  | "pending_review"
  | "active"
  | "paused"
  | "completed"
  | "cancelled";

export const SPONSORED_AD_CAMPUSES = [
  {
    code: "FUTA",
    label: "FUTA (Federal University of Technology, Akure)",
    available: true,
    note: "Initial launch campus",
  },
  {
    code: "UNILAG",
    label: "UNILAG (University of Lagos)",
    available: false,
    note: "Opening next",
  },
  {
    code: "FUOYE",
    label: "FUOYE (Federal University Oye-Ekiti)",
    available: false,
    note: "Opening next",
  },
  {
    code: "OAU",
    label: "OAU (Obafemi Awolowo University)",
    available: false,
    note: "Opening next",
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
