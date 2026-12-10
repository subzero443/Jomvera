import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function getViewerKey(request: NextRequest, userId?: string | null): string {
  if (userId) return `u:${userId}`;
  const forwarded = request.headers.get("x-forwarded-for") || "anon";
  const ua = request.headers.get("user-agent") || "";
  return `g:${forwarded.split(",")[0].trim()}:${ua.slice(0, 24)}`;
}

/**
 * POST /api/creator-rank/boosts
 * Creates a separate paid Sponsored Creator Boost campaign (never alters organic CreatorRank).
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to create a Creator Boost campaign." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const headline = String(body.headline || "").trim();
    const pitch = String(body.pitch || "").trim();
    const budgetNgn = Math.max(1000, Number(body.budgetNgn || 5000));
    const durationDays = Math.min(30, Math.max(1, Number(body.durationDays || 7)));
    const maxImpressionsPerViewer24h = Math.min(
      5,
      Math.max(1, Number(body.maxImpressionsPerViewer24h || 2))
    );
    const targetCampuses = Array.isArray(body.targetCampuses)
      ? body.targetCampuses.map((c: unknown) => String(c).trim()).filter(Boolean)
      : [];
    const targetCategories = Array.isArray(body.targetCategories)
      ? body.targetCategories.map((c: unknown) => String(c).trim()).filter(Boolean)
      : [];

    if (!headline || headline.length < 5) {
      return NextResponse.json(
        { error: "Please provide a boost headline (at least 5 characters)." },
        { status: 400 }
      );
    }

    if (!pitch || pitch.length < 10) {
      return NextResponse.json(
        { error: "Please provide a short creator pitch (at least 10 characters)." },
        { status: 400 }
      );
    }

    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const dailyImpressionCap = Math.min(20000, Math.round((budgetNgn / durationDays) * 1.2));

    const { data, error } = await supabase
      .from("creator_boosts")
      .insert([
        {
          creator_id: user.id,
          headline,
          pitch,
          target_campuses: targetCampuses,
          target_categories: targetCategories,
          budget_ngn: budgetNgn,
          daily_impression_cap: dailyImpressionCap,
          max_impressions_per_viewer_24h: maxImpressionsPerViewer24h,
          status: "active",
          starts_at: startsAt.toISOString(),
          ends_at: endsAt.toISOString(),
        },
      ])
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, boost: data }, { status: 201 });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create Creator Boost";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * PATCH /api/creator-rank/boosts
 * Server-side tracking for Sponsored Creator Boost impressions, profile visits, and follows
 * with 24-hour per-viewer frequency cap enforcement.
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const boostId = String(body.boostId || "").trim();
    const eventType = body.eventType as "impression" | "profile_visit" | "follow";

    if (
      !boostId ||
      !["impression", "profile_visit", "follow"].includes(eventType)
    ) {
      return NextResponse.json(
        { error: "Valid boostId and eventType are required." },
        { status: 400 }
      );
    }

    if (boostId.startsWith("boost-preview-")) {
      return NextResponse.json({ success: true, recorded: false, preview: true });
    }

    let viewerId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      viewerId = user?.id ?? null;
    } catch {
      viewerId = null;
    }

    const admin = createAdminClient();
    const viewerKey = getViewerKey(request, viewerId);
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const { data: boost, error: boostError } = await admin
      .from("creator_boosts")
      .select(
        "id, creator_id, max_impressions_per_viewer_24h, impressions_count, profile_visits_count, follows_generated_count, status"
      )
      .eq("id", boostId)
      .maybeSingle();

    if (boostError || !boost || boost.status !== "active") {
      return NextResponse.json(
        { error: "Active boost not found." },
        { status: 404 }
      );
    }

    // Never count a creator's own views/follows on their own boost
    if (viewerId && boost.creator_id === viewerId) {
      return NextResponse.json({ success: true, recorded: false, reason: "self" });
    }

    // Frequency limit check in last 24h
    const { count: recentCount } = await admin
      .from("creator_boost_events")
      .select("id", { count: "exact", head: true })
      .eq("boost_id", boostId)
      .eq("viewer_key", viewerKey)
      .eq("event_type", eventType)
      .gte("created_at", since24h);

    const cap =
      eventType === "impression"
        ? Number(boost.max_impressions_per_viewer_24h || 2)
        : 1;

    if ((recentCount || 0) >= cap) {
      return NextResponse.json({
        success: true,
        recorded: false,
        reason: "frequency_capped",
      });
    }

    await admin.from("creator_boost_events").insert([
      {
        boost_id: boostId,
        viewer_key: viewerKey,
        event_type: eventType,
      },
    ]);

    const columnMap = {
      impression: { impressions_count: Number(boost.impressions_count || 0) + 1 },
      profile_visit: {
        profile_visits_count: Number(boost.profile_visits_count || 0) + 1,
      },
      follow: {
        follows_generated_count: Number(boost.follows_generated_count || 0) + 1,
      },
    };

    await admin
      .from("creator_boosts")
      .update(columnMap[eventType])
      .eq("id", boostId);

    return NextResponse.json({ success: true, recorded: true });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to track boost event";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
