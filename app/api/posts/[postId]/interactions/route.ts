import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { extractMentions } from "@/lib/jomvera-social";
import {
  ensureSocialNotification,
  notifyMentionedHandles,
} from "@/lib/notifications/social-notifications";

type RouteContext = {
  params: Promise<{ postId: string }>;
};

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { postId } = await params;
    const body = await request.json();
    const action = body.action;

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

      return NextResponse.json({
        success: true,
        [action === "like" ? "likesCount" : "repostsCount"]: exactCount ?? 0,
      });
    }

    if (action === "comment") {
      const content =
        typeof body.content === "string" ? body.content.trim() : "";
      if (!content || content.length > 1000) {
        return NextResponse.json(
          { error: "Comments must contain 1 to 1000 characters." },
          { status: 400 }
        );
      }

      const { data: comment, error } = await supabase
        .from("post_comments")
        .insert({ post_id: postId, author_id: user.id, content })
        .select(
          "id, content, created_at, author:profiles(full_name, handle, avatar_url)"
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

      if (postRow?.author_id) {
        await ensureSocialNotification({
          userId: postRow.author_id,
          actorId: user.id,
          postId,
          type: "comment",
          title: "New comment",
          message: `commented: ${content.slice(0, 80)}`,
        });
      }

      const mentionedHandles = extractMentions(content);
      if (mentionedHandles.length > 0) {
        await notifyMentionedHandles({
          actorId: user.id,
          postId,
          handles: mentionedHandles,
          contextLabel: "comment",
        });
      }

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
