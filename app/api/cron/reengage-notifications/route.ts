import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/notifications/web-push-sender";

const INACTIVE_DAYS = 3;
const COOLDOWN_DAYS = 5;

const REENGAGEMENT_TITLE = "We miss you on Jomvera!";
const REENGAGEMENT_BODY =
  "It's been long since you enjoyed the experience on Jomvera. Log in again to feel the vibes once more!";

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

  // Allow Vercel Cron header when CRON_SECRET is not explicitly configured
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

async function runReengagement(request: NextRequest) {
  const authorized = await authorizeRequest(request);
  if (!authorized) {
    return NextResponse.json(
      { error: "Unauthorized. Valid CRON_SECRET or superadmin session required." },
      { status: 401 }
    );
  }

  try {
    const admin = createAdminClient();
    const now = Date.now();
    const inactiveCutoff = new Date(
      now - INACTIVE_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();
    const cooldownCutoff = new Date(
      now - COOLDOWN_DAYS * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data: staleSubs, error } = await admin
      .from("push_subscriptions")
      .select("id, user_id, last_seen_at, last_reengaged_at")
      .not("user_id", "is", null)
      .lt("last_seen_at", inactiveCutoff)
      .limit(100);

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to query push subscriptions." },
        { status: 500 }
      );
    }

    const eligibleUserIds = new Set<string>();
    const eligibleSubIds: string[] = [];

    for (const sub of staleSubs || []) {
      if (!sub.user_id) continue;
      if (sub.last_reengaged_at && sub.last_reengaged_at > cooldownCutoff) {
        continue;
      }
      eligibleUserIds.add(sub.user_id);
      eligibleSubIds.push(sub.id);
    }

    let deliveredUsers = 0;
    let totalSent = 0;

    for (const userId of eligibleUserIds) {
      const result = await sendPushToUser(userId, {
        title: REENGAGEMENT_TITLE,
        body: REENGAGEMENT_BODY,
        url: "/login",
        tag: `reengage-${new Date().toISOString().slice(0, 10)}`,
        topic: "reengagement",
      });

      await admin.from("notifications").insert([
        {
          user_id: userId,
          title: REENGAGEMENT_TITLE,
          message: REENGAGEMENT_BODY,
          type: "info",
          is_read: false,
        },
      ]);

      if (result.sent > 0) {
        deliveredUsers += 1;
        totalSent += result.sent;
      }
    }

    if (eligibleSubIds.length > 0) {
      await admin
        .from("push_subscriptions")
        .update({ last_reengaged_at: new Date().toISOString() })
        .in("id", eligibleSubIds);
    }

    return NextResponse.json({
      success: true,
      eligibleUsers: eligibleUserIds.size,
      deliveredUsers,
      totalSent,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to run re-engagement notifications.",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  return runReengagement(request);
}

export async function POST(request: NextRequest) {
  return runReengagement(request);
}
