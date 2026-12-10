import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { SponsoredAdCampaignRecord } from "@/types/database";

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
        { error: "Sign in to manage your Sponsored Ads campaigns." },
        { status: 401, headers: PRIVATE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // Auto-complete any expired active campaigns
    await admin
      .from("campus_ad_campaigns")
      .update({ status: "completed" })
      .eq("advertiser_id", user.id)
      .eq("status", "active")
      .lt("ends_at", nowIso);

    const [campaignsRes, paymentsRes] = await Promise.all([
      admin
        .from("campus_ad_campaigns")
        .select("*")
        .eq("advertiser_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
      admin
        .from("payments")
        .select(
          "reference, status, channel, paid_at, created_at, amount, currency"
        )
        .eq("user_id", user.id)
        .eq("purpose", "promoted_post")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (campaignsRes.error) {
      return NextResponse.json(
        { error: campaignsRes.error.message },
        { status: 500, headers: PRIVATE_HEADERS }
      );
    }

    const paymentMap = new Map<
      string,
      {
        reference: string;
        status: string;
        channel: string | null;
        paid_at: string | null;
        created_at: string;
        amount: number;
        currency: string;
      }
    >();

    for (const pay of paymentsRes.data || []) {
      paymentMap.set(pay.reference, {
        reference: pay.reference,
        status: pay.status,
        channel: pay.channel || null,
        paid_at: pay.paid_at || null,
        created_at: pay.created_at,
        amount: Number(pay.amount || 0),
        currency: pay.currency || "NGN",
      });
    }

    // Also pull live likes/comments/reposts/shares on linked sponsored posts
    const postIds = (campaignsRes.data || [])
      .map((c) => c.post_id)
      .filter((id): id is string => typeof id === "string" && id.length > 0);

    const postMetricsMap = new Map<string, number>();
    if (postIds.length > 0) {
      const { data: postRows } = await admin
        .from("posts")
        .select("id, likes_count, comments_count, reposts_count, shares_count")
        .in("id", postIds);
      for (const row of postRows || []) {
        const total =
          Number(row.likes_count || 0) +
          Number(row.comments_count || 0) +
          Number(row.reposts_count || 0) +
          Number(row.shares_count || 0);
        postMetricsMap.set(row.id, total);
      }
    }

    const campaigns: SponsoredAdCampaignRecord[] = (
      campaignsRes.data || []
    ).map((row) => {
      const linkedEngagements =
        row.post_id && postMetricsMap.has(row.post_id)
          ? postMetricsMap.get(row.post_id) || 0
          : 0;
      const engagementsCount = Math.max(
        Number(row.engagements_count || 0),
        linkedEngagements
      );

      return {
        ...row,
        budget: Number(row.budget || 0),
        impressions_count: Number(row.impressions_count || 0),
        clicks_count: Number(row.clicks_count || 0),
        engagements_count: engagementsCount,
        payment: row.payment_reference
          ? paymentMap.get(row.payment_reference) || null
          : null,
      } as SponsoredAdCampaignRecord;
    });

    const summary = campaigns.reduce(
      (acc, c) => {
        acc.totalImpressions += c.impressions_count;
        acc.totalClicks += c.clicks_count;
        acc.totalEngagements += c.engagements_count;
        if (c.payment_status === "paid") {
          acc.totalSpend += c.budget;
        }
        if (c.status === "active") {
          acc.activeCount += 1;
        }
        return acc;
      },
      {
        totalImpressions: 0,
        totalClicks: 0,
        totalEngagements: 0,
        totalSpend: 0,
        activeCount: 0,
      }
    );

    return NextResponse.json(
      { campaigns, summary },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to load Sponsored Ads.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
