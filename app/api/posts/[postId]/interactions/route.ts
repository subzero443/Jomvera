import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractMentions } from "@/lib/jomvera-social";
import {
  ensureSocialNotification,
  notifyMentionedHandles,
} from "@/lib/notifications/social-notifications";
import { maybeNotifyTrendingPost } from "@/lib/notifications/trending-notifier";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function formatRelativeCommentTime(iso: string): string {
  const ageSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (ageSeconds < 60) return "Just now";
  if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m`;
  if (ageSeconds < 86400) return `${Math.floor(ageSeconds / 3600)}h`;
  return `${Math.floor(ageSeconds / 86400)}d`;
}

/**
 * GET /api/posts/[postId]/interactions
 * Returns the latest comments from all users for this post so multiple users
 * always see each other's comments, replies, and comment like counts live.
 */
export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { postId } = await params;
    if (!UUID_REGEX.test(postId)) {
      return NextResponse.json({ comments: [], commentsCount: 0 });
    }

    const admin = createAdminClient();
    const { data: rows, error } = await admin
      .from("post_comments")
      .select(
        "id, content, likes_count, parent_comment_id, created_at, author:profiles(full_name, handle, avatar_url)"
      )
      .eq("post_id", postId)
      .order("created_at", { ascending: true })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const comments = (rows || []).map((row) => {
      const authorObj = Array.isArray(row.author)
        ? row.author[0] ?? null
        : row.author ?? null;
      return {
        id: row.id,
        authorName:
          authorObj?.full_name || authorObj?.handle || "Jomvera member",
        authorHandle: authorObj?.handle || "member",
        authorAvatar: authorObj?.avatar_url || "",
        content: row.content,
        createdAt: formatRelativeCommentTime(row.created_at),
        likesCount: Number(row.likes_count || 0),
      };
    });

    return NextResponse.json(
      { comments, commentsCount: comments.length },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to load comments.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { postId } = await params;
    const body = await request.json();
    const action = body.action;

    // Public-safe view tracking (once per session per post on client)
    if (action === "view") {
      if (!UUID_REGEX.test(postId)) {
        return NextResponse.json(
          { error: "Invalid post id." },
          { status: 400 }
        );
      }
      const admin = createAdminClient();
      const { data: current } = await admin
        .from("posts")
        .select("id, views_count")
        .eq("id", postId)
        .maybeSingle();

      if (!current) {
        return NextResponse.json({ error: "Post not found." }, { status: 404 });
      }

      const nextViews = Number(current.views_count || 0) + 1;
      await admin
        .from("posts")
        .update({ views_count: nextViews })
        .eq("id", postId);

      return NextResponse.json({ success: true, viewsCount: nextViews });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: postRow } = await admin
      .from("posts")
      .select("id, author_id")
      .eq("id", postId)
      .maybeSingle();

    if (action === "like" || action === "repost") {
      if (typeof body.enabled !== "boolean") {
        return NextResponse.json(
          { error: "An interaction state is required." },
          { status: 400 }
        );
      }

      const table = action === "like" ? "post_likes" : "post_reposts";
      if (body.enabled) {
        const { error } = await supabase
          .from(table)
          .upsert(
            { user_id: user.id, post_id: postId },
            { onConflict: "user_id,post_id", ignoreDuplicates: true }
          );
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
      } else {
        const { error } = await supabase
          .from(table)
          .delete()
          .eq("user_id", user.id)
          .eq("post_id", postId);
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 400 });
        }
      }

      // Sync exact count on posts table so feed and profile counts always match
      const { count: exactCount } = await admin
        .from(table)
        .select("post_id", { count: "exact", head: true })
        .eq("post_id", postId);

      const countField = action === "like" ? "likes_count" : "reposts_count";
      await admin
        .from("posts")
        .update({ [countField]: exactCount ?? 0 })
        .eq("id", postId);

      if (body.enabled && postRow?.author_id) {
        await ensureSocialNotification({
          userId: postRow.author_id,
          actorId: user.id,
          postId,
          type: action,
          title: action === "like" ? "New like" : "New repost",
          message:
            action === "like" ? "liked your post" : "reposted your post",
        });
      }

      if (body.enabled) {
        void maybeNotifyTrendingPost(postId);
      }

      return NextResponse.json({
        success: true,
        [action === "like" ? "likesCount" : "repostsCount"]: exactCount ?? 0,
      });
    }

    if (action === "comment_like") {
      const commentId =
        typeof body.commentId === "string" ? body.commentId.trim() : "";
      const enabled = body.enabled === true;

      if (!UUID_REGEX.test(commentId)) {
        return NextResponse.json(
          { error: "A valid comment ID is required." },
          { status: 400 }
        );
      }

      const { data: commentRow, error: commentError } = await admin
        .from("post_comments")
        .select("id, post_id, author_id, content, likes_count")
        .eq("id", commentId)
        .eq("post_id", postId)
        .maybeSingle();

      if (commentError || !commentRow) {
        return NextResponse.json(
          { error: "Comment not found." },
          { status: 404 }
        );
      }

      const nextLikes = Math.max(
        0,
        Number(commentRow.likes_count || 0) + (enabled ? 1 : -1)
      );

      await admin
        .from("post_comments")
        .update({ likes_count: nextLikes })
        .eq("id", commentRow.id);

      if (enabled && commentRow.author_id) {
        await ensureSocialNotification({
          userId: commentRow.author_id,
          actorId: user.id,
          postId,
          type: "like",
          title: "Comment liked",
          message: `liked your comment: "${commentRow.content.slice(0, 72)}"`,
        });
      }

      return NextResponse.json({
        success: true,
        commentId: commentRow.id,
        likesCount: nextLikes,
      });
    }

    if (action === "comment") {
      const content =
        typeof body.content === "string" ? body.content.trim() : "";
      const parentCommentId =
        typeof body.parentCommentId === "string" &&
        UUID_REGEX.test(body.parentCommentId)
          ? body.parentCommentId
          : null;

      if (!content || content.length > 1000) {
        return NextResponse.json(
          { error: "Comments must contain 1 to 1000 characters." },
          { status: 400 }
        );
      }

      const { data: comment, error } = await supabase
        .from("post_comments")
        .insert({
          post_id: postId,
          author_id: user.id,
          parent_comment_id: parentCommentId,
          content,
        })
        .select(
          "id, content, likes_count, created_at, author:profiles(full_name, handle, avatar_url)"
        )
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }

      const { count: exactComments } = await admin
        .from("post_comments")
        .select("id", { count: "exact", head: true })
        .eq("post_id", postId);

      await admin
        .from("posts")
        .update({ comments_count: exactComments ?? 0 })
        .eq("id", postId);

      // Notify post author in Activity
      if (postRow?.author_id) {
        await ensureSocialNotification({
          userId: postRow.author_id,
          actorId: user.id,
          postId,
          type: "comment",
          title: "New comment",
          message: `commented: "${content.slice(0, 80)}"`,
        });
      }

      // Notify parent comment author if replying directly to a comment
      if (parentCommentId) {
        const { data: parentComment } = await admin
          .from("post_comments")
          .select("author_id")
          .eq("id", parentCommentId)
          .maybeSingle();
        if (
          parentComment?.author_id &&
          parentComment.author_id !== postRow?.author_id
        ) {
          await ensureSocialNotification({
            userId: parentComment.author_id,
            actorId: user.id,
            postId,
            type: "comment",
            title: "New reply",
            message: `replied to your comment: "${content.slice(0, 80)}"`,
          });
        }
      }

      // Notify any @mentioned users (including @username replies!) in Activity
      const mentionedHandles = extractMentions(content);
      if (mentionedHandles.length > 0) {
        await notifyMentionedHandles({
          actorId: user.id,
          postId,
          handles: mentionedHandles,
          contextLabel: "comment",
          previewText: content,
          excludeUserIds: postRow?.author_id ? [postRow.author_id] : [],
        });
      }

      // Check if this post just crossed a trending engagement threshold
      void maybeNotifyTrendingPost(postId);

      return NextResponse.json(
        { comment, commentsCount: exactComments ?? 0 },
        { status: 201 }
      );
    }

    return NextResponse.json(
      { error: "Unsupported interaction." },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to update interaction.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * PATCH /api/posts/[postId]/interactions
 * Allows the authenticated owner of a comment or reply to edit its text.
 */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const { postId } = await params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      commentId?: string;
      content?: string;
    } | null;

    const commentId = String(body?.commentId || "").trim();
    const content = String(body?.content || "").trim();

    if (!UUID_REGEX.test(postId) || !UUID_REGEX.test(commentId)) {
      return NextResponse.json(
        { error: "Valid post and comment ids are required." },
        { status: 400 }
      );
    }

    if (!content) {
      return NextResponse.json(
        { error: "Comment text cannot be empty." },
        { status: 400 }
      );
    }

    if (content.length > 1200) {
      return NextResponse.json(
        { error: "Comment cannot exceed 1,200 characters." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: updated, error } = await admin
      .from("post_comments")
      .update({ content })
      .eq("id", commentId)
      .eq("post_id", postId)
      .eq("author_id", user.id)
      .select("id, content")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Comment not found or you do not have permission to edit it." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, comment: updated });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to update comment.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
