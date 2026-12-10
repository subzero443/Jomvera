import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/creator-rank/visit
 * Records a deduplicated (1 per visitor per day) profile visit server-side.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const handle = String(body.handle || "").trim().toLowerCase();
    const source = ["organic", "discover", "boost", "feed"].includes(body.source)
      ? body.source
      : "discover";

    if (!/^[a-z0-9_]{3,24}$/.test(handle)) {
      return NextResponse.json(
        { error: "A valid creator handle is required." },
        { status: 400 }
      );
    }

    let visitorId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      visitorId = user?.id ?? null;
    } catch {
      visitorId = null;
    }

    const admin = createAdminClient();
    const { data: creator } = await admin
      .from("profiles")
      .select("id")
      .eq("handle", handle)
      .is("deleted_at", null)
      .maybeSingle();

    if (!creator) {
      return NextResponse.json({ success: true, recorded: false });
    }

    // Never count self-visits
    if (visitorId && creator.id === visitorId) {
      return NextResponse.json({ success: true, recorded: false });
    }

    const ip = (request.headers.get("x-forwarded-for") || "anon")
      .split(",")[0]
      .trim();
    const visitorFingerprint = visitorId ? `u:${visitorId}` : `ip:${ip}`;
    const visitDay = new Date().toISOString().slice(0, 10);

    await admin.from("creator_profile_visits").upsert(
      {
        creator_id: creator.id,
        visitor_id: visitorId,
        visitor_fingerprint: visitorFingerprint,
        source,
        visit_day: visitDay,
      },
      {
        onConflict: "creator_id,visitor_fingerprint,visit_day",
        ignoreDuplicates: true,
      }
    );

    return NextResponse.json({ success: true, recorded: true });
  } catch {
    return NextResponse.json({ success: true, recorded: false });
  }
}
