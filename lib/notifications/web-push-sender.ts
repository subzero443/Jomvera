import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";

export type PushTopic =
  | "posts"
  | "opportunities"
  | "events"
  | "activity"
  | "payments"
  | "trending"
  | "reengagement";

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
  badge?: string;
  topic?: PushTopic;
}

interface StoredPushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  topics?: string[] | null;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (
    process.env.VAPID_SUBJECT || "mailto:support@jomvera.com"
  ).trim();

  if (!publicKey || !privateKey) {
    return false;
  }

  if (!vapidConfigured) {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      vapidConfigured = true;
    } catch (error) {
      console.error("Failed to configure VAPID details:", error);
      return false;
    }
  }

  return true;
}

export function isWebPushReady(): boolean {
  return ensureVapidConfigured();
}

async function deliverToSubscriptions(
  subscriptions: StoredPushSubscriptionRow[],
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  if (!ensureVapidConfigured() || subscriptions.length === 0) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  const serialized = JSON.stringify({
    title: payload.title || "Jomvera",
    body: payload.body || "New live update on Jomvera.",
    url: payload.url || "/home",
    icon: payload.icon || "/icons/jomvera-192.png?v=play-v2",
    badge: payload.badge || "/icons/jomvera-192.png?v=play-v2",
    tag: payload.tag || `jomvera-${Date.now()}`,
  });

  const staleIds: string[] = [];
  let sent = 0;
  let failed = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serialized,
          {
            TTL: 60 * 60 * 12,
            urgency: "high",
            headers: {
              Urgency: "high",
            },
          }
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    try {
      const admin = createAdminClient();
      await admin.from("push_subscriptions").delete().in("id", staleIds);
    } catch {
      // Non-fatal cleanup error
    }
  }

  return { sent, failed, removed: staleIds.length };
}

/**
 * Delivers a real Web Push notification to ALL devices registered for a specific user
 * (iPhone Safari PWA, iPadOS PWA, Android Chrome/Edge, Laptop & Desktop).
 */
export async function sendPushToUser(
  userId: string,
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; removed: number }> {
  if (!userId || !ensureVapidConfigured()) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, topics")
      .eq("user_id", userId);

    if (error || !data || data.length === 0) {
      return { sent: 0, failed: 0, removed: 0 };
    }

    const filtered = payload.topic
      ? (data as StoredPushSubscriptionRow[]).filter(
          (row) =>
            !Array.isArray(row.topics) ||
            row.topics.length === 0 ||
            row.topics.includes(payload.topic!)
        )
      : (data as StoredPushSubscriptionRow[]);

    return await deliverToSubscriptions(filtered, payload);
  } catch {
    return { sent: 0, failed: 0, removed: 0 };
  }
}

/**
 * Broadcasts a Web Push notification to subscribed devices across iPhone, iPad,
 * Android, and Desktop (for trending posts, new opportunities, campus events, etc.).
 */
export async function sendPushBroadcast(
  payload: WebPushPayload,
  options?: {
    topic?: PushTopic;
    excludeUserId?: string;
    limit?: number;
  }
): Promise<{ sent: number; failed: number; removed: number }> {
  if (!ensureVapidConfigured()) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  try {
    const admin = createAdminClient();
    let query = admin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth, topics")
      .order("updated_at", { ascending: false })
      .limit(options?.limit ?? 200);

    if (options?.excludeUserId) {
      query = query.or(
        `user_id.is.null,user_id.neq.${options.excludeUserId}`
      );
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      return { sent: 0, failed: 0, removed: 0 };
    }

    const topic = options?.topic || payload.topic;
    const rows = (data as StoredPushSubscriptionRow[]).filter(
      (row) =>
        !topic ||
        !Array.isArray(row.topics) ||
        row.topics.length === 0 ||
        row.topics.includes(topic)
    );

    return await deliverToSubscriptions(rows, payload);
  } catch {
    return { sent: 0, failed: 0, removed: 0 };
  }
}
