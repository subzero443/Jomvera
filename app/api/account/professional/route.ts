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
      .select("email, role, subscription_tier, business_category, status, is_verified")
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

    const [subscriptionsResult, paymentsResult] = await Promise.all([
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
    ]);

    if (subscriptionsResult.error) {
      return NextResponse.json(
        { error: "Unable to load subscription status." },
        { status: 500 }
      );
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

    return NextResponse.json(
      {
        isProfessional,
        hasActiveBusinessSubscription,
        businessCategory: profile.business_category || null,
        accountRoles: isAccountRole(profile.role)
          ? [profile.role]
          : (["standard"] as AccountRole[]),
        role: profile.role,
        subscriptionTier:
          paidSubscription?.plan_tier ||
          (isPaidSubscriptionTier(profile.subscription_tier) &&
          profile.is_verified
            ? profile.subscription_tier
            : "STANDARD"),
        isVerified: Boolean(paidSubscription) || Boolean(profile.is_verified),
        status: profile.status,
        email: profile.email || user.email || null,
        subscriptionExpiresAt: paidSubscription?.expires_at || null,
        cancelAtPeriodEnd: Boolean(paidSubscription?.cancel_at_period_end),
        canCancel: Boolean(
          paidSubscription?.paystack_subscription_code &&
            !paidSubscription?.cancel_at_period_end
        ),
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
