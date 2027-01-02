import type {
  SponsoredAdCampaignId,
  SubscriptionTier,
} from "@/types/database";

/**
 * Active revenue streams right now:
 * 1. Jomvera Profile Premium (₦1,500/month)
 * 2. Jomvera Sponsored Ads (1 / 3 / 7 / 14 / 30-day promotions)
 *
 * Business / Company / Organisation profile subscriptions are built and ready,
 * but kept hidden & disabled until toggled on here.
 */
export const BUSINESS_SUBSCRIPTION_ENABLED = false;

export const PAID_SUBSCRIPTION_TIERS = [
  "CREATOR_PRO",
  "BUSINESS",
] as const;

export const ACTIVE_PURCHASABLE_SUBSCRIPTION_TIERS: readonly PaidSubscriptionTier[] =
  BUSINESS_SUBSCRIPTION_ENABLED ? ["CREATOR_PRO", "BUSINESS"] : ["CREATOR_PRO"];

export type PaidSubscriptionTier = (typeof PAID_SUBSCRIPTION_TIERS)[number];

export function isPaidSubscriptionTier(
  value: unknown
): value is PaidSubscriptionTier {
  return value === "CREATOR_PRO" || value === "BUSINESS";
}

export function isPurchasableSubscriptionTier(
  value: unknown
): value is PaidSubscriptionTier {
  if (value === "CREATOR_PRO") return true;
  if (value === "BUSINESS") return BUSINESS_SUBSCRIPTION_ENABLED;
  return false;
}

export function isSponsoredAdCampaignId(
  value: unknown
): value is SponsoredAdCampaignId {
  return (
    value === "PROMO_1_DAY" ||
    value === "PROMO_3_DAYS" ||
    value === "PROMO_7_DAYS" ||
    value === "PROMO_14_DAYS" ||
    value === "PROMO_30_DAYS"
  );
}

export function addMonthlyPeriod(start: Date): Date {
  const end = new Date(start);
  const dayOfMonth = end.getUTCDate();

  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + 1);

  const lastDayOfMonth = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)
  ).getUTCDate();
  end.setUTCDate(Math.min(dayOfMonth, lastDayOfMonth));

  return end;
}

export function hasActivePaidSubscription(
  tiers: Array<{ plan_tier: SubscriptionTier | string }> | null | undefined
): boolean {
  return Boolean(tiers?.some((sub) => isPaidSubscriptionTier(sub.plan_tier)));
}
