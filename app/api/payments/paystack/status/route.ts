import { NextResponse } from "next/server";
import { getPaystackStatusSummary } from "@/lib/paystack";
import { ACTIVE_PURCHASABLE_SUBSCRIPTION_TIERS } from "@/lib/subscriptions";
import {
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
} from "@/types/database";

/**
 * GET /api/payments/paystack/status
 * Returns safe, non-secret Paystack mode & plan configuration status.
 */
export async function GET() {
  const status = getPaystackStatusSummary();

  return NextResponse.json(
    {
      ...status,
      plans: ACTIVE_PURCHASABLE_SUBSCRIPTION_TIERS.map((tier) => ({
        tier,
        ...SUBSCRIPTION_PLANS[tier],
      })),
      sponsoredAdCampaigns: SPONSORED_AD_CAMPAIGN_IDS.map(
        (id) => SPONSORED_AD_CAMPAIGNS[id]
      ),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
