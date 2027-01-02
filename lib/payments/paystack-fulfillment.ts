import { createAdminClient } from "@/lib/supabase/admin";
import {
  addMonthlyPeriod,
  isPaidSubscriptionTier,
  isSponsoredAdCampaignId,
} from "@/lib/subscriptions";
import {
  resolveSponsoredEventTier,
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
} from "@/types/database";
import {
  formatAdFormatLabel,
  normalizeTargetCampusInput,
} from "@/lib/sponsored-ads";
import { extractHashtags, extractMentions } from "@/lib/jomvera-social";
import { sendPushToUser } from "@/lib/notifications/web-push-sender";
import {
  AI_PLANS,
  isPaidAiPlanId,
  resolveAiCheckoutAmount,
  type AiBillingCycle,
  type PaidAiPlanId,
} from "@/lib/ai/plans";

export interface StoredPaymentRecord {
  id: string;
  user_id: string;
  reference: string;
  amount: number | string;
  currency: string;
  purpose: string;
  status: string;
  metadata: unknown;
}

export interface VerifiedChargePayload {
  status?: unknown;
  amount?: unknown;
  currency?: unknown;
  channel?: unknown;
  paid_at?: unknown;
  customer?: { customer_code?: unknown } | unknown;
  raw: Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export type SponsoredAdFulfillmentResult =
  | {
      ok: true;
      campaignId: string | null;
      postId: string | null;
      campaignPlanId: string;
      campaignLabel: string;
      durationDays: number;
      paidAt: string;
      expiresAt: string;
    }
  | { ok: false; statusCode: number; error: string };

/**
 * Idempotent fulfillment for Jomvera Sponsored Ads payments.
 * Safe to invoke from BOTH `/api/payments/paystack/webhook` (`charge.success`)
 * AND `/api/payments/paystack/verify` in any order — guarantees the campaign is
 * activated and the live Sponsored Post is published into `public.posts` exactly once.
 */
export async function fulfillSponsoredAdPayment(
  admin: ReturnType<typeof createAdminClient>,
  payment: StoredPaymentRecord,
  charge: VerifiedChargePayload
): Promise<SponsoredAdFulfillmentResult> {
  const metadata = asRecord(payment.metadata);
  const campaignPlanId = metadata.campaignPlanId;
  const expectedKobo = Math.round(Number(payment.amount) * 100);

  if (
    !isSponsoredAdCampaignId(campaignPlanId) ||
    charge.status !== "success" ||
    Number(charge.amount) !== expectedKobo ||
    String(charge.currency || "").toUpperCase() !==
      String(payment.currency || "NGN").toUpperCase()
  ) {
    return {
      ok: false,
      statusCode: 400,
      error:
        "The verified transaction does not match this Sponsored Ads campaign.",
    };
  }

  const campaign = SPONSORED_AD_CAMPAIGNS[campaignPlanId];
  const paidAtIso =
    typeof charge.paid_at === "string" && charge.paid_at
      ? charge.paid_at
      : new Date().toISOString();
  const parsedStart = new Date(paidAtIso);
  const validStartDate = Number.isNaN(parsedStart.getTime())
    ? new Date()
    : parsedStart;
  const expiresAt = new Date(
    validStartDate.getTime() + campaign.durationDays * 24 * 60 * 60 * 1000
  );
  const wasAlreadyPaid = payment.status === "success";

  const { error: paymentUpdateError } = await admin
    .from("payments")
    .update({
      status: "success",
      channel: typeof charge.channel === "string" ? charge.channel : null,
      paid_at: paidAtIso,
      paystack_response: charge.raw,
    })
    .eq("id", payment.id);

  if (paymentUpdateError) {
    return {
      ok: false,
      statusCode: 500,
      error: `Payment verified, but could not update its record: ${paymentUpdateError.message}`,
    };
  }

  const adFormat =
    typeof metadata.adFormat === "string" &&
    [
      "sponsored_post",
      "featured_business",
      "promotional_video",
      "campus_campaign",
      "event_promotion",
    ].includes(metadata.adFormat)
      ? metadata.adFormat
      : "sponsored_post";
  const brandName =
    typeof metadata.brandName === "string" && metadata.brandName.trim()
      ? metadata.brandName.trim()
      : "Jomvera Sponsored Campaign";
  const { label: targetCampus, campuses: normalizedCampuses } =
    normalizeTargetCampusInput(metadata.targetCampus);
  const targetCampuses =
    Array.isArray(metadata.targetCampuses) && metadata.targetCampuses.length > 0
      ? metadata.targetCampuses.filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0
        )
      : normalizedCampuses;
  const caption =
    typeof metadata.caption === "string" && metadata.caption.trim()
      ? metadata.caption.trim()
      : `${brandName} — Sponsored campus promotion`;
  const mediaUrl =
    typeof metadata.mediaUrl === "string" && metadata.mediaUrl.trim()
      ? metadata.mediaUrl.trim()
      : null;
  const mediaType: "none" | "image" | "video" =
    metadata.mediaType === "image" || metadata.mediaType === "video"
      ? metadata.mediaType
      : "none";
  const mediaStoragePath =
    typeof metadata.mediaStoragePath === "string" &&
    metadata.mediaStoragePath.trim()
      ? metadata.mediaStoragePath.trim()
      : null;
  const destinationType =
    metadata.destinationType === "whatsapp" ||
    metadata.destinationType === "contact"
      ? metadata.destinationType
      : "website";
  const destinationUrl =
    typeof metadata.destinationUrl === "string" &&
    metadata.destinationUrl.trim()
      ? metadata.destinationUrl.trim()
      : "/discover";
  const ctaLabel =
    typeof metadata.ctaLabel === "string" && metadata.ctaLabel.trim()
      ? metadata.ctaLabel.trim()
      : "Learn More";

  // 1. Find or create the campaign record idempotently
  const { data: existingCampaign } = await admin
    .from("campus_ad_campaigns")
    .select("id, post_id, status")
    .eq("payment_reference", payment.reference)
    .eq("advertiser_id", payment.user_id)
    .maybeSingle();

  let campaignId = existingCampaign?.id || null;
  let publishedPostId = existingCampaign?.post_id || null;

  if (!campaignId) {
    const { data: insertedCampaign } = await admin
      .from("campus_ad_campaigns")
      .insert([
        {
          advertiser_id: payment.user_id,
          ad_format: adFormat,
          title: `${brandName} (${campaign.label})`,
          brand_name: brandName,
          caption,
          campaign_plan_id: campaign.id,
          duration_days: campaign.durationDays,
          media_url: mediaUrl,
          media_type: mediaType,
          media_storage_path: mediaStoragePath,
          destination_type: destinationType,
          destination_url: destinationUrl,
          cta_label: ctaLabel,
          payment_reference: payment.reference,
          payment_status: "paid",
          target_campuses: targetCampuses,
          budget: campaign.amount,
          currency: campaign.currency,
          status: "active",
          starts_at: validStartDate.toISOString(),
          ends_at: expiresAt.toISOString(),
        },
      ])
      .select("id")
      .maybeSingle();
    campaignId = insertedCampaign?.id || null;
  }

  // 2. Publish the live Sponsored Post if it has not been published yet
  // (Handles webhook-before-verify and verify-before-webhook cleanly without duplicates!)
  if (!publishedPostId) {
    const postContentType =
      mediaType === "video"
        ? "short_video"
        : mediaType === "image"
          ? "image"
          : "text";
    const mediaItems =
      mediaUrl && (mediaType === "image" || mediaType === "video")
        ? [
            {
              id: `ad-media-${Date.now()}`,
              url: mediaUrl,
              type: mediaType,
              provider: mediaStoragePath ? "supabase" : "external",
              ...(mediaStoragePath ? { storagePath: mediaStoragePath } : {}),
            },
          ]
        : [];

    const { data: createdPost } = await admin
      .from("posts")
      .insert([
        {
          author_id: payment.user_id,
          pillar: "earnings",
          content_type: postContentType,
          content: caption,
          media_url: mediaUrl,
          media_type: mediaType,
          media_items: mediaItems,
          storage_provider: mediaStoragePath ? "supabase" : "external",
          storage_path: mediaStoragePath,
          expires_at: mediaType === "video" ? expiresAt.toISOString() : null,
          deletion_status: "active",
          hashtags: extractHashtags(caption),
          mentions: extractMentions(caption),
          status: "published",
          is_sponsored: true,
          target_campus: targetCampus,
          sponsor_meta: {
            campaignId,
            adFormat: formatAdFormatLabel(adFormat),
            ctaLabel,
            ctaHref: destinationUrl,
            destinationType,
            durationDays: campaign.durationDays,
            targetCampuses,
          },
        },
      ])
      .select("id")
      .maybeSingle();

    publishedPostId = createdPost?.id || null;
  }

  if (campaignId) {
    const shouldActivate =
      !existingCampaign || existingCampaign.status === "pending_payment";
    await admin
      .from("campus_ad_campaigns")
      .update({
        payment_status: "paid",
        ...(shouldActivate
          ? {
              status: "active",
              starts_at: validStartDate.toISOString(),
              ends_at: expiresAt.toISOString(),
            }
          : {}),
        ...(publishedPostId ? { post_id: publishedPostId } : {}),
      })
      .eq("id", campaignId);
  }

  if (!wasAlreadyPaid) {
    const adTitle = "Sponsored Ad Campaign Active!";
    const adMessage = `Your ${campaign.label} (₦${campaign.amount.toLocaleString("en-NG")}) for ${brandName} targeting ${targetCampus} is now live on Jomvera.`;
    await admin.from("notifications").insert([
      {
        user_id: payment.user_id,
        title: adTitle,
        message: adMessage,
        type: "success",
      },
    ]);
    await sendPushToUser(payment.user_id, {
      title: adTitle,
      body: adMessage,
      url: publishedPostId ? `/post/${encodeURIComponent(publishedPostId)}` : "/ads",
      tag: `payment-${payment.reference}`,
      topic: "payments",
    });
  }

  return {
    ok: true,
    campaignId,
    postId: publishedPostId,
    campaignPlanId: campaign.id,
    campaignLabel: campaign.label,
    durationDays: campaign.durationDays,
    paidAt: paidAtIso,
    expiresAt: expiresAt.toISOString(),
  };
}

export type SubscriptionFulfillmentResult =
  | {
      ok: true;
      planTier: "CREATOR_PRO" | "BUSINESS";
      paidAt: string;
      expiresAt: string;
      businessSlug: string | null;
    }
  | { ok: false; statusCode: number; error: string };

/**
 * Idempotent fulfillment for Jomvera Monthly Subscriptions (Creator Pro / Business).
 * Safe to invoke from BOTH `/api/payments/paystack/webhook` AND `/api/payments/paystack/verify`.
 */
export async function fulfillSubscriptionPayment(
  admin: ReturnType<typeof createAdminClient>,
  payment: StoredPaymentRecord,
  charge: VerifiedChargePayload
): Promise<SubscriptionFulfillmentResult> {
  const metadata = asRecord(payment.metadata);
  const planTier = metadata.planTier;
  const expectedKobo = Math.round(Number(payment.amount) * 100);

  if (
    !isPaidSubscriptionTier(planTier) ||
    charge.status !== "success" ||
    Number(charge.amount) !== expectedKobo ||
    String(charge.currency || "").toUpperCase() !==
      String(payment.currency || "NGN").toUpperCase()
  ) {
    return {
      ok: false,
      statusCode: 400,
      error: "The verified transaction does not match this subscription.",
    };
  }

  const plan = SUBSCRIPTION_PLANS[planTier];
  const paidAtIso =
    typeof charge.paid_at === "string" && charge.paid_at
      ? charge.paid_at
      : new Date().toISOString();
  const parsedStart = new Date(paidAtIso);
  const validStartDate = Number.isNaN(parsedStart.getTime())
    ? new Date()
    : parsedStart;
  const expiresAt = addMonthlyPeriod(validStartDate);
  const wasAlreadyPaid = payment.status === "success";

  const customerRecord = asRecord(charge.customer);
  const customerCode =
    typeof customerRecord.customer_code === "string"
      ? customerRecord.customer_code
      : null;

  const { error: paymentUpdateError } = await admin
    .from("payments")
    .update({
      status: "success",
      channel: typeof charge.channel === "string" ? charge.channel : null,
      paid_at: paidAtIso,
      paystack_response: charge.raw,
    })
    .eq("id", payment.id);

  if (paymentUpdateError) {
    return {
      ok: false,
      statusCode: 500,
      error: `Payment verified, but could not update its record: ${paymentUpdateError.message}`,
    };
  }

  // Insert subscription idempotently keyed by payment_reference
  const { data: existingSub } = await admin
    .from("subscriptions")
    .select("id")
    .eq("payment_reference", payment.reference)
    .maybeSingle();

  const recordedAmount = Number(payment.amount) || plan.amount;

  if (!existingSub) {
    const { error: subscriptionError } = await admin
      .from("subscriptions")
      .insert([
        {
          user_id: payment.user_id,
          plan_tier: planTier,
          billing_cycle: "monthly",
          amount: recordedAmount,
          currency: plan.currency,
          status: "active",
          payment_reference: payment.reference,
          paystack_customer_code: customerCode,
          starts_at: validStartDate.toISOString(),
          expires_at: expiresAt.toISOString(),
        },
      ]);

    if (subscriptionError && subscriptionError.code !== "23505") {
      return {
        ok: false,
        statusCode: 500,
        error: `Payment verified, but could not activate the subscription: ${subscriptionError.message}`,
      };
    }
  } else if (customerCode) {
    await admin
      .from("subscriptions")
      .update({ paystack_customer_code: customerCode })
      .eq("id", existingSub.id)
      .is("paystack_customer_code", null);
  }

  const isCampusBusinessListing =
    planTier === "BUSINESS" && metadata.businessScope === "campus_listing";
  const businessId =
    typeof metadata.businessId === "string" ? metadata.businessId.trim() : "";
  const businessSlug =
    typeof metadata.businessSlug === "string"
      ? metadata.businessSlug.trim()
      : "";
  const businessName =
    typeof metadata.businessName === "string"
      ? metadata.businessName.trim()
      : "Your Campus Business";

  if (isCampusBusinessListing) {
    const businessPlanTier =
      metadata.businessPlanTier === "premium" ? "premium" : "basic";
    const isPremiumListing = businessPlanTier === "premium";
    const formattedPrice = `₦${recordedAmount.toLocaleString("en-NG")}/month`;

    // Campus Business Profile Listing (Basic ₦8,000/mo or Premium ₦12,000/mo):
    // Activates ONLY the business record in the Campus Businesses feed —
    // NEVER alters the user's personal profile role, tier, or badge.
    const businessUpdates = {
      is_active: true,
      is_verified: true,
      is_featured: isPremiumListing,
      subscription_status: "active",
      subscription_expires_at: expiresAt.toISOString(),
      payment_reference: payment.reference,
      updated_at: new Date().toISOString(),
    };

    if (businessId) {
      await admin
        .from("businesses")
        .update(businessUpdates)
        .eq("id", businessId)
        .eq("owner_id", payment.user_id);
    } else if (businessSlug) {
      await admin
        .from("businesses")
        .update(businessUpdates)
        .eq("slug", businessSlug)
        .eq("owner_id", payment.user_id);
    } else {
      await admin
        .from("businesses")
        .update(businessUpdates)
        .eq("payment_reference", payment.reference)
        .eq("owner_id", payment.user_id);
    }

    if (!wasAlreadyPaid) {
      const bizTitle = isPremiumListing
        ? "Premium Campus Business Live!"
        : "Campus Business Profile Live!";
      const bizMessage = `${businessName} is now live and verified in the Campus Businesses feed on your ${
        isPremiumListing ? "Premium" : "Basic"
      } (${formattedPrice}) plan.`;
      await admin.from("notifications").insert([
        {
          user_id: payment.user_id,
          title: bizTitle,
          message: bizMessage,
          type: "success",
        },
      ]);
      await sendPushToUser(payment.user_id, {
        title: bizTitle,
        body: bizMessage,
        url: businessSlug
          ? `/discover/${encodeURIComponent(businessSlug)}`
          : "/discover",
        tag: `payment-${payment.reference}`,
        topic: "payments",
      });
    }

    return {
      ok: true,
      planTier,
      paidAt: paidAtIso,
      expiresAt: expiresAt.toISOString(),
      businessSlug: businessSlug || null,
    };
  }

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", payment.user_id)
    .maybeSingle();

  const profileUpdates: Record<string, unknown> = {
    subscription_tier: planTier,
    is_verified: true,
    updated_at: new Date().toISOString(),
  };
  if (planTier === "BUSINESS") {
    if (existingProfile?.role !== "super_admin") {
      profileUpdates.role = "business";
    }
    if (
      typeof metadata.businessCategory === "string" &&
      metadata.businessCategory.trim()
    ) {
      profileUpdates.business_category = metadata.businessCategory
        .trim()
        .slice(0, 60);
    }
  } else if (
    planTier === "CREATOR_PRO" &&
    existingProfile?.role !== "super_admin"
  ) {
    profileUpdates.role = "creator_pro";
  }

  const { error: profileUpdateError } = await admin
    .from("profiles")
    .update(profileUpdates)
    .eq("id", payment.user_id);

  if (profileUpdateError) {
    return {
      ok: false,
      statusCode: 500,
      error: `Payment recorded, but profile verification could not be activated: ${profileUpdateError.message}`,
    };
  }

  if (planTier === "BUSINESS") {
    await admin
      .from("businesses")
      .update({ is_verified: true })
      .eq("owner_id", payment.user_id);
  }

  if (!wasAlreadyPaid) {
    const subTitle =
      planTier === "BUSINESS"
        ? "Business Profile Activated!"
        : "Creator Pro Activated! Light Yellow Badge Awarded";
    const subMessage =
      planTier === "BUSINESS"
        ? "Your Jomvera Business Profile subscription is now active with a verified blue business badge."
        : `Your ${plan.name} (₦1,500/month) plan is now active! Your Light Yellow verified badge, priority campus audience reach, and Creator Studio analytics are unlocked.`;
    await admin.from("notifications").insert([
      {
        user_id: payment.user_id,
        title: subTitle,
        message: subMessage,
        type: "success",
      },
    ]);
    await sendPushToUser(payment.user_id, {
      title: subTitle,
      body: subMessage,
      url: "/subscriptions",
      tag: `payment-${payment.reference}`,
      topic: "payments",
    });
  }

  return {
    ok: true,
    planTier,
    paidAt: paidAtIso,
    expiresAt: expiresAt.toISOString(),
    businessSlug: businessSlug || null,
  };
}

export type SponsoredEventFulfillmentResult =
  | {
      ok: true;
      eventId: string | null;
      title: string;
      durationDays: number;
      paidAt: string;
      expiresAt: string;
    }
  | {
      ok: false;
      statusCode: number;
      error: string;
    };

export const SPONSORED_EVENT_WEEKLY_AMOUNT_NGN = 50000;
export const SPONSORED_EVENT_DURATION_DAYS = 7;

export async function fulfillSponsoredEventPayment(
  admin: ReturnType<typeof createAdminClient>,
  payment: StoredPaymentRecord,
  charge: VerifiedChargePayload
): Promise<SponsoredEventFulfillmentResult> {
  const metadata = asRecord(payment.metadata);
  const selectedTier = resolveSponsoredEventTier(metadata.eventTierId);
  const expectedAmountNgn =
    Number(payment.amount) >= SPONSORED_EVENT_WEEKLY_AMOUNT_NGN
      ? Number(payment.amount)
      : selectedTier.amount;
  const durationDays =
    Number(metadata.durationDays) > 0
      ? Number(metadata.durationDays)
      : selectedTier.durationDays;
  const reservedSeatsLabel =
    typeof metadata.reservedSeatsLabel === "string" &&
    metadata.reservedSeatsLabel.trim()
      ? metadata.reservedSeatsLabel.trim()
      : selectedTier.reservedSeatsLabel;
  const expectedKobo = expectedAmountNgn * 100;
  const paidKobo = Number(charge.amount);
  const currency =
    typeof charge.currency === "string"
      ? charge.currency.toUpperCase()
      : "NGN";

  if (charge.status !== "success") {
    return {
      ok: false,
      statusCode: 400,
      error: "Paystack transaction was not successful.",
    };
  }

  if (
    !Number.isFinite(paidKobo) ||
    paidKobo < expectedKobo ||
    currency !== "NGN"
  ) {
    return {
      ok: false,
      statusCode: 400,
      error: `Payment amount or currency did not match the ₦${expectedAmountNgn.toLocaleString()} Sponsored Event fee.`,
    };
  }

  const paidAtIso =
    typeof charge.paid_at === "string" && charge.paid_at
      ? charge.paid_at
      : new Date().toISOString();
  const startDate = new Date(paidAtIso);
  const validStartDate = Number.isNaN(startDate.getTime())
    ? new Date()
    : startDate;
  const expiresAt = new Date(
    validStartDate.getTime() + durationDays * 24 * 60 * 60 * 1000
  );

  const wasAlreadyPaid = payment.status === "success";

  const { error: paymentUpdateError } = await admin
    .from("payments")
    .update({
      status: "success",
      channel: typeof charge.channel === "string" ? charge.channel : null,
      paid_at: paidAtIso,
      paystack_response: charge.raw,
    })
    .eq("id", payment.id);

  if (paymentUpdateError) {
    return {
      ok: false,
      statusCode: 500,
      error: `Payment verified, but could not update its record: ${paymentUpdateError.message}`,
    };
  }

  const title =
    typeof metadata.title === "string" && metadata.title.trim()
      ? metadata.title.trim()
      : "Sponsored Campus Event";
  const category =
    typeof metadata.category === "string" && metadata.category.trim()
      ? metadata.category.trim()
      : "Hackathon";
  const organizer =
    typeof metadata.organizer === "string" && metadata.organizer.trim()
      ? metadata.organizer.trim()
      : "Campus Organiser";
  const campus =
    typeof metadata.campus === "string" && metadata.campus.trim()
      ? metadata.campus.trim()
      : "All Campuses in Nigeria";
  const venue =
    typeof metadata.venue === "string" && metadata.venue.trim()
      ? metadata.venue.trim()
      : `${campus} Campus`;
  const dateLabel =
    typeof metadata.dateLabel === "string" && metadata.dateLabel.trim()
      ? metadata.dateLabel.trim()
      : "This Week";
  const ticketPrice =
    typeof metadata.ticketPrice === "string" && metadata.ticketPrice.trim()
      ? metadata.ticketPrice.trim()
      : "Free RSVP";
  const description =
    typeof metadata.description === "string" && metadata.description.trim()
      ? metadata.description.trim()
      : "Sponsored campus event promoted on Jomvera.";
  const registrationUrl =
    typeof metadata.registrationUrl === "string" &&
    metadata.registrationUrl.trim()
      ? metadata.registrationUrl.trim()
      : null;
  const imageUrl =
    typeof metadata.imageUrl === "string" && metadata.imageUrl.trim()
      ? metadata.imageUrl.trim()
      : "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80";

  const { data: existingEvent } = await admin
    .from("campus_events")
    .select("id")
    .eq("payment_reference", payment.reference)
    .eq("organizer_id", payment.user_id)
    .maybeSingle();

  let eventId = existingEvent?.id || null;

  if (eventId) {
    await admin
      .from("campus_events")
      .update({
        status: "published",
        is_sponsored: true,
        payment_status: "paid",
        amount_paid: expectedAmountNgn,
        starts_at: validStartDate.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .eq("id", eventId);
  } else {
    const { data: insertedEvent } = await admin
      .from("campus_events")
      .insert([
        {
          organizer_id: payment.user_id,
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
          status: "published",
          payment_reference: payment.reference,
          payment_status: "paid",
          amount_paid: expectedAmountNgn,
          starts_at: validStartDate.toISOString(),
          expires_at: expiresAt.toISOString(),
        },
      ])
      .select("id")
      .maybeSingle();
    eventId = insertedEvent?.id || null;
  }

  if (!wasAlreadyPaid) {
    const evtTitle = "Sponsored Campus Event Live!";
    const evtMessage = `"${title}" is now live as a ${durationDays}-day Sponsored Event (₦${expectedAmountNgn.toLocaleString()} · ${reservedSeatsLabel}).`;
    await admin.from("notifications").insert([
      {
        user_id: payment.user_id,
        title: evtTitle,
        message: evtMessage,
        type: "success",
      },
    ]);
    await sendPushToUser(payment.user_id, {
      title: evtTitle,
      body: evtMessage,
      url: "/discover?view=events",
      tag: `payment-${payment.reference}`,
      topic: "payments",
    });
  }

  return {
    ok: true,
    eventId,
    title,
    durationDays,
    paidAt: paidAtIso,
    expiresAt: expiresAt.toISOString(),
  };
}

export type AiPlanFulfillmentResult =
  | {
      ok: true;
      planId: PaidAiPlanId;
      planName: string;
      billingCycle: AiBillingCycle;
      durationDays: number;
      paidAt: string;
      expiresAt: string;
      includedVerifiedBadge: boolean;
    }
  | { ok: false; statusCode: number; error: string };

/**
 * Idempotent fulfillment for Jomvera AI Pricing Plans (Basic / Premium / 7-Day Sprint Pass).
 * Safe to invoke from BOTH `/api/payments/paystack/webhook` AND `/api/payments/paystack/verify`.
 */
export async function fulfillAiPlanPayment(
  admin: ReturnType<typeof createAdminClient>,
  payment: StoredPaymentRecord,
  charge: VerifiedChargePayload
): Promise<AiPlanFulfillmentResult> {
  const metadata = asRecord(payment.metadata);
  const rawPlanId = metadata.aiPlanId;
  const rawCycle: AiBillingCycle =
    metadata.billingCycle === "yearly"
      ? "yearly"
      : metadata.billingCycle === "one_time"
        ? "one_time"
        : "monthly";
  const expectedKobo = Math.round(Number(payment.amount) * 100);

  if (
    !isPaidAiPlanId(rawPlanId) ||
    charge.status !== "success" ||
    Number(charge.amount) !== expectedKobo ||
    String(charge.currency || "").toUpperCase() !==
      String(payment.currency || "NGN").toUpperCase()
  ) {
    return {
      ok: false,
      statusCode: 400,
      error: "The verified transaction does not match this Jomvera AI plan.",
    };
  }

  const plan = AI_PLANS[rawPlanId];
  const resolved = resolveAiCheckoutAmount(rawPlanId, rawCycle);
  const paidAtIso =
    typeof charge.paid_at === "string" && charge.paid_at
      ? charge.paid_at
      : new Date().toISOString();
  const parsedStart = new Date(paidAtIso);
  const validStartDate = Number.isNaN(parsedStart.getTime())
    ? new Date()
    : parsedStart;
  const expiresAt = new Date(
    validStartDate.getTime() + resolved.durationDays * 24 * 60 * 60 * 1000
  );
  const wasAlreadyPaid = payment.status === "success";
  const customerRecord = asRecord(charge.customer);
  const customerCode =
    typeof customerRecord.customer_code === "string"
      ? customerRecord.customer_code
      : null;

  const { error: paymentUpdateError } = await admin
    .from("payments")
    .update({
      status: "success",
      channel: typeof charge.channel === "string" ? charge.channel : null,
      paid_at: paidAtIso,
      paystack_response: charge.raw,
    })
    .eq("id", payment.id);

  if (paymentUpdateError) {
    return {
      ok: false,
      statusCode: 500,
      error: `Payment verified, but could not update its record: ${paymentUpdateError.message}`,
    };
  }

  const { data: existingSub } = await admin
    .from("ai_subscriptions")
    .select("id, expires_at")
    .eq("payment_reference", payment.reference)
    .maybeSingle();

  let effectiveExpiresAt = expiresAt.toISOString();
  if (!existingSub) {
    const { error: subErr } = await admin.from("ai_subscriptions").insert([
      {
        user_id: payment.user_id,
        plan_id: rawPlanId,
        billing_cycle: resolved.cycle,
        amount: Number(payment.amount) || resolved.amount,
        currency: plan.currency,
        status: "active",
        payment_reference: payment.reference,
        paystack_customer_code: customerCode,
        starts_at: validStartDate.toISOString(),
        expires_at: effectiveExpiresAt,
      },
    ]);
    if (subErr && subErr.code !== "23505") {
      return {
        ok: false,
        statusCode: 500,
        error: `Payment verified, but could not activate your AI plan: ${subErr.message}`,
      };
    }
  } else if (typeof existingSub.expires_at === "string") {
    effectiveExpiresAt = existingSub.expires_at;
  }

  // Jomvera AI Premium bundles Creator Pro Yellow Verified Badge
  if (plan.includesVerifiedBadge) {
    await admin
      .from("profiles")
      .update({
        subscription_tier: "CREATOR_PRO",
        is_verified: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.user_id);
  }

  if (!wasAlreadyPaid) {
    const title = `${plan.name} Activated!`;
    const badgeNote = plan.includesVerifiedBadge
      ? " Your Yellow Verified Badge is also active."
      : "";
    const message = `You're now on ${plan.name} (${plan.limits.chatLabel}, ${plan.limits.sopLabel}, ${plan.limits.exportLabel}).${badgeNote}`;
    await admin.from("notifications").insert([
      {
        user_id: payment.user_id,
        title,
        message,
        type: "success",
      },
    ]);
    await sendPushToUser(payment.user_id, {
      title,
      body: message,
      url: "/opportunities",
      tag: `ai-plan-${payment.reference}`,
      topic: "payments",
    });
  }

  return {
    ok: true,
    planId: rawPlanId,
    planName: plan.name,
    billingCycle: resolved.cycle,
    durationDays: resolved.durationDays,
    paidAt: paidAtIso,
    expiresAt: effectiveExpiresAt,
    includedVerifiedBadge: plan.includesVerifiedBadge,
  };
}
