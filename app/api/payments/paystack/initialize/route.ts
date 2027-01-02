import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAuthSiteUrl } from "@/lib/supabase/site-url";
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
  CAMPUS_BUSINESS_PLANS,
  resolveSponsoredEventTier,
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
  type CampusBusinessPlanTier,
  type SponsoredAdDestinationType,
} from "@/types/database";
import {
  getDefaultCtaLabel,
  normalizeDestinationUrl,
  normalizeTargetCampusInput,
} from "@/lib/sponsored-ads";
import {
  AI_PLANS,
  isPaidAiPlanId,
  resolveAiCheckoutAmount,
  type AiBillingCycle,
} from "@/lib/ai/plans";

const ALLOWED_EVENT_CATEGORIES = new Set([
  "Concert",
  "Student Party",
  "Technology Event",
  "Hackathon",
  "Career Fair",
  "Seminar",
  "Entrepreneurship",
  "Fashion Show",
]);

function resolveSafeCallbackPath(rawPath: unknown): string {
  if (typeof rawPath !== "string") return "/subscriptions";
  const trimmed = rawPath.trim();
  const basePath = trimmed.split("?")[0];
  if (
    /^\/(?:[a-z0-9_]{3,24}\/)?(?:subscriptions|discover|ads|opportunities)$/i.test(
      basePath
    ) ||
    /^\/(?:business\/dashboard|pricing)$/i.test(basePath)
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
      body.purpose === "promoted_post"
        ? "promoted_post"
        : body.purpose === "sponsored_event"
          ? "sponsored_event"
          : body.purpose === "jomvera_ai_plan"
            ? "jomvera_ai_plan"
            : "subscription";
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
    // JOMVERA SPONSORED ADS CHECKOUT (1 / 3 / 7 / 14 / 30-day promotions)
    // -------------------------------------------------------------------------
    if (purpose === "promoted_post") {
      const campaignPlanId = body.campaignPlanId;
      if (!isSponsoredAdCampaignId(campaignPlanId)) {
        return NextResponse.json(
          {
            error:
              "Choose a valid Sponsored Ads package: 1-day (₦2,000), 3-day (₦5,000), 7-day (₦10,000), 14-day (₦20,000), or 30-day (₦35,000).",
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
      const { label: targetCampus, campuses: targetCampuses } =
        normalizeTargetCampusInput(body.targetCampus);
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
            targetCampuses,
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

      const admin = createAdminClient();
      const { data: createdCampaign, error: campaignInsertError } = await admin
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
            target_campuses: targetCampuses,
            budget: campaign.amount,
            currency: campaign.currency,
            status: "pending_payment",
          },
        ])
        .select("id")
        .maybeSingle();

      if (campaignInsertError) {
        return NextResponse.json(
          {
            error:
              campaignInsertError.message ||
              "Unable to create your Sponsored Ad campaign record.",
          },
          { status: 500 }
        );
      }

      const callbackUrl = new URL(callbackPath, resolveAuthSiteUrl(request));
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
        message: "Sponsored Ad checkout ready. Redirecting to Paystack...",
        mode: getPaystackKeyMode(),
        purpose: "promoted_post",
        campaignId: createdCampaign?.id || null,
        campaignPlanId: campaign.id,
        campaignLabel: campaign.label,
        durationDays: campaign.durationDays,
        targetCampus,
        targetCampuses,
        amount: campaign.amount,
        currency: campaign.currency,
        authorization_url: paystackResponse.data.authorization_url,
        reference: paystackResponse.data.reference,
      });
    }

    // -------------------------------------------------------------------------
    // JOMVERA WEEKLY SPONSORED CAMPUS EVENT AD (₦10,000 ONE-TIME · 7 DAYS)
    // -------------------------------------------------------------------------
    if (purpose === "sponsored_event") {
      const title =
        typeof body.title === "string" ? body.title.trim().slice(0, 140) : "";
      const rawCategory =
        typeof body.category === "string" ? body.category.trim() : "Hackathon";
      const category = ALLOWED_EVENT_CATEGORIES.has(rawCategory)
        ? rawCategory
        : "Hackathon";
      const { label: campus } = normalizeTargetCampusInput(body.campus);
      const venue =
        typeof body.venue === "string" && body.venue.trim()
          ? body.venue.trim().slice(0, 140)
          : `${campus} Campus`;
      const dateLabel =
        typeof body.dateLabel === "string" && body.dateLabel.trim()
          ? body.dateLabel.trim().slice(0, 80)
          : "Upcoming";
      const organizer =
        typeof body.organizer === "string" && body.organizer.trim()
          ? body.organizer.trim().slice(0, 100)
          : "Campus Organiser";
      const ticketPrice =
        typeof body.ticketPrice === "string" && body.ticketPrice.trim()
          ? body.ticketPrice.trim().slice(0, 60)
          : "Free RSVP";
      const description =
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim().slice(0, 1000)
          : `${title} hosted by ${organizer} at ${venue}.`;
      const rawRegUrl =
        typeof body.registrationUrl === "string"
          ? body.registrationUrl.trim()
          : "";
      let registrationUrl: string | null = null;
      if (rawRegUrl) {
        const dest = normalizeDestinationUrl("website", rawRegUrl, title);
        if (!dest.ok) {
          return NextResponse.json(
            { error: "Enter a valid RSVP / ticket registration URL (e.g. https://...)." },
            { status: 400 }
          );
        }
        registrationUrl = dest.url;
      }

      if (title.length < 3) {
        return NextResponse.json(
          { error: "Enter an event title (at least 3 characters)." },
          { status: 400 }
        );
      }

      const selectedEventTier = resolveSponsoredEventTier(body.eventTierId);
      const eventAmount = selectedEventTier.amount;
      const eventDurationDays = selectedEventTier.durationDays;

      const imageUrl =
        typeof body.imageUrl === "string" &&
        /^https?:\/\//i.test(body.imageUrl.trim())
          ? body.imageUrl.trim()
          : "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80";

      const reference = `JMV_EVT_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
      const admin = createAdminClient();

      const { error: payInsertError } = await admin.from("payments").insert([
        {
          user_id: user.id,
          amount: eventAmount,
          currency: "NGN",
          reference,
          status: "pending",
          purpose: "sponsored_event",
          metadata: {
            title,
            category,
            campus,
            venue,
            dateLabel,
            organizer,
            ticketPrice,
            description,
            registrationUrl,
            imageUrl,
            eventTierId: selectedEventTier.id,
            reservedSeatsLabel: selectedEventTier.reservedSeatsLabel,
            durationDays: eventDurationDays,
            user_id: user.id,
            billing_email: billingEmail,
          },
        },
      ]);

      if (payInsertError) {
        return NextResponse.json(
          {
            error:
              payInsertError.message ||
              "Failed to record Sponsored Event payment.",
          },
          { status: 500 }
        );
      }

      const { data: createdEvent, error: evtInsertError } = await admin
        .from("campus_events")
        .insert([
          {
            organizer_id: user.id,
            title,
            category,
            organizer,
            campus,
            venue,
            date_label: dateLabel,
            ticket_price: ticketPrice,
            description,
            image_url: imageUrl,
            registration_url: registrationUrl,
            is_sponsored: true,
            attendees_count: 1,
            status: "pending_payment",
            payment_reference: reference,
            payment_status: "pending",
            amount_paid: eventAmount,
          },
        ])
        .select("id")
        .maybeSingle();

      if (evtInsertError) {
        return NextResponse.json(
          {
            error:
              evtInsertError.message ||
              "Failed to prepare Sponsored Event listing.",
          },
          { status: 500 }
        );
      }

      const eventCallbackPath =
        callbackPath === "/subscriptions" ? "/opportunities" : callbackPath;
      const callbackUrl = new URL(
        eventCallbackPath,
        resolveAuthSiteUrl(request)
      );
      callbackUrl.searchParams.set("payment", "success");
      callbackUrl.searchParams.set("reference", reference);
      callbackUrl.searchParams.set("purpose", "sponsored_event");

      let paystackResponse;
      try {
        paystackResponse = await initializePaystackTransaction({
          email: billingEmail,
          amount: eventAmount,
          reference,
          callback_url: callbackUrl.toString(),
          metadata: {
            user_id: user.id,
            purpose: "sponsored_event",
            eventId: createdEvent?.id || null,
            title,
            campus,
            eventTierId: selectedEventTier.id,
            reservedSeatsLabel: selectedEventTier.reservedSeatsLabel,
            durationDays: eventDurationDays,
          },
        });
      } catch (initError: unknown) {
        await admin
          .from("payments")
          .update({ status: "failed" })
          .eq("reference", reference);
        if (createdEvent?.id) {
          await admin
            .from("campus_events")
            .delete()
            .eq("id", createdEvent.id);
        }
        throw initError;
      }

      return NextResponse.json({
        success: true,
        message: `Redirecting to Paystack for ₦${eventAmount.toLocaleString()} Sponsored Event checkout (${selectedEventTier.reservedSeatsLabel})...`,
        mode: getPaystackKeyMode(),
        purpose: "sponsored_event",
        eventId: createdEvent?.id || null,
        eventTierId: selectedEventTier.id,
        reservedSeatsLabel: selectedEventTier.reservedSeatsLabel,
        durationDays: eventDurationDays,
        amount: eventAmount,
        currency: "NGN",
        authorization_url: paystackResponse.data.authorization_url,
        reference: paystackResponse.data.reference,
      });
    }

    // -------------------------------------------------------------------------
    // JOMVERA AI PRICING CHECKOUT (Basic ₦2,000/mo · Premium ₦4,000/mo · Sprint ₦1,000)
    // Stored under payments.purpose = 'subscription' with metadata.productScope = 'jomvera_ai'
    // -------------------------------------------------------------------------
    if (purpose === "jomvera_ai_plan") {
      const aiPlanId = body.aiPlanId;
      if (!isPaidAiPlanId(aiPlanId)) {
        return NextResponse.json(
          {
            error:
              "Choose a valid Jomvera AI plan: Basic (₦2,000/mo), Premium (₦4,000/mo), or 7-Day Sprint Pass (₦1,000).",
          },
          { status: 400 }
        );
      }

      const requestedCycle: AiBillingCycle =
        body.billingCycle === "yearly"
          ? "yearly"
          : body.billingCycle === "one_time"
            ? "one_time"
            : "monthly";
      const plan = AI_PLANS[aiPlanId];
      const resolved = resolveAiCheckoutAmount(aiPlanId, requestedCycle);
      const reference = `JMV_AI_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;

      const { error: dbError } = await supabase.from("payments").insert([
        {
          user_id: user.id,
          amount: resolved.amount,
          currency: plan.currency,
          reference,
          status: "pending",
          purpose: "subscription",
          metadata: {
            productScope: "jomvera_ai",
            aiPlanId,
            planName: plan.name,
            billingCycle: resolved.cycle,
            durationDays: resolved.durationDays,
            user_id: user.id,
            billing_email: billingEmail,
          },
        },
      ]);

      if (dbError) {
        return NextResponse.json(
          { error: "Failed to record AI plan transaction." },
          { status: 500 }
        );
      }

      const aiCallbackPath =
        callbackPath === "/subscriptions" ? "/subscriptions" : callbackPath;
      const callbackUrl = new URL(aiCallbackPath, resolveAuthSiteUrl(request));
      callbackUrl.searchParams.set("payment", "success");
      callbackUrl.searchParams.set("reference", reference);
      callbackUrl.searchParams.set("purpose", "jomvera_ai_plan");

      let paystackResponse;
      try {
        paystackResponse = await initializePaystackTransaction({
          email: billingEmail,
          amount: resolved.amount,
          reference,
          callback_url: callbackUrl.toString(),
          metadata: {
            user_id: user.id,
            productScope: "jomvera_ai",
            aiPlanId,
            planName: plan.name,
            billingCycle: resolved.cycle,
            durationDays: resolved.durationDays,
            purpose: "subscription",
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
        purpose: "jomvera_ai_plan",
        aiPlanId,
        billingCycle: resolved.cycle,
        amount: resolved.amount,
        currency: plan.currency,
        authorization_url: paystackResponse.data.authorization_url,
        reference: paystackResponse.data.reference,
      });
    }

    // -------------------------------------------------------------------------
    // MONTHLY SUBSCRIPTION CHECKOUT (Jomvera Profile Premium ₦1,500/mo & Campus Business Listing)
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
            "Account-wide Business conversions are not open yet. Create a Campus Business Profile from Discover (Basic ₦8,000/mo or Premium ₦12,000/mo), subscribe to Jomvera Profile Premium (₦1,500/month), or launch Sponsored Ads.",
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
            "Choose a supported monthly plan: Jomvera Profile Premium (₦1,500/month) or Campus Business Profile (Basic ₦8,000/month · Premium ₦12,000/month).",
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
    const businessPlanTier: CampusBusinessPlanTier =
      body.businessPlanTier === "premium" ? "premium" : "basic";
    const resolvedCampusBusinessPlan = isCampusBusinessListing
      ? CAMPUS_BUSINESS_PLANS[businessPlanTier]
      : null;
    const checkoutAmount = resolvedCampusBusinessPlan
      ? resolvedCampusBusinessPlan.amount
      : plan.amount;
    // Do not bind a fixed legacy Paystack plan code to variable Basic/Premium Campus Business listings
    // so Paystack always charges the exact ₦8,000 (Basic) or ₦12,000 (Premium) amount.
    const planCode = isCampusBusinessListing
      ? undefined
      : await ensurePaystackMonthlyPlanCode(planTier);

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
        amount: checkoutAmount,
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
            ? {
                businessScope: "campus_listing",
                businessPlanTier,
                businessPlanName: resolvedCampusBusinessPlan?.name,
                businessPlanAmount: checkoutAmount,
              }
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

    const callbackUrl = new URL(callbackPath, resolveAuthSiteUrl(request));
    callbackUrl.searchParams.set("payment", "success");
    callbackUrl.searchParams.set("reference", reference);
    if (isCampusBusinessListing) {
      callbackUrl.searchParams.set("purpose", "business_listing");
      callbackUrl.searchParams.set("businessPlan", businessPlanTier);
    }
    if (businessSlug) {
      callbackUrl.searchParams.set("businessSlug", businessSlug);
    }

    let paystackResponse;
    try {
      paystackResponse = await initializePaystackTransaction({
        email: billingEmail,
        amount: checkoutAmount,
        reference,
        planCode,
        callback_url: callbackUrl.toString(),
        metadata: {
          user_id: user.id,
          planTier,
          billingCycle: "monthly",
          purpose: "subscription",
          ...(isCampusBusinessListing
            ? {
                businessScope: "campus_listing",
                businessPlanTier,
                businessPlanName: resolvedCampusBusinessPlan?.name,
                businessPlanAmount: checkoutAmount,
              }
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
      ...(isCampusBusinessListing
        ? {
            businessPlanTier,
            businessPlanName: resolvedCampusBusinessPlan?.name,
          }
        : {}),
      planCode: planCode || null,
      amount: checkoutAmount,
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
