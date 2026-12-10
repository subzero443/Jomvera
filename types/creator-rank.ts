import { PillarCategory, SubscriptionTier } from "./database";

export type CreatorDiscoveryBucket = "top" | "rising" | "trending";

export interface CreatorFactorContribution {
  key:
    | "normalized_engagement"
    | "follower_growth"
    | "profile_engagement"
    | "posting_consistency"
    | "content_originality";
  label: string;
  weight: number;
  score: number; // 0..100
  weightedPoints: number;
  explanation: string;
}

export interface CreatorIntegrityReport {
  multiplier: number; // 0.35..1.0
  status: "healthy" | "review" | "penalized";
  flags: string[];
  excludedSelfInteractions: number;
  deduplicatedRepeatedInteractions: number;
}

export interface RankedCreator {
  creatorId: string;
  handle: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  campus: string;
  primaryCategory: PillarCategory;
  isVerified: boolean;
  subscriptionTier: SubscriptionTier;
  followersCount: number;
  followingCount: number;
  postsCount30d: number;
  newFollowers7d: number;
  newFollowers30d: number;
  profileVisits14d: number;
  engagementRatePct: number;
  rankPosition: number;
  campusRankPosition: number;
  overallScore: number;
  risingScore: number;
  trendingScore: number;
  factors: CreatorFactorContribution[];
  integrity: CreatorIntegrityReport;
  isFollowing?: boolean;
}

export interface CreatorTrendPoint {
  date: string;
  label: string;
  overallScore: number;
  engagementActions: number;
  profileVisits: number;
  newFollowers: number;
}

export interface CreatorBoostPlacement {
  id: string;
  creatorId: string;
  handle: string;
  fullName: string;
  avatarUrl: string | null;
  campus: string;
  primaryCategory: PillarCategory;
  isVerified: boolean;
  headline: string;
  pitch: string;
  targetCampuses: string[];
  targetCategories: PillarCategory[];
  budgetNgn: number;
  dailyImpressionCap: number;
  maxImpressionsPerViewer24h: number;
  impressionsCount: number;
  profileVisitsCount: number;
  followsGeneratedCount: number;
  status: "active" | "paused" | "completed" | "pending_payment";
  startsAt: string;
  endsAt: string;
  isSponsored: true;
}

export interface CreatorRankDiscoveryResponse {
  topCreators: RankedCreator[];
  risingCreators: RankedCreator[];
  trendingCreators: RankedCreator[];
  sponsoredBoosts: CreatorBoostPlacement[];
  availableCampuses: string[];
  computedAt: string;
  source: "supabase" | "preview_fallback";
  schemaNotice?: string;
}

export interface CreatorDashboardResponse {
  creator: RankedCreator;
  totalRankedCreators: number;
  totalCampusCreators: number;
  trends: CreatorTrendPoint[];
  verifiedOpportunities: {
    id: string;
    title: string;
    reward: string;
    eligibility: string;
    unlocked: boolean;
  }[];
  activeBoosts: CreatorBoostPlacement[];
  source: "supabase" | "preview_fallback";
  schemaNotice?: string;
}
