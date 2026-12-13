import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ACCOUNT_ROLES, type AccountRole } from "@/types/database";
import {
  BUSINESS_SUBSCRIPTION_ENABLED,
  isPaidSubscriptionTier,
} from "@/lib/subscriptions";

function isAccountRole(role: unknown): role is AccountRole {
  return (
    typeof role === "string" &&
    ACCOUNT_ROLES.some((accountRole) => accountRole === role)
  );
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select(
        "handle, full_name, bio, avatar_url, banner_url, followers_count, created_at, email, role, subscription_tier, business_category, status, is_verified"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (error || !profile) {
      return NextResponse.json(
        {
          error:
            "Your professional account details are temporarily unavailable.",
        },
        { status: 500 }
      );
    }

    const thirtyDaysAgoIso = new Date(
      Date.now() - 30 * 24 * 60 * 60 * 1000
    ).toISOString();
    const admin = createAdminClient();

    const [subscriptionsResult, paymentsResult, recentPostsResult, followerRowsResult] =
      await Promise.all([
        supabase
          .from("subscriptions")
          .select(
            "id, plan_tier, amount, currency, status, starts_at, expires_at, cancel_at_period_end, paystack_subscription_code, created_at"
          )
          .eq("user_id", user.id)
          .eq("status", "active")
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false }),
        supabase
          .from("payments")
          .select(
            "id, reference, amount, currency, status, channel, purpose, metadata, paid_at, created_at"
          )
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(25),
        admin
          .from("posts")
          .select("id", { count: "exact", head: true })
          .eq("author_id", user.id)
          .is("deleted_at", null)
          .gte("created_at", thirtyDaysAgoIso),
        admin
          .from("follows")
          .select("follower_id")
          .eq("following_id", user.id)
          .eq("status", "accepted")
          .limit(500),
      ]);

    if (subscriptionsResult.error) {
      return NextResponse.json(
        { error: "Unable to load subscription status." },
        { status: 500 }
      );
    }

    const followerIds = (followerRowsResult.data || []).map(
      (row) => row.follower_id
    );
    let activePayingFollowersCount = 0;
    if (followerIds.length > 0) {
      const { data: payingFollowers } = await admin
        .from("subscriptions")
        .select("user_id")
        .in("user_id", followerIds)
        .eq("status", "active")
        .gt("expires_at", new Date().toISOString());
      activePayingFollowersCount = new Set(
        (payingFollowers || []).map((row) => row.user_id)
      ).size;
    }

    const activeSubscriptions = subscriptionsResult.data || [];
    const paidSubscription = activeSubscriptions.find((subscription) =>
      BUSINESS_SUBSCRIPTION_ENABLED
        ? isPaidSubscriptionTier(subscription.plan_tier)
        : subscription.plan_tier === "CREATOR_PRO"
    );

    const paymentRecords = (paymentsResult.data || []).map((row) => {
      const meta =
        row.metadata && typeof row.metadata === "object"
          ? (row.metadata as Record<string, unknown>)
          : {};
      return {
        id: row.id,
        reference: row.reference,
        amount: Number(row.amount || 0),
        currency: row.currency || "NGN",
        status: row.status || "pending",
        channel: row.channel || null,
        purpose: row.purpose || "subscription",
        planTier:
          typeof meta.planTier === "string" ? meta.planTier : null,
        businessName:
          typeof meta.businessName === "string"
            ? meta.businessName
            : typeof meta.brandName === "string"
              ? meta.brandName
              : null,
        campaignLabel:
          typeof meta.campaignLabel === "string" ? meta.campaignLabel : null,
        durationDays:
          typeof meta.durationDays === "number" ? meta.durationDays : null,
        paidAt: row.paid_at || null,
        createdAt: row.created_at,
      };
    });

    const hasActiveBusinessSubscription =
      paidSubscription?.plan_tier === "BUSINESS" ||
      (profile.subscription_tier === "BUSINESS" && Boolean(profile.is_verified));
    const isProfessional =
      profile.role === "business" && hasActiveBusinessSubscription;

    const resolvedIsVerified =
      Boolean(paidSubscription) || Boolean(profile.is_verified);
    const createdAtIso = profile.created_at || user.created_at || null;
    const accountAgeDays = createdAtIso
      ? Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(createdAtIso).getTime()) /
              (1000 * 60 * 60 * 24)
          )
        )
      : 0;
    const hasDisplayName = Boolean((profile.full_name || "").trim());
    const hasBio = Boolean((profile.bio || "").trim());
    const hasAvatar = Boolean((profile.avatar_url || "").trim());
    const hasHeader = Boolean((profile.banner_url || "").trim());
    const recentPostsCount = recentPostsResult.count ?? 0;
    const liveFollowersCount = Math.max(
      Number(profile.followers_count || 0),
      followerIds.length
    );

    return NextResponse.json(
      {
        isProfessional,
        hasActiveBusinessSubscription,
        businessCategory: profile.business_category || null,
        accountRoles: isAccountRole(profile.role)
          ? [profile.role]
          : (["standard"] as AccountRole[]),
        role: profile.role,
        handle: profile.handle || null,
        fullName: profile.full_name || null,
        subscriptionTier:
          paidSubscription?.plan_tier ||
          (isPaidSubscriptionTier(profile.subscription_tier) &&
          profile.is_verified
            ? profile.subscription_tier
            : "STANDARD"),
        isVerified: resolvedIsVerified,
        status: profile.status,
        email: profile.email || user.email || null,
        subscriptionExpiresAt: paidSubscription?.expires_at || null,
        cancelAtPeriodEnd: Boolean(paidSubscription?.cancel_at_period_end),
        canCancel: Boolean(
          paidSubscription?.paystack_subscription_code &&
            !paidSubscription?.cancel_at_period_end
        ),
        monetisationEligibility: {
          isVerifiedAccount: resolvedIsVerified,
          emailVerified: Boolean(user.email_confirmed_at),
          followersCount: liveFollowersCount,
          minFollowersTarget: 500,
          activePayingFollowersCount,
          activePayingFollowersTarget: 50,
          accountAgeDays,
          minAgeDaysActivity: 60,
          minAgeDaysProfile: 90,
          recentPostsLast30Days: recentPostsCount,
          activeWithinLast30Days: recentPostsCount > 0,
          hasDisplayName,
          hasBio,
          hasAvatar,
          hasHeader,
          hasCompleteProfile:
            hasDisplayName && hasBio && hasAvatar && hasHeader,
        },
        payments: paymentRecords,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Your professional account details are temporarily unavailable.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const hasProfessionalFlag = typeof body?.isProfessional === "boolean";
    const hasBusinessCategory =
      typeof body?.businessCategory === "string" ||
      body?.businessCategory === null;

    if (!hasProfessionalFlag && !hasBusinessCategory) {
      return NextResponse.json(
        {
          error:
            "Specify whether to switch account type or provide a business category.",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const admin = createAdminClient();
    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .select("role, status, subscription_tier, is_verified, business_category")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        {
          error:
            "Your professional account details are temporarily unavailable.",
        },
        { status: 500 }
      );
    }

    if (profile.status === "suspended" || profile.role === "super_admin") {
      return NextResponse.json(
        { error: "This account cannot change its business profile mode." },
        { status: 403 }
      );
    }

    const { data: activeBizSub } = await admin
      .from("subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .eq("plan_tier", "BUSINESS")
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .limit(1)
      .maybeSingle();

    const hasBusinessPlan =
      Boolean(activeBizSub) ||
      (profile.subscription_tier === "BUSINESS" && Boolean(profile.is_verified));

    if (body?.isProfessional === true && !hasBusinessPlan) {
      return NextResponse.json(
        {
          error:
            "Subscribe to the ₦5,000/month Business Profile plan to turn your normal account into a Verified Business Profile.",
          requiresSubscription: true,
        },
        { status: 402 }
      );
    }

    const updates: Record<string, string | null> = {
      updated_at: new Date().toISOString(),
    };

    let nextRole: AccountRole = isAccountRole(profile.role)
      ? profile.role
      : "standard";

    if (hasProfessionalFlag) {
      nextRole = body.isProfessional ? "business" : "standard";
      updates.role = nextRole;
    }

    if (hasBusinessCategory) {
      const cleanedCategory =
        typeof body.businessCategory === "string"
          ? body.businessCategory.trim().slice(0, 60) || null
          : null;
      updates.business_category = cleanedCategory;
    }

    const { error: updateError } = await admin
      .from("profiles")
      .update(updates)
      .eq("id", user.id);

    if (updateError) {
      return NextResponse.json(
        { error: "Unable to update business profile settings." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      isProfessional: nextRole === "business" && hasBusinessPlan,
      hasActiveBusinessSubscription: hasBusinessPlan,
      businessCategory:
        hasBusinessCategory
          ? updates.business_category
          : profile.business_category || null,
      accountRoles: [nextRole],
      role: nextRole,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to update professional mode.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
