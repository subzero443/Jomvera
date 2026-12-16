import { createAdminClient } from "@/lib/supabase/admin";
import {
  sendPushBroadcast,
  sendPushToUser,
} from "@/lib/notifications/web-push-sender";

const TRENDING_MILESTONES = [5, 15, 50] as const;

/**
 * Checks whether a published post just crossed a trending engagement threshold
 * (total likes + comments + reposts). When it crosses a milestone, notifies
 * the author and broadcasts a "Trending on Jomvera" push alert across devices
 * (deduplicated per post & milestone).
 */
export async function maybeNotifyTrendingPost(postId: string): Promise<void> {
  if (!postId) return;

  try {
    const admin = createAdminClient();
    const { data: post } = await admin
      .from("posts")
      .select(
        "id, author_id, content, status, deleted_at, likes_count, comments_count, reposts_count"
      )
      .eq("id", postId)
      .maybeSingle();

    if (!post || post.deleted_at || post.status !== "published") return;

    const engagementScore =
      Number(post.likes_count || 0) +
      Number(post.comments_count || 0) +
      Number(post.reposts_count || 0);

    const hitMilestone = TRENDING_MILESTONES.find(
      (milestone) => engagementScore === milestone
    );
    if (!hitMilestone) return;

    const tag = `trending-${post.id}-${hitMilestone}`;
    const snippet =
      typeof post.content === "string" && post.content.trim()
        ? post.content.trim().slice(0, 90)
        : "Jump in to see what campus is talking about right now!";

    // Deduplicate against recent author trending notifications for this post
    const { data: existingTrending } = await admin
      .from("notifications")
      .select("id")
      .eq("user_id", post.author_id)
      .eq("post_id", post.id)
      .eq("type", "info")
      .ilike("title", "%Trending%")
      .limit(1)
      .maybeSingle();

    if (existingTrending && hitMilestone === TRENDING_MILESTONES[0]) {
      return;
    }

    const { data: author } = await admin
      .from("profiles")
      .select("handle, full_name")
      .eq("id", post.author_id)
      .maybeSingle();

    const authorLabel = author?.handle
      ? `@${author.handle}`
      : author?.full_name || "a campus creator";

    // 1. Persist + push notification to the post author
    await admin.from("notifications").insert([
      {
        user_id: post.author_id,
        post_id: post.id,
        type: "info",
        title: "Your post is trending on Jomvera!",
        message: `Your post just hit ${engagementScore} campus engagements — people are feeling the vibes!`,
        is_read: false,
      },
    ]);

    await Promise.all([
      sendPushToUser(post.author_id, {
        title: "Your post is trending on Jomvera!",
        body: `Your post just hit ${engagementScore} engagements — tap to see the conversation.`,
        url: `/post/${encodeURIComponent(post.id)}`,
        tag: `${tag}-author`,
        topic: "trending",
      }),
      // 2. Broadcast trending post push alert to subscribed iPhone, iPad, Android & Desktop users
      sendPushBroadcast(
        {
          title: `Trending on Jomvera — ${authorLabel}`,
          body: snippet,
          url: `/post/${encodeURIComponent(post.id)}`,
          tag,
          topic: "trending",
        },
        {
          topic: "trending",
          excludeUserId: post.author_id,
          limit: 250,
        }
      ),
    ]);
  } catch {
    // Non-fatal; never block user interactions
  }
}
