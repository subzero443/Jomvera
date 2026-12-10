import { createAdminClient } from "@/lib/supabase/admin";
import {
  addMonthlyPeriod,
  isPaidSubscriptionTier,
  isSponsoredAdCampaignId,
} from "@/lib/subscriptions";
import {
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
} from "@/types/database";
import { formatAdFormatLabel } from "@/lib/sponsored-ads";
import { extractHashtags, extractMentions } from "@/lib/jomvera-social";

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
  const targetCampus =
    typeof metadata.targetCampus === "string" && metadata.targetCampus.trim()
      ? metadata.targetCampus.trim()
      : "FUTA";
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
          target_campuses: [targetCampus],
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
            targetCampuses: [targetCampus],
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
    await admin.from("notifications").insert([
      {
        user_id: payment.user_id,
        title: "Sponsored Ad Campaign Active!",
        message: `Your ${campaign.label} (₦${campaign.amount.toLocaleString("en-NG")}) for ${brandName} targeting ${targetCampus} is now live on Jomvera.`,
        type: "success",
      },
    ]);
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

  if (!existingSub) {
    const { error: subscriptionError } = await admin
      .from("subscriptions")
      .insert([
        {
          user_id: payment.user_id,
          plan_tier: planTier,
          billing_cycle: "monthly",
          amount: plan.amount,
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
    // Campus Business Profile Listing (₦5,000/month):
    // Activates ONLY the business record in the Campus Businesses feed —
    // NEVER alters the user's personal profile role, tier, or badge.
    const businessUpdates = {
      is_active: true,
      is_verified: true,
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
      await admin.from("notifications").insert([
        {
          user_id: payment.user_id,
          title: "Campus Business Profile Live!",
          message: `${businessName} is now live and verified in the Campus Businesses feed on your ₦5,000/month subscription.`,
          type: "success",
        },
      ]);
    }

    return {
      ok: true,
      planTier,
      paidAt: paidAtIso,
      expiresAt: expiresAt.toISOString(),
      businessSlug: businessSlug || null,
    };
  }

  const profileUpdates: Record<string, unknown> = {
    subscription_tier: planTier,
    is_verified: true,
    updated_at: new Date().toISOString(),
  };
  if (planTier === "BUSINESS") {
    profileUpdates.role = "business";
    if (
      typeof metadata.businessCategory === "string" &&
      metadata.businessCategory.trim()
    ) {
      profileUpdates.business_category = metadata.businessCategory
        .trim()
        .slice(0, 60);
    }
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
    await admin.from("notifications").insert([
      {
        user_id: payment.user_id,
        title:
          planTier === "BUSINESS"
            ? "Business Profile Activated!"
            : "Subscription Upgraded!",
        message:
          planTier === "BUSINESS"
            ? "Your ₦5,000/month Jomvera Business Profile subscription is now active with a verified blue business badge."
            : `Your ${plan.name} plan is now active. Enjoy your upgraded Jomvera creator & analytics tools.`,
        type: "success",
      },
    ]);
  }

  return {
    ok: true,
    planTier,
    paidAt: paidAtIso,
    expiresAt: expiresAt.toISOString(),
    businessSlug: businessSlug || null,
  };
}
