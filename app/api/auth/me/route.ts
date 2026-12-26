import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  BUSINESS_SUBSCRIPTION_ENABLED,
  isPaidSubscriptionTier,
} from "@/lib/subscriptions";
import type { SubscriptionTier } from "@/types/database";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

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
        { status: 401, headers: PRIVATE_HEADERS }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(
        "id, full_name, handle, email, phone, date_of_birth, bio, campus, website_url, avatar_url, banner_url, is_private, is_verified, role, subscription_tier, business_category"
      )
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Unable to load your profile." },
        { status: 500, headers: PRIVATE_HEADERS }
      );
    }

    if (!profile) {
      return NextResponse.json(
        { error: "Your profile has not been created yet." },
        { status: 404, headers: PRIVATE_HEADERS }
      );
    }

    const { data: activeSubscriptions, error: subscriptionError } =
      await supabase
        .from("subscriptions")
        .select("plan_tier")
        .eq("user_id", user.id)
        .eq("status", "active")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });

    if (subscriptionError) {
      return NextResponse.json(
        { error: "Unable to load your subscription status." },
        { status: 500, headers: PRIVATE_HEADERS }
      );
    }

    // Campus Business Profile subscriptions stay isolated to the Campus Businesses feed
    // and never alter a user's personal account verification or badge.
    const personalPaidSubs = (activeSubscriptions || []).filter((sub) =>
      BUSINESS_SUBSCRIPTION_ENABLED
        ? isPaidSubscriptionTier(sub.plan_tier)
        : sub.plan_tier === "CREATOR_PRO"
    );
    const hasPersonalPaidSubscription = personalPaidSubs.length > 0;
    const activeBusinessSub = BUSINESS_SUBSCRIPTION_ENABLED
      ? personalPaidSubs.find((sub) => sub.plan_tier === "BUSINESS")
      : undefined;
    const latestPaidSub = personalPaidSubs[0];
    const effectiveSubscriptionTier: SubscriptionTier = activeBusinessSub
      ? "BUSINESS"
      : latestPaidSub && isPaidSubscriptionTier(latestPaidSub.plan_tier)
        ? latestPaidSub.plan_tier
        : profile.is_verified &&
            isPaidSubscriptionTier(profile.subscription_tier) &&
            (BUSINESS_SUBSCRIPTION_ENABLED ||
              profile.subscription_tier !== "BUSINESS")
          ? profile.subscription_tier
          : "STANDARD";

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email || null,
          pending_email: user.new_email || null,
        },
        profile: {
          ...profile,
          id: profile.id || user.id,
          email: user.email || profile.email,
          is_verified:
            Boolean(profile.is_verified) || hasPersonalPaidSubscription,
          subscription_tier: effectiveSubscriptionTier,
        },
      },
      { headers: PRIVATE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Unable to load your profile." },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
