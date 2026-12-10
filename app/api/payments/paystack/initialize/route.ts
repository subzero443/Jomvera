import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ensurePaystackMonthlyPlanCode,
  getPaystackKeyMode,
  getPaystackStatusSummary,
  initializePaystackTransaction,
} from "@/lib/paystack";
import {
  BUSINESS_SUBSCRIPTION_ENABLED,
  isPaidSubscriptionTier,
  isPurchasableSubscriptionTier,
  isSponsoredAdCampaignId,
  PAID_SUBSCRIPTION_TIERS,
} from "@/lib/subscriptions";
import {
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
  type SponsoredAdDestinationType,
} from "@/types/database";
import {
  getDefaultCtaLabel,
  normalizeDestinationUrl,
} from "@/lib/sponsored-ads";

function resolveSafeCallbackPath(rawPath: unknown): string {
  if (typeof rawPath !== "string") return "/subscriptions";
  const trimmed = rawPath.trim();
  if (
    /^\/(?:[a-z0-9_]{3,24}\/)?(?:subscriptions|discover|ads)$/i.test(trimmed)
  ) {
    return trimmed;
  }
  return "/subscriptions";
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const paystackStatus = getPaystackStatusSummary();
    if (paystackStatus.mode === "unconfigured") {
      return NextResponse.json(
        { error: "Paystack payment gateway is not configured yet." },
        { status: 503 }
      );
    }
    if (paystackStatus.keyMismatch) {
      return NextResponse.json(
        {
          error:
            "Paystack configuration mismatch: secret key and public key must both be in test mode or both in live mode.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid checkout request." },
        { status: 400 }
      );
    }

    const purpose =
      body.purpose === "promoted_post" ? "promoted_post" : "subscription";
    const callbackPath = resolveSafeCallbackPath(body.callbackPath);

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Unable to load account billing details." },
        { status: 500 }
      );
    }

    const billingEmail =
      user.email ||
      profile?.email ||
      (typeof body.billingEmail === "string"
        ? body.billingEmail.trim().toLowerCase()
        : "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) {
      return NextResponse.json(
        { error: "Enter a valid billing email address for Paystack checkout." },
        { status: 400 }
      );
    }

    // -------------------------------------------------------------------------
    // JOMVERA SPONSORED ADS CHECKOUT (3 / 7 / 14 / 30-day promotions)
    // -------------------------------------------------------------------------
    if (purpose === "promoted_post") {
      const campaignPlanId = body.campaignPlanId;
      if (!isSponsoredAdCampaignId(campaignPlanId)) {
        return NextResponse.json(
          {
            error:
              "Choose a valid Sponsored Ads package: 3-day (₦3,000), 7-day (₦5,000), 14-day (₦9,000), or 30-day (₦15,000).",
          },
          { status: 400 }
        );
      }

      const campaign = SPONSORED_AD_CAMPAIGNS[campaignPlanId];
      const allowedFormats = [
        "sponsored_post",
        "featured_business",
        "promotional_video",
        "campus_campaign",
        "event_promotion",
      ];
      const rawAdFormat =
        typeof body.adFormat === "string" ? body.adFormat.trim() : "";
      const brandName =
        typeof body.brandName === "string" ? body.brandName.trim() : "";
      const targetCampus =
        typeof body.targetCampus === "string" && body.targetCampus.trim()
          ? body.targetCampus.trim()
          : "FUTA";
      const caption =
        typeof body.caption === "string" ? body.caption.trim() : "";

      if (!brandName || !caption) {
        return NextResponse.json(
          { error: "Brand name and advertisement caption are required." },
          { status: 400 }
        );
      }

      const destinationType: SponsoredAdDestinationType =
        body.destinationType === "whatsapp" ||
        body.destinationType === "contact"
          ? body.destinationType
          : "website";
      const rawDestination =
        typeof body.destinationUrl === "string" ? body.destinationUrl : "";
      const normalizedDest = normalizeDestinationUrl(
        destinationType,
        rawDestination,
        brandName
      );
      if (!normalizedDest.ok) {
        return NextResponse.json(
          { error: normalizedDest.error },
          { status: 400 }
        );
      }

      const ctaLabel =
        typeof body.ctaLabel === "string" && body.ctaLabel.trim()
          ? body.ctaLabel.trim().slice(0, 48)
          : getDefaultCtaLabel(destinationType);

      const mediaType: "none" | "image" | "video" =
        body.mediaType === "image" || body.mediaType === "video"
          ? body.mediaType
          : "none";
      const mediaUrl =
        typeof body.mediaUrl === "string" && body.mediaUrl.trim()
          ? body.mediaUrl.trim()
          : null;
      const mediaStoragePath =
        typeof body.mediaStoragePath === "string" &&
        body.mediaStoragePath.trim()
          ? body.mediaStoragePath.trim()
          : null;

      const resolvedAdFormat = allowedFormats.includes(rawAdFormat)
        ? rawAdFormat
        : mediaType === "video"
          ? "promotional_video"
          : "sponsored_post";

      const reference = `JMV_ADS_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;

      const { error: dbError } = await supabase.from("payments").insert([
        {
          user_id: user.id,
          amount: campaign.amount,
          currency: campaign.currency,
          reference,
          status: "pending",
          purpose: "promoted_post",
          metadata: {
            campaignPlanId: campaign.id,
            campaignLabel: campaign.label,
            durationDays: campaign.durationDays,
            adFormat: resolvedAdFormat,
            brandName,
            targetCampus,
            caption,
            mediaUrl,
            mediaType,
            mediaStoragePath,
            destinationType,
            destinationUrl: normalizedDest.url,
            ctaLabel,
            user_id: user.id,
            billing_email: billingEmail,
          },
        },
      ]);

      if (dbError) {
        return NextResponse.json(
          { error: "Failed to record sponsored ad payment." },
          { status: 500 }
        );
      }

      const { data: createdCampaign } = await supabase
        .from("campus_ad_campaigns")
        .insert([
          {
            advertiser_id: user.id,
            ad_format: resolvedAdFormat,
            title: `${brandName} (${campaign.label})`,
            brand_name: brandName,
            caption,
            campaign_plan_id: campaign.id,
            duration_days: campaign.durationDays,
            media_url: mediaUrl,
            media_type: mediaType,
            media_storage_path: mediaStoragePath,
            destination_type: destinationType,
            destination_url: normalizedDest.url,
            cta_label: ctaLabel,
            payment_reference: reference,
            payment_status: "pending",
            target_campuses: [targetCampus],
            budget: campaign.amount,
            currency: campaign.currency,
            status: "pending_payment",
          },
        ])
        .select("id")
        .maybeSingle();

      const callbackUrl = new URL(callbackPath, request.nextUrl.origin);
      callbackUrl.searchParams.set("payment", "success");
      callbackUrl.searchParams.set("reference", reference);
      callbackUrl.searchParams.set("purpose", "promoted_post");

      let paystackResponse;
      try {
        paystackResponse = await initializePaystackTransaction({
          email: billingEmail,
          amount: campaign.amount,
          reference,
          callback_url: callbackUrl.toString(),
          metadata: {
            user_id: user.id,
            purpose: "promoted_post",
            campaignId: createdCampaign?.id || null,
            campaignPlanId: campaign.id,
            campaignLabel: campaign.label,
            durationDays: campaign.durationDays,
            adFormat: resolvedAdFormat,
            brandName,
            targetCampus,
          },
        });
      } catch (initError: unknown) {
        const admin = createAdminClient();
        await admin
          .from("payments")
          .update({ status: "failed" })
          .eq("reference", reference);
        if (createdCampaign?.id) {
          await admin
            .from("campus_ad_campaigns")
            .update({ status: "cancelled", payment_status: "failed" })
            .eq("id", createdCampaign.id);
        }
        throw initError;
      }

      return NextResponse.json({
        success: true,
        mode: getPaystackKeyMode(),
        purpose: "promoted_post",
        campaignId: createdCampaign?.id || null,
        campaignPlanId: campaign.id,
        campaignLabel: campaign.label,
        durationDays: campaign.durationDays,
        amount: campaign.amount,
        currency: campaign.currency,
        authorization_url: paystackResponse.data.authorization_url,
        reference: paystackResponse.data.reference,
      });
    }

    // -------------------------------------------------------------------------
    // MONTHLY SUBSCRIPTION CHECKOUT (Creator Pro ₦3,500/mo & Campus Business Listing ₦5,000/mo)
    // -------------------------------------------------------------------------
    const planTier = body.planTier;
    const isCampusBusinessListing =
      planTier === "BUSINESS" && body.businessScope === "campus_listing";

    if (
      planTier === "BUSINESS" &&
      !BUSINESS_SUBSCRIPTION_ENABLED &&
      !isCampusBusinessListing
    ) {
      return NextResponse.json(
        {
          error:
            "Account-wide Business conversions are not open yet. Create a Campus Business Profile from Discover (₦5,000/month), subscribe to Creator Pro (₦3,500/month), or launch Sponsored Ads.",
        },
        { status: 400 }
      );
    }

    if (
      (!isCampusBusinessListing && !isPurchasableSubscriptionTier(planTier)) ||
      !isPaidSubscriptionTier(planTier) ||
      (body.billingCycle !== undefined && body.billingCycle !== "monthly")
    ) {
      return NextResponse.json(
        {
          error:
            "Choose a supported monthly plan: Jomvera Creator Pro (₦3,500/month) or Campus Business Profile (₦5,000/month).",
        },
        { status: 400 }
      );
    }

    const { data: activeSubscriptions, error: activeSubscriptionError } =
      await supabase
        .from("subscriptions")
        .select("id, plan_tier")
        .eq("user_id", user.id)
        .eq("status", "active")
        .in("plan_tier", [...PAID_SUBSCRIPTION_TIERS])
        .gt("expires_at", new Date().toISOString());

    if (activeSubscriptionError) {
      return NextResponse.json(
        { error: "Unable to check your active subscription." },
        { status: 500 }
      );
    }

    const isTestMode = getPaystackKeyMode() === "test";

    const alreadyHasSamePlan =
      !isCampusBusinessListing &&
      activeSubscriptions?.some((sub) => sub.plan_tier === planTier);
    const hasOtherActivePlan =
      !isCampusBusinessListing &&
      activeSubscriptions?.some(
        (sub) => sub.plan_tier !== planTier && sub.plan_tier !== "BUSINESS"
      );

    if (!isTestMode && alreadyHasSamePlan) {
      return NextResponse.json(
        {
          alreadyActive: true,
          planTier,
          message: `Your ${SUBSCRIPTION_PLANS[planTier].name} subscription is already active.`,
        },
        { status: 200 }
      );
    }

    if (!isTestMode && hasOtherActivePlan && planTier !== "BUSINESS") {
      return NextResponse.json(
        {
          error:
            "You already have an active subscription. Cancel its renewal before starting another plan.",
        },
        { status: 409 }
      );
    }

    const plan = SUBSCRIPTION_PLANS[planTier];
    const planCode = await ensurePaystackMonthlyPlanCode(planTier);

    const businessId =
      typeof body.businessId === "string" ? body.businessId.trim() : "";
    const businessSlug =
      typeof body.businessSlug === "string" ? body.businessSlug.trim() : "";
    const businessName =
      typeof body.businessName === "string" ? body.businessName.trim() : "";
    const businessCategory =
      typeof body.businessCategory === "string"
        ? body.businessCategory.trim().slice(0, 60)
        : "";

    const reference = `JMV_${planTier === "BUSINESS" ? "BIZ" : "SUB"}_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;

    const { error: dbError } = await supabase.from("payments").insert([
      {
        user_id: user.id,
        amount: plan.amount,
        currency: plan.currency,
        reference,
        status: "pending",
        purpose: "subscription",
        metadata: {
          planTier,
          billingCycle: "monthly",
          user_id: user.id,
          billing_email: billingEmail,
          ...(isCampusBusinessListing
            ? { businessScope: "campus_listing" }
            : {}),
          ...(businessId ? { businessId } : {}),
          ...(businessSlug ? { businessSlug } : {}),
          ...(businessName ? { businessName } : {}),
          ...(businessCategory ? { businessCategory } : {}),
        },
      },
    ]);

    if (dbError) {
      return NextResponse.json(
        { error: "Failed to record payment transaction" },
        { status: 500 }
      );
    }

    if (isCampusBusinessListing && businessId) {
      const admin = createAdminClient();
      await admin
        .from("businesses")
        .update({ payment_reference: reference })
        .eq("id", businessId)
        .eq("owner_id", user.id);
    }

    const callbackUrl = new URL(callbackPath, request.nextUrl.origin);
    callbackUrl.searchParams.set("payment", "success");
    callbackUrl.searchParams.set("reference", reference);
    if (isCampusBusinessListing) {
      callbackUrl.searchParams.set("purpose", "business_listing");
    }
    if (businessSlug) {
      callbackUrl.searchParams.set("businessSlug", businessSlug);
    }

    let paystackResponse;
    try {
      paystackResponse = await initializePaystackTransaction({
        email: billingEmail,
        amount: plan.amount,
        reference,
        planCode,
        callback_url: callbackUrl.toString(),
        metadata: {
          user_id: user.id,
          planTier,
          billingCycle: "monthly",
          purpose: "subscription",
          ...(isCampusBusinessListing
            ? { businessScope: "campus_listing" }
            : {}),
          ...(businessId ? { businessId } : {}),
          ...(businessSlug ? { businessSlug } : {}),
          ...(businessName ? { businessName } : {}),
          ...(businessCategory ? { businessCategory } : {}),
        },
      });
    } catch (initError: unknown) {
      const admin = createAdminClient();
      await admin
        .from("payments")
        .update({ status: "failed" })
        .eq("reference", reference);
      throw initError;
    }

    return NextResponse.json({
      success: true,
      mode: getPaystackKeyMode(),
      planTier,
      planCode: planCode || null,
      amount: plan.amount,
      currency: plan.currency,
      authorization_url: paystackResponse.data.authorization_url,
      reference: paystackResponse.data.reference,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Payment Initialization Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
