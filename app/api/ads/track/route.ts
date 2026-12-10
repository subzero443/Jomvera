import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const campaignId =
      typeof body?.campaignId === "string" ? body.campaignId.trim() : "";
    const eventType = body?.eventType;

    if (
      !UUID_REGEX.test(campaignId) ||
      (eventType !== "impression" &&
        eventType !== "click" &&
        eventType !== "engagement")
    ) {
      return NextResponse.json(
        { error: "Invalid ad tracking payload." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "anon";
    const ua = request.headers.get("user-agent") || "ua";
    const viewerKey = user
      ? `user:${user.id}`
      : `anon:${crypto
          .createHash("sha256")
          .update(`${ip}:${ua}`)
          .digest("hex")
          .slice(0, 16)}`;

    const admin = createAdminClient();
    const { data: campaign, error: fetchError } = await admin
      .from("campus_ad_campaigns")
      .select(
        "id, status, impressions_count, clicks_count, engagements_count"
      )
      .eq("id", campaignId)
      .maybeSingle();

    if (fetchError || !campaign || campaign.status !== "active") {
      return NextResponse.json({ tracked: false }, { status: 200 });
    }

    // Deduplicate rapid impressions from the same viewer within 15 minutes
    if (eventType === "impression") {
      const fifteenMinAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
      const { data: recentEvent } = await admin
        .from("sponsored_ad_events")
        .select("id")
        .eq("campaign_id", campaign.id)
        .eq("viewer_key", viewerKey)
        .eq("event_type", "impression")
        .gte("created_at", fifteenMinAgo)
        .limit(1)
        .maybeSingle();

      if (recentEvent) {
        return NextResponse.json({ tracked: false, deduplicated: true });
      }
    }

    await admin.from("sponsored_ad_events").insert([
      {
        campaign_id: campaign.id,
        viewer_id: user?.id || null,
        viewer_key: viewerKey,
        event_type: eventType,
      },
    ]);

    const field =
      eventType === "impression"
        ? "impressions_count"
        : eventType === "click"
          ? "clicks_count"
          : "engagements_count";

    const nextCount = Number(campaign[field] || 0) + 1;

    await admin
      .from("campus_ad_campaigns")
      .update({ [field]: nextCount })
      .eq("id", campaign.id);

    return NextResponse.json({
      tracked: true,
      eventType,
      count: nextCount,
    });
  } catch {
    return NextResponse.json({ tracked: false }, { status: 200 });
  }
}
