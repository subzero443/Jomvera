import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ALL_PUSH_TOPICS = [
  "posts",
  "opportunities",
  "events",
  "activity",
  "payments",
  "trending",
  "reengagement",
];

function normalizeDeviceType(
  raw: unknown
): "ios" | "ipados" | "android" | "mobile" | "tablet" | "desktop" {
  if (
    raw === "ios" ||
    raw === "ipados" ||
    raw === "android" ||
    raw === "mobile" ||
    raw === "tablet" ||
    raw === "desktop"
  ) {
    return raw;
  }
  return "desktop";
}

function normalizeTopics(raw: unknown): string[] {
  const allowed = new Set(ALL_PUSH_TOPICS);
  if (!Array.isArray(raw)) {
    return [...ALL_PUSH_TOPICS];
  }
  const filtered = raw
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().toLowerCase())
    .filter((item) => allowed.has(item));
  return filtered.length > 0
    ? Array.from(new Set(filtered))
    : [...ALL_PUSH_TOPICS];
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    Boolean(error.message?.toLowerCase().includes("push_subscriptions")) ||
    Boolean(error.message?.toLowerCase().includes("schema cache"))
  );
}

export async function GET() {
  const vapidPublicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  return NextResponse.json(
    {
      vapidPublicKey,
      pushConfigured: Boolean(vapidPublicKey),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid subscription payload." },
        { status: 400 }
      );
    }

    const endpoint =
      typeof body.endpoint === "string" ? body.endpoint.trim() : "";
    const p256dh = typeof body.p256dh === "string" ? body.p256dh.trim() : "";
    const auth = typeof body.auth === "string" ? body.auth.trim() : "";

    if (
      !endpoint ||
      endpoint.length > 1200 ||
      !/^https?:\/\//i.test(endpoint) ||
      !p256dh ||
      !auth
    ) {
      return NextResponse.json(
        { error: "Valid Web Push endpoint and encryption keys are required." },
        { status: 400 }
      );
    }

    let userId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id ?? null;
    } catch {
      userId = null;
    }

    const deviceType = normalizeDeviceType(body.deviceType);
    const topics = normalizeTopics(body.topics);
    const userAgent = request.headers.get("user-agent")?.slice(0, 300) || null;

    const nowIso = new Date().toISOString();
    const admin = createAdminClient();
    const { error } = await admin.from("push_subscriptions").upsert(
      {
        user_id: userId,
        endpoint,
        p256dh,
        auth,
        device_type: deviceType,
        topics,
        user_agent: userAgent,
        last_seen_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json({ saved: true, fallback: true });
      }
      return NextResponse.json(
        { error: "Unable to save push subscription." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      saved: true,
      authenticated: Boolean(userId),
      deviceType,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to save push subscription.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const queryEndpoint = request.nextUrl.searchParams.get("endpoint");
    const body = queryEndpoint
      ? null
      : await request.json().catch(() => null);
    const endpoint = (
      queryEndpoint ||
      (body && typeof body.endpoint === "string" ? body.endpoint : "")
    ).trim();

    if (!endpoint) {
      return NextResponse.json(
        { error: "Subscription endpoint is required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);

    if (error && !isMissingTableError(error)) {
      return NextResponse.json(
        { error: "Unable to remove push subscription." },
        { status: 500 }
      );
    }

    return NextResponse.json({ removed: true });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to remove push subscription.",
      },
      { status: 500 }
    );
  }
}
