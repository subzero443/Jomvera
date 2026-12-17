import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BUSINESS_SUBSCRIPTION_ENABLED,
  isPaidSubscriptionTier,
  PAID_SUBSCRIPTION_TIERS,
} from "@/lib/subscriptions";
import type { SubscriptionTier } from "@/types/database";

type ProfileRouteContext = {
  params: Promise<{ username: string }>;
};

export async function GET(
  _request: NextRequest,
  { params }: ProfileRouteContext
) {
  try {
    const { username: rawUsername } = await params;
    const username = rawUsername.trim().toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return NextResponse.json({ error: "Invalid username." }, { status: 400 });
    }

    const admin = createAdminClient();
    const supabase = await createClient();
    const {
      data: { user: viewer },
    } = await supabase.auth.getUser();

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select(
        "id, handle, full_name, bio, campus, website_url, is_private, followers_count, following_count, status, deleted_at, avatar_url, banner_url, is_verified, role, subscription_tier, business_category"
      )
      .ilike("handle", username)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Unable to load public profile status." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }
    if (!profile || profile.deleted_at || profile.status === "suspended") {
      return NextResponse.json(
        { error: "Profile not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const { data: activeSubscriptions, error: subscriptionError } =
      await admin
        .from("subscriptions")
        .select("plan_tier")
        .eq("user_id", profile.id)
        .eq("status", "active")
        .in("plan_tier", [...PAID_SUBSCRIPTION_TIERS])
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });

    if (subscriptionError) {
      return NextResponse.json(
        { error: "Unable to load public verification status." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    // Isolate Campus Business listing subscriptions from personal account badges
    const personalSubs = (activeSubscriptions || []).filter((sub) =>
      BUSINESS_SUBSCRIPTION_ENABLED
        ? isPaidSubscriptionTier(sub.plan_tier)
        : sub.plan_tier === "CREATOR_PRO"
    );
    const activeBusinessSub = BUSINESS_SUBSCRIPTION_ENABLED
      ? personalSubs.find((sub) => sub.plan_tier === "BUSINESS")
      : undefined;
    const latestPaidSub = personalSubs[0];
    const subscriptionTier: SubscriptionTier = activeBusinessSub
      ? "BUSINESS"
      : latestPaidSub && isPaidSubscriptionTier(latestPaidSub.plan_tier)
        ? latestPaidSub.plan_tier
        : profile.is_verified &&
            isPaidSubscriptionTier(profile.subscription_tier) &&
            (BUSINESS_SUBSCRIPTION_ENABLED ||
              profile.subscription_tier !== "BUSINESS")
          ? profile.subscription_tier
          : "STANDARD";

    const [
      { count: liveFollowersCount },
      { count: liveFollowingCount },
      viewerFollowResult,
    ] = await Promise.all([
      admin
        .from("follows")
        .select("follower_id", { count: "exact", head: true })
        .eq("following_id", profile.id)
        .eq("status", "accepted"),
      admin
        .from("follows")
        .select("following_id", { count: "exact", head: true })
        .eq("follower_id", profile.id)
        .eq("status", "accepted"),
      viewer && viewer.id !== profile.id
        ? admin
            .from("follows")
            .select("status")
            .eq("follower_id", viewer.id)
            .eq("following_id", profile.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const viewerFollowStatus = viewerFollowResult?.data?.status || null;

    return NextResponse.json(
      {
        handle: profile.handle || username,
        isVerified: Boolean(profile.is_verified) || personalSubs.length > 0,
        subscriptionTier,
        role: profile.role || "standard",
        businessCategory: profile.business_category || null,
        fullName: profile.full_name || null,
        bio: profile.bio || null,
        campus: profile.campus || null,
        websiteUrl: profile.website_url || null,
        isPrivate: Boolean(profile.is_private),
        isFollowing: viewerFollowStatus === "accepted",
        isPendingFollow: viewerFollowStatus === "pending",
        followersCount:
          typeof liveFollowersCount === "number"
            ? liveFollowersCount
            : typeof profile.followers_count === "number"
              ? profile.followers_count
              : 0,
        followingCount:
          typeof liveFollowingCount === "number"
            ? liveFollowingCount
            : typeof profile.following_count === "number"
              ? profile.following_count
              : 0,
        avatarUrl: profile.avatar_url || null,
        bannerUrl: profile.banner_url || null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to load public profile status.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
