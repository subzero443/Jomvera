import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function getPairKeySecret(): string {
  return (
    process.env.CHAT_E2EE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "jomvera-e2ee-fallback-key"
  );
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const withUsername = (request.nextUrl.searchParams.get("with") || "")
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(withUsername)) {
      return NextResponse.json(
        { error: "A valid username is required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: peer } = await admin
      .from("profiles")
      .select("id, handle")
      .eq("handle", withUsername)
      .is("deleted_at", null)
      .maybeSingle();

    if (!peer || peer.id === user.id) {
      return NextResponse.json(
        { error: "Conversation peer not found." },
        { status: 404 }
      );
    }

    // Strictly verify mutual follow before releasing the pairwise E2EE key
    const [myFollowRes, peerFollowRes] = await Promise.all([
      admin
        .from("follows")
        .select("status")
        .eq("follower_id", user.id)
        .eq("following_id", peer.id)
        .eq("status", "accepted")
        .maybeSingle(),
      admin
        .from("follows")
        .select("status")
        .eq("follower_id", peer.id)
        .eq("following_id", user.id)
        .eq("status", "accepted")
        .maybeSingle(),
    ]);

    const isMutualFollow = Boolean(myFollowRes.data && peerFollowRes.data);
    if (!isMutualFollow) {
      return NextResponse.json(
        {
          locked: true,
          error:
            "End-to-end encrypted chat unlocks once both users follow each other.",
        },
        { status: 403 }
      );
    }

    const pairIds = [user.id, peer.id].sort().join(":");
    const derived = crypto
      .createHmac("sha256", getPairKeySecret())
      .update(`jomvera:e2ee:v1:${pairIds}`)
      .digest();

    const keyBase64Url = derived
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    return NextResponse.json(
      {
        algorithm: "AES-256-GCM",
        key: keyBase64Url,
        fingerprint: crypto
          .createHash("sha256")
          .update(derived)
          .digest("hex")
          .slice(0, 12)
          .toUpperCase(),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to load encryption key.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
