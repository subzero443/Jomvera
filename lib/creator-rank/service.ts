import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isPaidSubscriptionTier } from "@/lib/subscriptions";
import { PillarCategory, SubscriptionTier } from "@/types/database";
import {
  CreatorBoostPlacement,
  CreatorDashboardResponse,
  CreatorRankDiscoveryResponse,
  CreatorTrendPoint,
  RankedCreator,
} from "@/types/creator-rank";
import {
  computeCreatorRanks,
  RawCreatorPost,
  RawCreatorProfile,
  RawFollowEvent,
  RawInteractionEvent,
  RawProfileVisitEvent,
} from "./algorithm";

const VERIFIED_DISCOVERY_OPPORTUNITIES = [
  {
    id: "v-opp-1",
    title: "Campus Spotlight Feature (Verified Creators Queue)",
    reward: "Featured editorial rotation across 10+ campuses",
    eligibility: "Active Jomvera Verified status + Healthy Integrity Score",
  },
  {
    id: "v-opp-2",
    title: "Paid Brand Bounty Fast-Track (₦10k–₦150k per video)",
    reward: "Priority brand review on fashion, fintech & telco briefs",
    eligibility: "Jomvera Verified + 60%+ Content Originality score",
  },
  {
    id: "v-opp-3",
    title: "Campus Creator Summit & Founder Mixer Invite",
    reward: "VIP press & creator pass in Lagos, Accra & Nairobi",
    eligibility: "Top 25 Campus CreatorRank + Jomvera Verified",
  },
];

function getServerSupabase() {
  try {
    return { client: createAdminClient(), isAdmin: true };
  } catch {
    return { client: null, isAdmin: false };
  }
}

function buildFallbackDataset(nowMs: number) {
  const daysAgo = (days: number) =>
    new Date(nowMs - days * 24 * 60 * 60 * 1000).toISOString();

  const profiles: RawCreatorProfile[] = [
    {
      id: "cr-tobi",
      handle: "tobi_unilag",
      fullName: "Tobi Adeyemi",
      avatarUrl:
        "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
      bio: "UNILAG CS & Campus Comedy Plug. Posting hostel memes and remote SWE tips.",
      campus: "UNILAG",
      isVerified: true,
      subscriptionTier: "CREATOR_PRO",
      followersCount: 1840,
      followingCount: 220,
      createdAt: daysAgo(140),
    },
    {
      id: "cr-amara",
      handle: "amara_designs",
      fullName: "Amara Nwosu",
      avatarUrl:
        "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=200&q=80",
      bio: "Brand & Motion Designer at UNN sharing portfolio breakdowns and paid design briefs.",
      campus: "UNN",
      isVerified: true,
      subscriptionTier: "BUSINESS",
      followersCount: 920,
      followingCount: 165,
      createdAt: daysAgo(95),
    },
    {
      id: "cr-kwame",
      handle: "kwame_legon",
      fullName: "Kwame Mensah",
      avatarUrl:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
      bio: "University of Ghana startup builder & scholarship breakdowns.",
      campus: "Univ. of Ghana",
      isVerified: false,
      subscriptionTier: "STANDARD",
      followersCount: 410,
      followingCount: 180,
      createdAt: daysAgo(38),
    },
    {
      id: "cr-chika",
      handle: "chika_tech",
      fullName: "Chika Okafor",
      avatarUrl:
        "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80",
      bio: "OAU Engineering student curating $500+ remote internships and free cloud certs.",
      campus: "OAU",
      isVerified: true,
      subscriptionTier: "CREATOR_PRO",
      followersCount: 640,
      followingCount: 140,
      createdAt: daysAgo(62),
    },
    {
      id: "cr-sadiq",
      handle: "sadiq_reels",
      fullName: "Sadiq Ibrahim",
      avatarUrl:
        "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
      bio: "ABU Zaria street interviews, campus fashion, and hostel comedy skits.",
      campus: "ABU Zaria",
      isVerified: false,
      subscriptionTier: "STANDARD",
      followersCount: 280,
      followingCount: 112,
      createdAt: daysAgo(24),
    },
  ];

  const posts: RawCreatorPost[] = [
    { id: "fp-1", authorId: "cr-tobi", pillar: "entertainment", content: "Exam week survival guide: 5 funny things every UNILAG student does at 2am.", hasMedia: true, createdAt: daysAgo(1) },
    { id: "fp-2", authorId: "cr-tobi", pillar: "entertainment", content: "When the lecturer says chapter 1 is simple and it has 140 pages.", hasMedia: false, createdAt: daysAgo(3) },
    { id: "fp-3", authorId: "cr-tobi", pillar: "careers", content: "How I passed my first $500/month remote frontend engineering interview.", hasMedia: true, createdAt: daysAgo(5) },
    { id: "fp-4", authorId: "cr-tobi", pillar: "entertainment", content: "Hostel jollof ranking across Lagos campuses this semester.", hasMedia: true, createdAt: daysAgo(8) },
    { id: "fp-5", authorId: "cr-tobi", pillar: "entertainment", content: "Quick behind-the-scenes of filming skits on a budget phone.", hasMedia: true, createdAt: daysAgo(11) },

    { id: "fp-6", authorId: "cr-amara", pillar: "earnings", content: "3-slide brand identity breakdown that won a ₦500k monthly design retainer.", hasMedia: true, createdAt: daysAgo(1) },
    { id: "fp-7", authorId: "cr-amara", pillar: "earnings", content: "Pricing guide for student graphic designers working with startups.", hasMedia: true, createdAt: daysAgo(2) },
    { id: "fp-8", authorId: "cr-amara", pillar: "education", content: "Free Figma component library template for campus student clubs.", hasMedia: true, createdAt: daysAgo(4) },
    { id: "fp-9", authorId: "cr-amara", pillar: "earnings", content: "Before and after packaging redesign for a campus snack brand.", hasMedia: true, createdAt: daysAgo(6) },
    { id: "fp-10", authorId: "cr-amara", pillar: "earnings", content: "How to send cold portfolio pitches without sounding robotic.", hasMedia: false, createdAt: daysAgo(9) },
    { id: "fp-11", authorId: "cr-amara", pillar: "earnings", content: "Weekly typography teardown: why contrast makes posters convert.", hasMedia: true, createdAt: daysAgo(12) },

    { id: "fp-12", authorId: "cr-kwame", pillar: "education", content: "Step-by-step checklist for fully funded Canadian scholarships closing this month.", hasMedia: true, createdAt: daysAgo(0.5) },
    { id: "fp-13", authorId: "cr-kwame", pillar: "careers", content: "60-second pitch deck template that got us shortlisted for ₦2M startup prizes.", hasMedia: true, createdAt: daysAgo(2) },
    { id: "fp-14", authorId: "cr-kwame", pillar: "education", content: "How to ask professors for strong international exchange reference letters.", hasMedia: false, createdAt: daysAgo(4) },
    { id: "fp-15", authorId: "cr-kwame", pillar: "careers", content: "Legon student founders meetup recap and key investor takeaways.", hasMedia: true, createdAt: daysAgo(7) },

    { id: "fp-16", authorId: "cr-chika", pillar: "careers", content: "List of 7 remote internships paying $500+ currently open to African students.", hasMedia: true, createdAt: daysAgo(1) },
    { id: "fp-17", authorId: "cr-chika", pillar: "education", content: "How I claimed a 100% free cloud certification voucher as a 300L student.", hasMedia: true, createdAt: daysAgo(3) },
    { id: "fp-18", authorId: "cr-chika", pillar: "careers", content: "GitHub README mistakes that cost students remote tech interviews.", hasMedia: false, createdAt: daysAgo(6) },
    { id: "fp-19", authorId: "cr-chika", pillar: "careers", content: "Live CV critique highlights from last Saturday's campus session.", hasMedia: true, createdAt: daysAgo(10) },

    { id: "fp-20", authorId: "cr-sadiq", pillar: "entertainment", content: "ABU Zaria campus street-style interviews: rating freshers outfits 1–10.", hasMedia: true, createdAt: daysAgo(0.4) },
    { id: "fp-21", authorId: "cr-sadiq", pillar: "entertainment", content: "Asking engineering students to explain love in physics formulas.", hasMedia: true, createdAt: daysAgo(2) },
    { id: "fp-22", authorId: "cr-sadiq", pillar: "entertainment", content: "Hostel morning rush POV before an 8am attendance lecture.", hasMedia: true, createdAt: daysAgo(5) },
  ];

  const interactions: RawInteractionEvent[] = [];
  const addBurst = (
    postId: string,
    creatorId: string,
    likes: number,
    comments: number,
    reposts: number,
    ageDays: number
  ) => {
    for (let i = 0; i < likes; i++) {
      interactions.push({
        postId,
        creatorId,
        actorId: `fan-like-${postId}-${i}`,
        type: "like",
        createdAt: daysAgo(ageDays),
      });
    }
    for (let i = 0; i < comments; i++) {
      interactions.push({
        postId,
        creatorId,
        actorId: `fan-comm-${postId}-${i}`,
        type: "comment",
        createdAt: daysAgo(ageDays),
      });
    }
    for (let i = 0; i < reposts; i++) {
      interactions.push({
        postId,
        creatorId,
        actorId: `fan-rep-${postId}-${i}`,
        type: "repost",
        createdAt: daysAgo(ageDays),
      });
    }
  };

  addBurst("fp-1", "cr-tobi", 95, 22, 18, 1);
  addBurst("fp-2", "cr-tobi", 60, 14, 9, 3);
  addBurst("fp-3", "cr-tobi", 82, 19, 21, 5);
  addBurst("fp-6", "cr-amara", 88, 24, 20, 1);
  addBurst("fp-7", "cr-amara", 64, 16, 15, 2);
  addBurst("fp-8", "cr-amara", 54, 12, 14, 4);
  addBurst("fp-12", "cr-kwame", 72, 19, 25, 0.5);
  addBurst("fp-13", "cr-kwame", 48, 14, 16, 2);
  addBurst("fp-16", "cr-chika", 76, 18, 24, 1);
  addBurst("fp-17", "cr-chika", 52, 11, 14, 3);
  addBurst("fp-20", "cr-sadiq", 66, 21, 17, 0.4);
  addBurst("fp-21", "cr-sadiq", 45, 13, 11, 2);

  const follows: RawFollowEvent[] = [];
  const addFollows = (creatorId: string, count7d: number, count30d: number) => {
    for (let i = 0; i < count7d; i++) {
      follows.push({
        followerId: `flw-7-${creatorId}-${i}`,
        followingId: creatorId,
        createdAt: daysAgo((i % 6) + 0.5),
      });
    }
    for (let i = 0; i < count30d; i++) {
      follows.push({
        followerId: `flw-30-${creatorId}-${i}`,
        followingId: creatorId,
        createdAt: daysAgo(8 + (i % 20)),
      });
    }
  };

  addFollows("cr-tobi", 68, 110);
  addFollows("cr-amara", 62, 95);
  addFollows("cr-kwame", 54, 65);
  addFollows("cr-chika", 46, 72);
  addFollows("cr-sadiq", 49, 44);

  const visits: RawProfileVisitEvent[] = [];
  const addVisits = (creatorId: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const dayOffset = i % 13;
      const iso = daysAgo(dayOffset);
      visits.push({
        creatorId,
        visitorKey: `vis-${creatorId}-${i}`,
        visitDay: iso.slice(0, 10),
        createdAt: iso,
      });
    }
  };

  addVisits("cr-tobi", 210);
  addVisits("cr-amara", 185);
  addVisits("cr-kwame", 142);
  addVisits("cr-chika", 136);
  addVisits("cr-sadiq", 118);

  const boosts: CreatorBoostPlacement[] = [
    {
      id: "boost-preview-1",
      creatorId: "cr-amara",
      handle: "amara_designs",
      fullName: "Amara Nwosu",
      avatarUrl: profiles[1].avatarUrl,
      campus: "UNN",
      primaryCategory: "earnings",
      isVerified: true,
      headline: "Free Student Brand Kit Breakdown + Live Portfolio Reviews",
      pitch:
        "Follow @amara_designs for weekly Figma templates and real ₦500k+ design contract case studies.",
      targetCampuses: ["UNILAG", "UNN", "OAU"],
      targetCategories: ["earnings", "education"],
      budgetNgn: 15000,
      dailyImpressionCap: 2000,
      maxImpressionsPerViewer24h: 2,
      impressionsCount: 1420,
      profileVisitsCount: 238,
      followsGeneratedCount: 64,
      status: "active",
      startsAt: daysAgo(2),
      endsAt: new Date(nowMs + 5 * 24 * 60 * 60 * 1000).toISOString(),
      isSponsored: true,
    },
  ];

  return { profiles, posts, interactions, follows, visits, boosts };
}

function buildTrendsForCreator(
  creatorId: string,
  baseScore: number,
  interactions: RawInteractionEvent[],
  follows: RawFollowEvent[],
  visits: RawProfileVisitEvent[],
  nowMs: number
): CreatorTrendPoint[] {
  const points: CreatorTrendPoint[] = [];
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(nowMs - offset * 24 * 60 * 60 * 1000);
    const dayKey = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    const dayInteractions = interactions.filter(
      (e) =>
        e.creatorId === creatorId &&
        e.actorId !== creatorId &&
        e.createdAt.slice(0, 10) === dayKey
    ).length;

    const dayFollows = follows.filter(
      (f) => f.followingId === creatorId && f.createdAt.slice(0, 10) === dayKey
    ).length;

    const dayVisits = new Set(
      visits
        .filter((v) => v.creatorId === creatorId && v.visitDay === dayKey)
        .map((v) => v.visitorKey)
    ).size;

    const dayScore = Math.max(
      10,
      Math.min(
        100,
        Math.round(
          (baseScore * (0.86 + ((13 - offset) / 13) * 0.14) +
            Math.min(6, dayInteractions * 0.15)) *
            10
        ) / 10
      )
    );

    points.push({
      date: dayKey,
      label,
      overallScore: dayScore,
      engagementActions: dayInteractions,
      profileVisits: dayVisits,
      newFollowers: dayFollows,
    });
  }
  return points;
}

export async function loadCreatorRankDataset(viewerId?: string | null) {
  const nowMs = Date.now();
  const since30d = new Date(nowMs - 30 * 24 * 60 * 60 * 1000).toISOString();
  const since14d = new Date(nowMs - 14 * 24 * 60 * 60 * 1000).toISOString();
  const since24h = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();

  const { client: adminClient } = getServerSupabase();
  const supabase = adminClient ?? (await createClient());

  try {
    const { data: dbProfiles, error: profilesError } = await supabase
      .from("profiles")
      .select(
        "id, handle, full_name, avatar_url, bio, campus, is_verified, subscription_tier, followers_count, following_count, created_at, is_private, status, deleted_at"
      )
      .eq("status", "active")
      .is("deleted_at", null)
      .order("followers_count", { ascending: false })
      .limit(120);

    if (profilesError || !dbProfiles || dbProfiles.length === 0) {
      const fb = buildFallbackDataset(nowMs);
      const ranked = computeCreatorRanks({
        profiles: fb.profiles,
        posts: fb.posts,
        interactions: fb.interactions,
        follows: fb.follows,
        visits: fb.visits,
        nowMs,
      });
      return {
        ranked,
        sponsoredBoosts: fb.boosts,
        interactions: fb.interactions,
        follows: fb.follows,
        visits: fb.visits,
        followingHandles: new Set<string>(),
        source: "preview_fallback" as const,
        schemaNotice:
          "Showing preview CreatorRank dataset until creator profiles and posts populate in Supabase.",
      };
    }

    const visibleProfiles = dbProfiles.filter(
      (p) => p.handle && (!p.is_private || p.id === viewerId)
    );
    const creatorIds = visibleProfiles.map((p) => p.id);

    const [
      { data: dbPosts },
      { data: dbFollows },
      { data: dbSubs },
      visitsRes,
      boostsRes,
      viewerFollowsRes,
    ] = await Promise.all([
      supabase
        .from("posts")
        .select("id, author_id, pillar, content, media_url, media_items, created_at")
        .in("author_id", creatorIds)
        .eq("status", "published")
        .is("deleted_at", null)
        .gte("created_at", since30d)
        .limit(1500),
      supabase
        .from("follows")
        .select("follower_id, following_id, created_at")
        .in("following_id", creatorIds)
        .eq("status", "accepted")
        .gte("created_at", since30d)
        .limit(3000),
      supabase
        .from("subscriptions")
        .select("user_id, plan_tier")
        .in("user_id", creatorIds)
        .eq("status", "active")
        .gt("expires_at", new Date(nowMs).toISOString()),
      supabase
        .from("creator_profile_visits")
        .select("creator_id, visitor_fingerprint, visit_day, created_at")
        .in("creator_id", creatorIds)
        .gte("created_at", since14d)
        .limit(4000),
      supabase
        .from("creator_boosts")
        .select(
          "id, creator_id, headline, pitch, target_campuses, target_categories, budget_ngn, daily_impression_cap, max_impressions_per_viewer_24h, impressions_count, profile_visits_count, follows_generated_count, status, starts_at, ends_at"
        )
        .eq("status", "active")
        .gt("ends_at", new Date(nowMs).toISOString())
        .limit(20),
      viewerId
        ? supabase
            .from("follows")
            .select("following_id")
            .eq("follower_id", viewerId)
        : Promise.resolve({ data: [] as { following_id: string }[] }),
    ]);

    const schemaPending = Boolean(visitsRes.error || boostsRes.error);
    const postIds = (dbPosts || []).map((p) => p.id);
    const postAuthorMap = new Map<string, string>();
    for (const p of dbPosts || []) {
      postAuthorMap.set(p.id, p.author_id);
    }

    const [{ data: dbLikes }, { data: dbComments }, { data: dbReposts }] =
      postIds.length > 0
        ? await Promise.all([
            supabase
              .from("post_likes")
              .select("post_id, user_id, created_at")
              .in("post_id", postIds)
              .gte("created_at", since30d)
              .limit(5000),
            supabase
              .from("post_comments")
              .select("post_id, author_id, created_at")
              .in("post_id", postIds)
              .gte("created_at", since30d)
              .limit(5000),
            supabase
              .from("post_reposts")
              .select("post_id, user_id, created_at")
              .in("post_id", postIds)
              .gte("created_at", since30d)
              .limit(5000),
          ])
        : [{ data: [] }, { data: [] }, { data: [] }];

    const verifiedUserIds = new Set<string>(
      (dbSubs || [])
        .filter((s) => isPaidSubscriptionTier(s.plan_tier))
        .map((s) => s.user_id)
    );

    const rawProfiles: RawCreatorProfile[] = visibleProfiles.map((p) => ({
      id: p.id,
      handle: p.handle as string,
      fullName: p.full_name || `@${p.handle}`,
      avatarUrl: p.avatar_url || null,
      bio: p.bio || null,
      campus: p.campus || "Pan-African Hub",
      isVerified: Boolean(p.is_verified || verifiedUserIds.has(p.id)),
      subscriptionTier: (p.subscription_tier as SubscriptionTier) || "STANDARD",
      followersCount: Number(p.followers_count || 0),
      followingCount: Number(p.following_count || 0),
      createdAt: p.created_at,
    }));

    const rawPosts: RawCreatorPost[] = (dbPosts || []).map((p) => ({
      id: p.id,
      authorId: p.author_id,
      pillar: (p.pillar as PillarCategory) || "entertainment",
      content: p.content || "",
      hasMedia: Boolean(
        p.media_url || (Array.isArray(p.media_items) && p.media_items.length > 0)
      ),
      createdAt: p.created_at,
    }));

    const rawInteractions: RawInteractionEvent[] = [
      ...(dbLikes || []).map((l) => ({
        postId: l.post_id,
        creatorId: postAuthorMap.get(l.post_id) || "",
        actorId: l.user_id,
        type: "like" as const,
        createdAt: l.created_at,
      })),
      ...(dbComments || []).map((c) => ({
        postId: c.post_id,
        creatorId: postAuthorMap.get(c.post_id) || "",
        actorId: c.author_id,
        type: "comment" as const,
        createdAt: c.created_at,
      })),
      ...(dbReposts || []).map((r) => ({
        postId: r.post_id,
        creatorId: postAuthorMap.get(r.post_id) || "",
        actorId: r.user_id,
        type: "repost" as const,
        createdAt: r.created_at,
      })),
    ].filter((e) => Boolean(e.creatorId));

    const rawFollows: RawFollowEvent[] = (dbFollows || []).map((f) => ({
      followerId: f.follower_id,
      followingId: f.following_id,
      createdAt: f.created_at,
    }));

    const rawVisits: RawProfileVisitEvent[] = (!visitsRes.error && visitsRes.data
      ? visitsRes.data
      : []
    ).map((v) => ({
      creatorId: v.creator_id,
      visitorKey: v.visitor_fingerprint,
      visitDay: v.visit_day,
      createdAt: v.created_at,
    }));

    const ranked = computeCreatorRanks({
      profiles: rawProfiles,
      posts: rawPosts,
      interactions: rawInteractions,
      follows: rawFollows,
      visits: rawVisits,
      nowMs,
    });

    // Server-side snapshot persistence when admin client & CreatorRank tables are active
    if (adminClient && !schemaPending && ranked.length > 0) {
      const todayKey = new Date(nowMs).toISOString().slice(0, 10);
      const snapshotRows = ranked.map((c) => {
        const scoreOf = (key: string) =>
          c.factors.find((f) => f.key === key)?.score ?? 0;
        return {
          creator_id: c.creatorId,
          campus: c.campus,
          primary_category: c.primaryCategory,
          rank_position: c.rankPosition,
          campus_rank_position: c.campusRankPosition,
          overall_score: c.overallScore,
          rising_score: c.risingScore,
          trending_score: c.trendingScore,
          normalized_engagement_score: scoreOf("normalized_engagement"),
          follower_growth_score: scoreOf("follower_growth"),
          profile_engagement_score: scoreOf("profile_engagement"),
          consistency_score: scoreOf("posting_consistency"),
          originality_score: scoreOf("content_originality"),
          integrity_multiplier: c.integrity.multiplier,
          suspicious_flags: c.integrity.flags,
          factor_breakdown: c.factors,
          computed_at: new Date(nowMs).toISOString(),
        };
      });

      const historyRows = ranked.map((c) => ({
        creator_id: c.creatorId,
        snapshot_date: todayKey,
        rank_position: c.rankPosition,
        overall_score: c.overallScore,
        followers_count: c.followersCount,
        profile_visits: c.profileVisits14d,
        engagement_actions: rawInteractions.filter(
          (i) => i.creatorId === c.creatorId
        ).length,
      }));

      await Promise.allSettled([
        adminClient
          .from("creator_rank_snapshots")
          .upsert(snapshotRows, { onConflict: "creator_id" }),
        adminClient
          .from("creator_rank_history")
          .upsert(historyRows, { onConflict: "creator_id,snapshot_date" }),
      ]);
    }

    // Frequency-capped Sponsored Creator Boosts (separate from organic ranking!)
    const profileMap = new Map(ranked.map((r) => [r.creatorId, r]));
    let sponsoredBoosts: CreatorBoostPlacement[] = [];

    if (!boostsRes.error && boostsRes.data && boostsRes.data.length > 0) {
      const viewerKey = viewerId || "guest";
      const boostIds = boostsRes.data.map((b) => b.id);
      const { data: recentImpressions } = await supabase
        .from("creator_boost_events")
        .select("boost_id")
        .in("boost_id", boostIds)
        .eq("viewer_key", viewerKey)
        .eq("event_type", "impression")
        .gte("created_at", since24h);

      const viewerCounts = new Map<string, number>();
      for (const imp of recentImpressions || []) {
        viewerCounts.set(imp.boost_id, (viewerCounts.get(imp.boost_id) || 0) + 1);
      }

      sponsoredBoosts = boostsRes.data
        .filter((b) => {
          const seen24h = viewerCounts.get(b.id) || 0;
          const underViewerCap = seen24h < (b.max_impressions_per_viewer_24h || 2);
          const underDailyCap =
            Number(b.impressions_count || 0) < Number(b.daily_impression_cap || 2000);
          return underViewerCap && underDailyCap;
        })
        .map((b) => {
          const creator = profileMap.get(b.creator_id);
          return {
            id: b.id,
            creatorId: b.creator_id,
            handle: creator?.handle || "creator",
            fullName: creator?.fullName || "Jomvera Creator",
            avatarUrl: creator?.avatarUrl || null,
            campus: creator?.campus || "Pan-African Hub",
            primaryCategory: creator?.primaryCategory || "entertainment",
            isVerified: Boolean(creator?.isVerified),
            headline: b.headline,
            pitch: b.pitch,
            targetCampuses: b.target_campuses || [],
            targetCategories: (b.target_categories || []) as PillarCategory[],
            budgetNgn: Number(b.budget_ngn || 0),
            dailyImpressionCap: Number(b.daily_impression_cap || 2000),
            maxImpressionsPerViewer24h: Number(b.max_impressions_per_viewer_24h || 2),
            impressionsCount: Number(b.impressions_count || 0),
            profileVisitsCount: Number(b.profile_visits_count || 0),
            followsGeneratedCount: Number(b.follows_generated_count || 0),
            status: b.status,
            startsAt: b.starts_at,
            endsAt: b.ends_at,
            isSponsored: true as const,
          };
        });
    }

    const followingIds = new Set(
      (viewerFollowsRes.data || []).map((f) => f.following_id)
    );
    const followingHandles = new Set(
      ranked
        .filter((c) => followingIds.has(c.creatorId))
        .map((c) => c.handle.toLowerCase())
    );

    return {
      ranked,
      sponsoredBoosts,
      interactions: rawInteractions,
      follows: rawFollows,
      visits: rawVisits,
      followingHandles,
      source: "supabase" as const,
      schemaNotice: schemaPending
        ? "Run the updated supabase/schema.sql to activate CreatorRank snapshots, profile visit tracking, and Creator Boost tables."
        : undefined,
    };
  } catch {
    const fb = buildFallbackDataset(nowMs);
    const ranked = computeCreatorRanks({
      profiles: fb.profiles,
      posts: fb.posts,
      interactions: fb.interactions,
      follows: fb.follows,
      visits: fb.visits,
      nowMs,
    });
    return {
      ranked,
      sponsoredBoosts: fb.boosts,
      interactions: fb.interactions,
      follows: fb.follows,
      visits: fb.visits,
      followingHandles: new Set<string>(),
      source: "preview_fallback" as const,
      schemaNotice:
        "Preview CreatorRank data active. Connect Supabase and run supabase/schema.sql for live database ranking.",
    };
  }
}

export async function getCreatorDiscovery(params: {
  viewerId?: string | null;
  campus?: string;
  category?: string;
  verifiedOnly?: boolean;
}): Promise<CreatorRankDiscoveryResponse> {
  const data = await loadCreatorRankDataset(params.viewerId);
  const campusFilter = (params.campus || "").trim().toLowerCase();
  const categoryFilter = (params.category || "").trim().toLowerCase();

  const availableCampuses = Array.from(
    new Set(data.ranked.map((c) => c.campus).filter(Boolean))
  ).sort();

  const applyFilters = (list: RankedCreator[]) =>
    list
      .filter((c) => {
        if (
          campusFilter &&
          campusFilter !== "all" &&
          c.campus.toLowerCase() !== campusFilter
        ) {
          return false;
        }
        if (
          categoryFilter &&
          categoryFilter !== "all" &&
          c.primaryCategory.toLowerCase() !== categoryFilter
        ) {
          return false;
        }
        if (params.verifiedOnly && !c.isVerified) {
          return false;
        }
        return true;
      })
      .map((c) => ({
        ...c,
        isFollowing: data.followingHandles.has(c.handle.toLowerCase()),
      }));

  const filtered = applyFilters(data.ranked);

  const topCreators = [...filtered]
    .sort((a, b) => b.overallScore - a.overallScore)
    .slice(0, 12);

  const risingCreators = [...filtered]
    .filter((c) => c.followersCount <= 5000 || filtered.length <= 6)
    .sort((a, b) => b.risingScore - a.risingScore)
    .slice(0, 12);

  const trendingCreators = [...filtered]
    .sort((a, b) => b.trendingScore - a.trendingScore)
    .slice(0, 12);

  const sponsoredBoosts = data.sponsoredBoosts.filter((b) => {
    const matchesCampus =
      !campusFilter ||
      campusFilter === "all" ||
      b.targetCampuses.length === 0 ||
      b.targetCampuses.some((tc) => tc.toLowerCase() === campusFilter);
    const matchesCategory =
      !categoryFilter ||
      categoryFilter === "all" ||
      b.targetCategories.length === 0 ||
      b.targetCategories.some((cat) => cat.toLowerCase() === categoryFilter);
    return matchesCampus && matchesCategory;
  });

  return {
    topCreators,
    risingCreators,
    trendingCreators,
    sponsoredBoosts,
    availableCampuses,
    computedAt: new Date().toISOString(),
    source: data.source,
    schemaNotice: data.schemaNotice,
  };
}

export async function getCreatorDashboard(
  viewerId: string | null
): Promise<CreatorDashboardResponse> {
  const nowMs = Date.now();
  const data = await loadCreatorRankDataset(viewerId);

  const creator =
    (viewerId && data.ranked.find((c) => c.creatorId === viewerId)) ||
    data.ranked[0];

  const totalCampusCreators = data.ranked.filter(
    (c) => c.campus.toLowerCase() === creator.campus.toLowerCase()
  ).length;

  const trends = buildTrendsForCreator(
    creator.creatorId,
    creator.overallScore,
    data.interactions,
    data.follows,
    data.visits,
    nowMs
  );

  const activeBoosts = data.sponsoredBoosts.filter(
    (b) => b.creatorId === creator.creatorId
  );

  const verifiedOpportunities = VERIFIED_DISCOVERY_OPPORTUNITIES.map((opp) => ({
    ...opp,
    unlocked: creator.isVerified && creator.integrity.status !== "penalized",
  }));

  return {
    creator,
    totalRankedCreators: data.ranked.length,
    totalCampusCreators: Math.max(1, totalCampusCreators),
    trends,
    verifiedOpportunities,
    activeBoosts,
    source: data.source,
    schemaNotice: data.schemaNotice,
  };
}
