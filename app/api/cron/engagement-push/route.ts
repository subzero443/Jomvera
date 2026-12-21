import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendPushBroadcast } from "@/lib/notifications/web-push-sender";

type EngagementSlot = "9am" | "2pm" | "7pm" | "10pm";

const PIDGIN_MESSAGES: Record<
  EngagementSlot,
  { order: number; title: string; body: string; url: string }
> = {
  "9am": {
    order: 1,
    title: "Good morning o! ☀️",
    body: "Oya wake up, come dey active on Jomvera — campus gist don start already!",
    url: "/home",
  },
  "2pm": {
    order: 2,
    title: "Get business? Make people sabi you! 📣",
    body: "Oya run Sponsored Ads on Jomvera from ₦2,000 (1 day) — carry your business enter everywhere for campus!",
    url: "/discover",
  },
  "7pm": {
    order: 3,
    title: "Oya turn Creator Pro! ⭐",
    body: "Get your Yellow badge, more followers & start to dey earn on Jomvera with Creator Pro (₦1,500/mo). Oya subscribe!",
    url: "/subscriptions",
  },
  "10pm": {
    order: 4,
    title: "Before you sleep o! 🌙",
    body: "Data don on? One last scroll on Jomvera no go kill anybody — oya enter come catch last gist!",
    url: "/home",
  },
};

function safeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function authorizeRequest(request: NextRequest): Promise<boolean> {
  const configuredSecret = process.env.CRON_SECRET || "";
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  if (
    configuredSecret &&
    bearerToken &&
    safeSecretEqual(bearerToken, configuredSecret)
  ) {
    return true;
  }

  if (!configuredSecret && request.headers.get("x-vercel-cron") === "1") {
    return true;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (profile?.role === "super_admin" || profile?.role === "superadmin") {
        return true;
      }
    }
  } catch {
    // Fall through
  }

  return false;
}

/**
 * Resolves the current engagement slot based on Nigeria time (WAT = UTC+1).
 */
function resolveSlot(rawSlot?: string | null): EngagementSlot {
  const cleaned = (rawSlot || "").trim().toLowerCase();
  if (
    cleaned === "9am" ||
    cleaned === "2pm" ||
    cleaned === "7pm" ||
    cleaned === "10pm"
  ) {
    return cleaned;
  }

  const utcHour = new Date().getUTCHours();
  const watHour = (utcHour + 1) % 24;
  if (watHour < 12) return "9am";
  if (watHour < 16) return "2pm";
  if (watHour < 20) return "7pm";
  return "10pm";
}

async function runEngagementPush(request: NextRequest) {
  const authorized = await authorizeRequest(request);
  if (!authorized) {
    return NextResponse.json(
      { error: "Unauthorized. Valid CRON_SECRET or superadmin session required." },
      { status: 401 }
    );
  }

  try {
    const slot = resolveSlot(request.nextUrl.searchParams.get("slot"));
    const copy = PIDGIN_MESSAGES[slot];
    const dateKey = new Date().toISOString().slice(0, 10);

    const result = await sendPushBroadcast(
      {
        title: copy.title,
        body: copy.body,
        url: copy.url,
        tag: `jomvera-pidgin-${slot}-${dateKey}`,
        topic: "reengagement",
      },
      {
        topic: "reengagement",
        limit: 500,
      }
    );

    return NextResponse.json({
      success: true,
      slot,
      title: copy.title,
      body: copy.body,
      ...result,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to send engagement push notification.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return runEngagementPush(request);
}

export async function POST(request: NextRequest) {
  return runEngagementPush(request);
}
