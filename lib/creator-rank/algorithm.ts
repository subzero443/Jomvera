import { PillarCategory, SubscriptionTier } from "@/types/database";
import {
  CreatorFactorContribution,
  CreatorIntegrityReport,
  RankedCreator,
} from "@/types/creator-rank";

/**
 * Jomvera CreatorRank — Phase 1 Rule-Based Server-Side Algorithm
 *
 * Design principles:
 * 1. Strictly server-side: scores are never trusted from client payloads.
 * 2. Fair to emerging creators: engagement is normalised by sublinear follower scaling (followers^0.65).
 * 3. Recency matters: exponential half-life time decay (7d overall, 2.5d trending).
 * 4. Anti-manipulation: excludes self-interactions, deduplicates repeated likes/comments/reposts
 *    from the same user per post, detects actor-concentration anomalies, burst spam, and duplicate text.
 * 5. Subscription neutrality: Jomvera Verified / paid plans NEVER add bonus points to organic rank.
 */

export const CREATOR_RANK_WEIGHTS = {
  normalizedEngagement: 0.35,
  followerGrowth: 0.2,
  profileEngagement: 0.15,
  postingConsistency: 0.15,
  contentOriginality: 0.15,
} as const;

export const INTERACTION_WEIGHTS = {
  like: 1.0,
  comment: 3.0,
  repost: 4.0,
} as const;

export const TIME_DECAY_HALF_LIFE_DAYS = {
  overall: 7.0,
  trending: 2.5,
} as const;

export interface RawCreatorProfile {
  id: string;
  handle: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  campus: string;
  isVerified: boolean;
  subscriptionTier: SubscriptionTier;
  followersCount: number;
  followingCount: number;
  createdAt: string;
}

export interface RawCreatorPost {
  id: string;
  authorId: string;
  pillar: PillarCategory;
  content: string;
  hasMedia: boolean;
  isRepostOnly?: boolean;
  createdAt: string;
}

export interface RawInteractionEvent {
  postId: string;
  creatorId: string;
  actorId: string;
  type: "like" | "comment" | "repost";
  createdAt: string;
}

export interface RawFollowEvent {
  followerId: string;
  followingId: string;
  createdAt: string;
}

export interface RawProfileVisitEvent {
  creatorId: string;
  visitorKey: string;
  visitDay: string; // YYYY-MM-DD
  createdAt: string;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function timeDecayMultiplier(ageDays: number, halfLifeDays: number): number {
  const safeAge = Math.max(0, ageDays);
  return Math.exp((-Math.LN2 * safeAge) / halfLifeDays);
}

function normalizeCaptionForOriginality(text: string): string {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function resolvePrimaryCategory(posts: RawCreatorPost[]): PillarCategory {
  if (posts.length === 0) return "entertainment";
  const counts = new Map<PillarCategory, number>();
  for (const post of posts) {
    counts.set(post.pillar, (counts.get(post.pillar) || 0) + 1);
  }
  let best: PillarCategory = "entertainment";
  let bestCount = -1;
  for (const [pillar, count] of counts.entries()) {
    if (count > bestCount) {
      best = pillar;
      bestCount = count;
    }
  }
  return best;
}

export interface ComputeCreatorRankInput {
  profiles: RawCreatorProfile[];
  posts: RawCreatorPost[];
  interactions: RawInteractionEvent[];
  follows: RawFollowEvent[];
  visits: RawProfileVisitEvent[];
  nowMs?: number;
}

export function computeCreatorRanks(
  input: ComputeCreatorRankInput
): RankedCreator[] {
  const nowMs = input.nowMs ?? Date.now();
  const msPerDay = 1000 * 60 * 60 * 24;

  // Group datasets by creatorId for O(N) processing
  const postsByCreator = new Map<string, RawCreatorPost[]>();
  const postCreatedMap = new Map<string, number>();

  for (const post of input.posts) {
    const createdMs = new Date(post.createdAt).getTime();
    postCreatedMap.set(post.id, Number.isFinite(createdMs) ? createdMs : nowMs);
    const list = postsByCreator.get(post.authorId) || [];
    list.push(post);
    postsByCreator.set(post.authorId, list);
  }

  const interactionsByCreator = new Map<string, RawInteractionEvent[]>();
  for (const evt of input.interactions) {
    const list = interactionsByCreator.get(evt.creatorId) || [];
    list.push(evt);
    interactionsByCreator.set(evt.creatorId, list);
  }

  const followsByCreator = new Map<string, RawFollowEvent[]>();
  for (const flw of input.follows) {
    if (flw.followerId === flw.followingId) continue;
    const list = followsByCreator.get(flw.followingId) || [];
    list.push(flw);
    followsByCreator.set(flw.followingId, list);
  }

  const visitsByCreator = new Map<string, RawProfileVisitEvent[]>();
  for (const visit of input.visits) {
    const list = visitsByCreator.get(visit.creatorId) || [];
    list.push(visit);
    visitsByCreator.set(visit.creatorId, list);
  }

  const scored: RankedCreator[] = input.profiles.map((profile) => {
    const creatorPosts = postsByCreator.get(profile.id) || [];
    const recentPosts30d = creatorPosts.filter(
      (p) => (nowMs - (postCreatedMap.get(p.id) || nowMs)) / msPerDay <= 30
    );
    const recentPosts14d = recentPosts30d.filter(
      (p) => (nowMs - (postCreatedMap.get(p.id) || nowMs)) / msPerDay <= 14
    );

    // 1. Engagement deduplication & integrity filtering
    const rawEvents = interactionsByCreator.get(profile.id) || [];
    const seenPerPostActorType = new Set<string>();
    const actorInteractionCounts = new Map<string, number>();

    let excludedSelfInteractions = 0;
    let deduplicatedRepeatedInteractions = 0;
    let genuineWeightedOverall = 0;
    let genuineWeightedTrending = 0;
    let genuineRawInteractions30d = 0;

    for (const evt of rawEvents) {
      if (evt.actorId === profile.id) {
        excludedSelfInteractions += 1;
        continue;
      }

      // Cap repeated actions of the same type by the same user on the same post to 1
      const dedupeKey = `${evt.postId}:${evt.actorId}:${evt.type}`;
      if (seenPerPostActorType.has(dedupeKey)) {
        deduplicatedRepeatedInteractions += 1;
        continue;
      }
      seenPerPostActorType.add(dedupeKey);

      const evtMs = new Date(evt.createdAt).getTime();
      const ageDays = Math.max(
        0,
        (nowMs - (Number.isFinite(evtMs) ? evtMs : nowMs)) / msPerDay
      );
      if (ageDays > 30) continue;

      genuineRawInteractions30d += 1;
      actorInteractionCounts.set(
        evt.actorId,
        (actorInteractionCounts.get(evt.actorId) || 0) + 1
      );

      const baseWeight = INTERACTION_WEIGHTS[evt.type];
      genuineWeightedOverall +=
        baseWeight *
        timeDecayMultiplier(ageDays, TIME_DECAY_HALF_LIFE_DAYS.overall);
      genuineWeightedTrending +=
        baseWeight *
        timeDecayMultiplier(ageDays, TIME_DECAY_HALF_LIFE_DAYS.trending);
    }

    // Audience normalisation (sublinear exponent 0.65 prevents mega-account dominance)
    const effectiveAudienceBase = Math.pow(
      Math.max(profile.followersCount, 25),
      0.65
    );
    const normalizedEngagementScore = clamp(
      (genuineWeightedOverall / effectiveAudienceBase) * 14.5
    );
    const trendingVelocityScore = clamp(
      (genuineWeightedTrending / effectiveAudienceBase) * 26.0
    );

    const engagementRatePct =
      profile.followersCount > 0
        ? round2(
            Math.min(
              100,
              (genuineRawInteractions30d / Math.max(profile.followersCount, 1)) *
                100
            )
          )
        : 0;

    // 2. Follower Growth (7d & 30d)
    const creatorFollows = followsByCreator.get(profile.id) || [];
    let newFollowers7d = 0;
    let newFollowers14d = 0;
    let newFollowers30d = 0;

    for (const f of creatorFollows) {
      const fMs = new Date(f.createdAt).getTime();
      const ageDays = Math.max(
        0,
        (nowMs - (Number.isFinite(fMs) ? fMs : nowMs)) / msPerDay
      );
      if (ageDays <= 7) newFollowers7d += 1;
      if (ageDays <= 14) newFollowers14d += 1;
      if (ageDays <= 30) newFollowers30d += 1;
    }

    const growthBase = Math.pow(Math.max(profile.followersCount - newFollowers30d, 20), 0.65);
    const followerGrowthScore = clamp(
      ((newFollowers7d * 2.2 + newFollowers30d * 0.7) / growthBase) * 28
    );

    // 3. Profile Engagement (deduplicated daily visits + conversion rate)
    const creatorVisits = visitsByCreator.get(profile.id) || [];
    const uniqueVisits14d = new Set<string>();
    for (const v of creatorVisits) {
      if (v.visitorKey === profile.id) continue;
      const vMs = new Date(v.createdAt).getTime();
      const ageDays = Math.max(
        0,
        (nowMs - (Number.isFinite(vMs) ? vMs : nowMs)) / msPerDay
      );
      if (ageDays <= 14) {
        uniqueVisits14d.add(`${v.visitorKey}:${v.visitDay}`);
      }
    }

    const profileVisits14d = uniqueVisits14d.size;
    const visitConversion =
      profileVisits14d > 0
        ? Math.min(1, newFollowers14d / profileVisits14d)
        : 0;
    const visitNorm = clamp((profileVisits14d / effectiveAudienceBase) * 18);
    const profileEngagementScore = clamp(
      visitNorm * 0.7 + visitConversion * 100 * 0.3
    );

    // 4. Posting Consistency (distinct active days in last 14 days; spam bursts don't boost)
    const activeDays14d = new Set<string>();
    const hourlyPostBuckets = new Map<string, number>();
    let burstSpamDetected = false;

    for (const post of recentPosts14d) {
      const d = new Date(post.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      activeDays14d.add(d.toISOString().slice(0, 10));
      const hourBucket = d.toISOString().slice(0, 13);
      const countInHour = (hourlyPostBuckets.get(hourBucket) || 0) + 1;
      hourlyPostBuckets.set(hourBucket, countInHour);
      if (countInHour > 6) {
        burstSpamDetected = true;
      }
    }

    // Sweet spot: 7+ distinct active days out of 14 earns full consistency score
    let consistencyScore = clamp((activeDays14d.size / 7) * 100);
    if (burstSpamDetected) {
      consistencyScore = Math.min(consistencyScore, 45);
    }

    // 5. Content Originality (rule-based: non-duplicate captions + media richness + substance)
    let originalityScore = 0;
    let duplicateContentDetected = false;

    if (recentPosts30d.length > 0) {
      const normalizedCaptions = recentPosts30d.map((p) =>
        normalizeCaptionForOriginality(p.content)
      );
      const uniqueCaptions = new Set(normalizedCaptions.filter(Boolean));
      const uniquenessRatio =
        uniqueCaptions.size / Math.max(recentPosts30d.length, 1);

      const originalRatio =
        recentPosts30d.filter((p) => !p.isRepostOnly).length /
        recentPosts30d.length;
      const mediaRatio =
        recentPosts30d.filter((p) => p.hasMedia).length / recentPosts30d.length;
      const substantiveRatio =
        recentPosts30d.filter((p) => p.content.trim().length >= 35).length /
        recentPosts30d.length;

      if (recentPosts30d.length >= 4 && uniquenessRatio < 0.6) {
        duplicateContentDetected = true;
      }

      originalityScore = clamp(
        uniquenessRatio * 45 +
          originalRatio * 25 +
          mediaRatio * 15 +
          substantiveRatio * 15
      );
    }

    // 6. Integrity & Anti-Manipulation Checks
    const flags: string[] = [];
    let integrityMultiplier = 1.0;

    if (genuineRawInteractions30d >= 10) {
      const sortedActors = Array.from(actorInteractionCounts.values()).sort(
        (a, b) => b - a
      );
      const top3Sum = sortedActors.slice(0, 3).reduce((acc, n) => acc + n, 0);
      const concentrationRatio = top3Sum / genuineRawInteractions30d;
      if (concentrationRatio > 0.65 && actorInteractionCounts.size < 6) {
        flags.push("Suspicious engagement concentration from very few accounts");
        integrityMultiplier *= 0.65;
      }
    }

    if (burstSpamDetected) {
      flags.push("Burst posting pattern detected (>6 posts/hour)");
      integrityMultiplier *= 0.85;
    }

    if (duplicateContentDetected) {
      flags.push("Repeated near-identical captions detected");
      integrityMultiplier *= 0.75;
    }

    if (excludedSelfInteractions >= 5) {
      flags.push("Repeated self-engagement attempts automatically excluded");
    }

    integrityMultiplier = round2(Math.max(0.35, integrityMultiplier));

    const integrity: CreatorIntegrityReport = {
      multiplier: integrityMultiplier,
      status:
        integrityMultiplier < 0.75
          ? "penalized"
          : flags.length > 0
          ? "review"
          : "healthy",
      flags,
      excludedSelfInteractions,
      deduplicatedRepeatedInteractions,
    };

    // 7. Weighted Organic Overall Score (explicitly independent of paid subscription!)
    const factors: CreatorFactorContribution[] = [
      {
        key: "normalized_engagement",
        label: "Normalised Engagement",
        weight: CREATOR_RANK_WEIGHTS.normalizedEngagement,
        score: round2(normalizedEngagementScore),
        weightedPoints: round2(
          normalizedEngagementScore * CREATOR_RANK_WEIGHTS.normalizedEngagement
        ),
        explanation: `${genuineRawInteractions30d} unique weighted interactions (likes, comments, reposts) with 7-day time decay and fair audience-size normalisation.`,
      },
      {
        key: "follower_growth",
        label: "Follower Growth",
        weight: CREATOR_RANK_WEIGHTS.followerGrowth,
        score: round2(followerGrowthScore),
        weightedPoints: round2(
          followerGrowthScore * CREATOR_RANK_WEIGHTS.followerGrowth
        ),
        explanation: `+${newFollowers7d} new followers this week (+${newFollowers30d} in 30 days) relative to existing audience size.`,
      },
      {
        key: "profile_engagement",
        label: "Profile Engagement",
        weight: CREATOR_RANK_WEIGHTS.profileEngagement,
        score: round2(profileEngagementScore),
        weightedPoints: round2(
          profileEngagementScore * CREATOR_RANK_WEIGHTS.profileEngagement
        ),
        explanation: `${profileVisits14d} deduplicated profile visits in the last 14 days (${Math.round(visitConversion * 100)}% visit-to-follow conversion).`,
      },
      {
        key: "posting_consistency",
        label: "Posting Consistency",
        weight: CREATOR_RANK_WEIGHTS.postingConsistency,
        score: round2(consistencyScore),
        weightedPoints: round2(
          consistencyScore * CREATOR_RANK_WEIGHTS.postingConsistency
        ),
        explanation: `Published across ${activeDays14d.size} distinct active days in the last 14 days.`,
      },
      {
        key: "content_originality",
        label: "Content Originality",
        weight: CREATOR_RANK_WEIGHTS.contentOriginality,
        score: round2(originalityScore),
        weightedPoints: round2(
          originalityScore * CREATOR_RANK_WEIGHTS.contentOriginality
        ),
        explanation: `Scored from caption uniqueness, original media share, and substantive posts across ${recentPosts30d.length} recent posts.`,
      },
    ];

    const rawOverall = factors.reduce((sum, f) => sum + f.weightedPoints, 0);
    const overallScore = round2(clamp(rawOverall * integrityMultiplier));

    // Rising Score: explicitly favours emerging creators with strong momentum
    const emergingFactor =
      profile.followersCount <= 2500
        ? 1.15
        : profile.followersCount <= 8000
        ? 1.0
        : 0.72;
    const risingScore = round2(
      clamp(
        (followerGrowthScore * 0.45 +
          normalizedEngagementScore * 0.35 +
          originalityScore * 0.2) *
          emergingFactor *
          integrityMultiplier
      )
    );

    // Trending Score: short-horizon velocity (2.5d half-life + weekly surge)
    const trendingScore = round2(
      clamp(
        (trendingVelocityScore * 0.55 +
          followerGrowthScore * 0.3 +
          profileEngagementScore * 0.15) *
          integrityMultiplier
      )
    );

    return {
      creatorId: profile.id,
      handle: profile.handle,
      fullName: profile.fullName,
      avatarUrl: profile.avatarUrl,
      bio: profile.bio,
      campus: profile.campus || "Pan-African Hub",
      primaryCategory: resolvePrimaryCategory(recentPosts30d),
      isVerified: profile.isVerified,
      subscriptionTier: profile.subscriptionTier,
      followersCount: profile.followersCount,
      followingCount: profile.followingCount,
      postsCount30d: recentPosts30d.length,
      newFollowers7d,
      newFollowers30d,
      profileVisits14d,
      engagementRatePct,
      rankPosition: 0,
      campusRankPosition: 0,
      overallScore,
      risingScore,
      trendingScore,
      factors,
      integrity,
    };
  });

  // Assign deterministic global and per-campus ranks
  scored.sort((a, b) => {
    if (b.overallScore !== a.overallScore) {
      return b.overallScore - a.overallScore;
    }
    return b.trendingScore - a.trendingScore;
  });

  const campusCounters = new Map<string, number>();
  scored.forEach((creator, idx) => {
    creator.rankPosition = idx + 1;
    const campusKey = creator.campus.toLowerCase();
    const nextCampusRank = (campusCounters.get(campusKey) || 0) + 1;
    campusCounters.set(campusKey, nextCampusRank);
    creator.campusRankPosition = nextCampusRank;
  });

  return scored;
}
