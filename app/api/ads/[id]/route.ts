import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isCampaignCancellable,
  isCampaignPausable,
  isCampaignResumable,
} from "@/lib/sponsored-ads";
import type { SponsoredAdStatus } from "@/types/database";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const action = body?.action;
    if (action !== "pause" && action !== "resume" && action !== "cancel") {
      return NextResponse.json(
        { error: "Choose a valid campaign action: pause, resume, or cancel." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: campaign, error: fetchError } = await admin
      .from("campus_ad_campaigns")
      .select("id, advertiser_id, status, ends_at, post_id")
      .eq("id", id)
      .eq("advertiser_id", user.id)
      .maybeSingle();

    if (fetchError || !campaign) {
      return NextResponse.json(
        { error: "Sponsored Ad campaign was not found for your account." },
        { status: 404 }
      );
    }

    const currentStatus = campaign.status as SponsoredAdStatus;
    const nowIso = new Date().toISOString();

    if (action === "pause") {
      if (!isCampaignPausable(currentStatus)) {
        return NextResponse.json(
          { error: "Only active campaigns can be paused." },
          { status: 409 }
        );
      }

      const { data: updated, error: updateError } = await admin
        .from("campus_ad_campaigns")
        .update({ status: "paused", paused_at: nowIso })
        .eq("id", campaign.id)
        .select("*")
        .single();

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 500 }
        );
      }

      if (campaign.post_id) {
        await admin
          .from("posts")
          .update({ status: "draft" })
          .eq("id", campaign.post_id);
      }

      return NextResponse.json({
        success: true,
        message: "Campaign paused. Delivery has been temporarily stopped.",
        campaign: updated,
      });
    }

    if (action === "resume") {
      if (!isCampaignResumable(currentStatus, campaign.ends_at)) {
        return NextResponse.json(
          {
            error:
              "Only paused campaigns that have not expired can be resumed.",
          },
          { status: 409 }
        );
      }

      const { data: updated, error: updateError } = await admin
        .from("campus_ad_campaigns")
        .update({ status: "active", paused_at: null })
        .eq("id", campaign.id)
        .select("*")
        .single();

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 500 }
        );
      }

      if (campaign.post_id) {
        await admin
          .from("posts")
          .update({ status: "published" })
          .eq("id", campaign.post_id);
      }

      return NextResponse.json({
        success: true,
        message: "Campaign resumed and live in campus feeds again.",
        campaign: updated,
      });
    }

    // Cancel eligible campaign
    if (!isCampaignCancellable(currentStatus)) {
      return NextResponse.json(
        { error: "This campaign is no longer eligible for cancellation." },
        { status: 409 }
      );
    }

    const { data: updated, error: cancelError } = await admin
      .from("campus_ad_campaigns")
      .update({ status: "cancelled", cancelled_at: nowIso })
      .eq("id", campaign.id)
      .select("*")
      .single();

    if (cancelError) {
      return NextResponse.json(
        { error: cancelError.message },
        { status: 500 }
      );
    }

    if (campaign.post_id) {
      await admin
        .from("posts")
        .update({ status: "draft", deleted_at: nowIso })
        .eq("id", campaign.post_id);
    }

    return NextResponse.json({
      success: true,
      message: "Campaign cancelled and removed from campus feeds.",
      campaign: updated,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to update campaign.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
