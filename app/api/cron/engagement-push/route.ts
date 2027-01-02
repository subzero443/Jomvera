import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  isWebPushReady,
  sendPushBroadcast,
  sendPushToUser,
} from "@/lib/notifications/web-push-sender";
import { createAdminClient } from "@/lib/supabase/admin";

type EngagementSlot = "9am" | "2pm" | "5pm" | "7pm" | "10pm" | "opps";

interface EngagementMessage {
  order: number;
  title: string;
  body: string;
  url: string;
}

const HOURLY_THREE_MESSAGES: readonly EngagementMessage[] = [
  {
    order: 1,
    title: "Jomvera AI don LIVE! 🎓✨",
    body: "Oya enter Jomvera AI now — e go help you search for legit scholarships, grants & internships wey fit your profile!",
    url: "/opportunities",
  },
  {
    order: 2,
    title: "Get business? Make people sabi you! 📣",
    body: "Oya run Sponsored Ads on Jomvera from ₦2,000 (1 day) — carry your business enter everywhere!",
    url: "/discover",
  },
  {
    order: 3,
    title: "Upgrade to Jomvera Profile Premium!",
    body: "Get your Yellow badge, priority reach & Studio analytics with Jomvera Profile Premium (₦1,500/mo)!",
    url: "/subscriptions",
  },
  {
    order: 4,
    title: "Connect & collaborate across campus! 🤝",
    body: "Share your projects, find teammates, and discover opportunities wey go level you up on Jomvera!",
    url: "/home",
  },
] as const;

const PIDGIN_MESSAGES: Record<EngagementSlot, EngagementMessage> = {
  "9am": {
    order: 1,
    title: "Good morning o! ☀️",
    body: "Oya wake up, enter Jomvera — fresh opportunities, student projects & collaborations don land!",
    url: "/home",
  },
  "2pm": {
    order: 2,
    title: "Get business? Make people sabi you! 📣",
    body: "Oya run Sponsored Ads on Jomvera from ₦2,000 (1 day) — carry your business enter everywhere for campus!",
    url: "/discover",
  },
  "5pm": {
    order: 3,
    title: "Opps Drop: Jomvera AI don LIVE! 🎓✨",
    body: "Jomvera AI is live and can help you search for legit scholarships, grants & internships matched to your profile!",
    url: "/opportunities",
  },
  opps: {
    order: 3,
    title: "Opps Drop: Jomvera AI don LIVE! 🎓✨",
    body: "Jomvera AI is live and can help you search for legit scholarships, grants & internships matched to your profile!",
    url: "/opportunities",
  },
  "7pm": {
    order: 4,
    title: "Upgrade to Jomvera Profile Premium!",
    body: "Get your Yellow badge, priority reach & Studio analytics with Jomvera Profile Premium (₦1,500/mo)!",
    url: "/subscriptions",
  },
  "10pm": {
    order: 5,
    title: "Before you sleep o! 🌙",
    body: "Data don on? Check Jomvera AI for legit scholarships & connect with builders before bed!",
    url: "/opportunities",
  },
};

function safeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function authorizeRequest(request: NextRequest): Promise<boolean> {
  const configuredSecret = (process.env.CRON_SECRET || "").trim();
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

  // Allow Vercel Cron header when CRON_SECRET is not configured
  if (!configuredSecret && request.headers.get("x-vercel-cron") === "1") {
    return true;
  }

  // Allow Supabase pg_cron header when explicitly signed with SUPABASE_SECRET_KEY / CRON_SECRET
  const cronHeader = (request.headers.get("x-jomvera-cron-key") || "").trim();
  const fallbackSecret =
    configuredSecret || (process.env.VIDEO_CLEANUP_CRON_SECRET || "").trim();
  if (
    fallbackSecret &&
    cronHeader &&
    safeSecretEqual(cronHeader, fallbackSecret)
  ) {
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

async function runEngagementPush(request: NextRequest) {
  const authorized = await authorizeRequest(request);
  if (!authorized) {
    return NextResponse.json(
      {
        error:
          "Unauthorized. Valid CRON_SECRET, x-vercel-cron header, or superadmin session required.",
      },
      { status: 401 }
    );
  }

  if (!isWebPushReady()) {
    return NextResponse.json(
      {
        error:
          "Web Push is not configured (missing NEXT_PUBLIC_VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY).",
      },
      { status: 500 }
    );
  }

  try {
    const slotParam = (request.nextUrl.searchParams.get("slot") || "")
      .trim()
      .toLowerCase();
    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const hourKey = String(now.getUTCHours()).padStart(2, "0");

    // Single staggered message mode (?msg=1|2|3|4)
    const msgParam = (request.nextUrl.searchParams.get("msg") || "").trim();
    if (
      msgParam === "1" ||
      msgParam === "2" ||
      msgParam === "3" ||
      msgParam === "4"
    ) {
      const idx = Number(msgParam) - 1;
      const copy = HOURLY_THREE_MESSAGES[idx];
      const result = await sendPushBroadcast(
        {
          title: copy.title,
          body: copy.body,
          url: copy.url,
          tag: `jomvera-hourly-${dateKey}-${hourKey}-m${copy.order}`,
        },
        { limit: 500 }
      );
      return NextResponse.json({
        success: true,
        mode: "single",
        msg: copy.order,
        title: copy.title,
        body: copy.body,
        ...result,
      });
    }

    // Real 7-day & 48-hour saved scholarship deadline reminder alerts (?mode=deadlines)
    if (slotParam === "deadlines") {
      const admin = createAdminClient();
      const nowMs = Date.now();
      const sevenDaysIso = new Date(
        nowMs + 7 * 24 * 60 * 60 * 1000
      ).toISOString();
      const { data: dueRows, error } = await admin
        .from("student_ai_reminders")
        .select(
          "id, user_id, title, deadline, deadline_at, notified_7d, notified_48h"
        )
        .not("deadline_at", "is", null)
        .gt("deadline_at", now.toISOString())
        .lte("deadline_at", sevenDaysIso)
        .limit(200);

      if (error) {
        return NextResponse.json({
          success: false,
          mode: "deadlines",
          missingTable: /does not exist|schema cache/i.test(
            error.message || ""
          ),
          error: error.message,
        });
      }

      let alertsSent = 0;
      for (const row of dueRows || []) {
        const msLeft = new Date(row.deadline_at).getTime() - nowMs;
        const hoursLeft = msLeft / (1000 * 60 * 60);

        if (hoursLeft <= 48 && !row.notified_48h) {
          const pushRes = await sendPushToUser(row.user_id, {
            title: "48h Deadline Alert ⏰",
            body: `${row.title} closes soon (${row.deadline}). Submit early on the official portal!`,
            url: "/opportunities",
            tag: `jomvera-deadline-48h-${row.id}`,
            topic: "opportunities",
          });
          alertsSent += pushRes.sent;
          await admin
            .from("student_ai_reminders")
            .update({ notified_48h: true, notified_7d: true })
            .eq("id", row.id);
        } else if (hoursLeft <= 24 * 7 && !row.notified_7d) {
          const pushRes = await sendPushToUser(row.user_id, {
            title: "7-Day Scholarship Reminder 🎓",
            body: `${row.title} closes in about ${Math.max(2, Math.ceil(hoursLeft / 24))} days. Finalize your CV & SOP on Jomvera AI!`,
            url: "/opportunities",
            tag: `jomvera-deadline-7d-${row.id}`,
            topic: "opportunities",
          });
          alertsSent += pushRes.sent;
          await admin
            .from("student_ai_reminders")
            .update({ notified_7d: true })
            .eq("id", row.id);
        }
      }

      return NextResponse.json({
        success: true,
        mode: "deadlines",
        checked: (dueRows || []).length,
        alertsSent,
      });
    }

    // If a specific slot is requested (?slot=9am|2pm|5pm|opps|7pm|10pm), send just that slot
    if (
      slotParam === "9am" ||
      slotParam === "2pm" ||
      slotParam === "5pm" ||
      slotParam === "opps" ||
      slotParam === "7pm" ||
      slotParam === "10pm"
    ) {
      const copy = PIDGIN_MESSAGES[slotParam];
      const result = await sendPushBroadcast(
        {
          title: copy.title,
          body: copy.body,
          url: copy.url,
          tag: `jomvera-pidgin-${slotParam}-${dateKey}`,
        },
        { limit: 500 }
      );
      return NextResponse.json({
        success: true,
        mode: "slot",
        slot: slotParam,
        title: copy.title,
        body: copy.body,
        ...result,
      });
    }

    // Default hourly mode: send all 3 messages per hour in exact order (1 -> 2 -> 3)
    const results: Array<{
      order: number;
      title: string;
      sent: number;
      failed: number;
      removed: number;
    }> = [];

    let totalSent = 0;
    let totalFailed = 0;
    let totalRemoved = 0;

    for (const msg of HOURLY_THREE_MESSAGES) {
      const res = await sendPushBroadcast(
        {
          title: msg.title,
          body: msg.body,
          url: msg.url,
          tag: `jomvera-hourly-${dateKey}-${hourKey}-m${msg.order}`,
        },
        { limit: 500 }
      );
      totalSent += res.sent;
      totalFailed += res.failed;
      totalRemoved += res.removed;
      results.push({
        order: msg.order,
        title: msg.title,
        ...res,
      });
    }

    return NextResponse.json({
      success: true,
      mode: "hourly",
      messagesPerHour: HOURLY_THREE_MESSAGES.length,
      totalSent,
      totalFailed,
      totalRemoved,
      results,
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
