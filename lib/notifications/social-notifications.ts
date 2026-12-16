import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/notifications/web-push-sender";

export type SocialNotificationType =
  | "follow"
  | "like"
  | "comment"
  | "repost"
  | "mention";

interface EnsureNotificationInput {
  userId: string;
  actorId: string;
  postId?: string | null;
  type: SocialNotificationType;
  title: string;
  message: string;
}

/**
 * Guarantees a social notification row exists in `public.notifications`
 * without duplicating rows already inserted by PostgreSQL triggers for
 * the same event, while still allowing multiple comments/replies on a post.
 */
export async function ensureSocialNotification(
  input: EnsureNotificationInput
): Promise<void> {
  if (!input.userId || !input.actorId || input.userId === input.actorId) {
    return;
  }

  try {
    const admin = createAdminClient();
    const dedupeMs =
      input.type === "comment" || input.type === "mention" ? 5000 : 15000;
    const recentCutoff = new Date(Date.now() - dedupeMs).toISOString();

    let existingQuery = admin
      .from("notifications")
      .select("id, message")
      .eq("user_id", input.userId)
      .eq("actor_id", input.actorId)
      .eq("type", input.type)
      .gte("created_at", recentCutoff)
      .order("created_at", { ascending: false })
      .limit(1);

    if (input.postId) {
      existingQuery = existingQuery.eq("post_id", input.postId);
    }

    const { data: existing } = await existingQuery.maybeSingle();
    const { data: actorProfile } = await admin
      .from("profiles")
      .select("handle, full_name")
      .eq("id", input.actorId)
      .maybeSingle();
    const actorLabel = actorProfile?.handle
      ? `@${actorProfile.handle}`
      : actorProfile?.full_name || "Someone";
    const pushBody = input.message.startsWith("@")
      ? input.message
      : `${actorLabel} ${input.message}`;
    const pushUrl = input.postId
      ? `/post/${encodeURIComponent(input.postId)}`
      : "/activity";

    if (existing) {
      // Upgrade generic trigger message (e.g. "commented on your post.") with richer context
      if (
        input.message &&
        existing.message !== input.message &&
        input.message.length > (existing.message?.length || 0)
      ) {
        await admin
          .from("notifications")
          .update({ title: input.title, message: input.message, is_read: false })
          .eq("id", existing.id);
      }
      await sendPushToUser(input.userId, {
        title: input.title,
        body: pushBody,
        url: pushUrl,
        tag: `${input.type}-${input.postId || input.actorId}`,
        topic: "activity",
      });
      return;
    }

    await admin.from("notifications").insert([
      {
        user_id: input.userId,
        actor_id: input.actorId,
        post_id: input.postId || null,
        type: input.type,
        title: input.title,
        message: input.message,
        is_read: false,
      },
    ]);

    await sendPushToUser(input.userId, {
      title: input.title,
      body: pushBody,
      url: pushUrl,
      tag: `${input.type}-${input.postId || input.actorId}`,
      topic: "activity",
    });
  } catch {
    // Non-fatal; never block user action if notification insert fails
  }
}

export async function notifyMentionedHandles(options: {
  actorId: string;
  postId: string;
  handles: string[];
  contextLabel: "post" | "comment";
  previewText?: string;
  excludeUserIds?: string[];
}): Promise<void> {
  const cleaned = Array.from(
    new Set(
      options.handles
        .map((h) => h.replace(/^@/, "").trim().toLowerCase())
        .filter((h) => /^[a-z0-9_]{3,24}$/.test(h))
    )
  ).slice(0, 10);

  if (cleaned.length === 0) return;

  const excluded = new Set(options.excludeUserIds || []);

  try {
    const admin = createAdminClient();
    const { data: mentionedProfiles } = await admin
      .from("profiles")
      .select("id, handle")
      .in("handle", cleaned)
      .is("deleted_at", null);

    if (!mentionedProfiles || mentionedProfiles.length === 0) return;

    const snippet = options.previewText
      ? `: "${options.previewText.slice(0, 72)}"`
      : "";

    await Promise.all(
      mentionedProfiles
        .filter((p) => p.id !== options.actorId && !excluded.has(p.id))
        .map((profile) =>
          ensureSocialNotification({
            userId: profile.id,
            actorId: options.actorId,
            postId: options.postId,
            type: "mention",
            title:
              options.contextLabel === "comment"
                ? "New comment reply"
                : "New mention",
            message:
              options.contextLabel === "comment"
                ? `replied to you in a comment${snippet}`
                : `mentioned you in a post${snippet}`,
          })
        )
    );
  } catch {
    // Non-fatal
  }
}
