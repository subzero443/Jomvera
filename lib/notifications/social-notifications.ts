import { createAdminClient } from "@/lib/supabase/admin";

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
 * without duplicating rows already inserted by PostgreSQL triggers.
 */
export async function ensureSocialNotification(
  input: EnsureNotificationInput
): Promise<void> {
  if (!input.userId || !input.actorId || input.userId === input.actorId) {
    return;
  }

  try {
    const admin = createAdminClient();
    const recentCutoff = new Date(Date.now() - 2 * 60 * 1000).toISOString();

    let existingQuery = admin
      .from("notifications")
      .select("id")
      .eq("user_id", input.userId)
      .eq("actor_id", input.actorId)
      .eq("type", input.type)
      .gte("created_at", recentCutoff)
      .limit(1);

    if (input.postId) {
      existingQuery = existingQuery.eq("post_id", input.postId);
    }

    const { data: existing } = await existingQuery.maybeSingle();
    if (existing) {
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
  } catch {
    // Non-fatal; never block user action if notification insert fails
  }
}

export async function notifyMentionedHandles(options: {
  actorId: string;
  postId: string;
  handles: string[];
  contextLabel: "post" | "comment";
}): Promise<void> {
  const cleaned = Array.from(
    new Set(
      options.handles
        .map((h) => h.replace(/^@/, "").trim().toLowerCase())
        .filter((h) => /^[a-z0-9_]{3,24}$/.test(h))
    )
  ).slice(0, 10);

  if (cleaned.length === 0) return;

  try {
    const admin = createAdminClient();
    const { data: mentionedProfiles } = await admin
      .from("profiles")
      .select("id, handle")
      .in("handle", cleaned)
      .is("deleted_at", null);

    if (!mentionedProfiles || mentionedProfiles.length === 0) return;

    await Promise.all(
      mentionedProfiles
        .filter((p) => p.id !== options.actorId)
        .map((profile) =>
          ensureSocialNotification({
            userId: profile.id,
            actorId: options.actorId,
            postId: options.postId,
            type: "mention",
            title: "New mention",
            message:
              options.contextLabel === "comment"
                ? "mentioned you in a comment"
                : "mentioned you in a post",
          })
        )
    );
  } catch {
    // Non-fatal
  }
}
