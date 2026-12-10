import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type RouteContext = {
  params: Promise<{ postId: string }>;
};

/**
 * POST /api/posts/[postId]/share
 * Increments shares_count for published, non-deleted, accessible posts.
 */
export async function POST(_request: NextRequest, { params }: RouteContext) {
  try {
    const { postId } = await params;

    if (!UUID_REGEX.test(postId)) {
      return NextResponse.json({ success: true, tracked: false });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let admin;
    try {
      admin = createAdminClient();
    } catch {
      return NextResponse.json({ success: true, tracked: false });
    }

    const { data: post } = await admin
      .from("posts")
      .select(
        "id, author_id, status, deleted_at, shares_count, author:profiles(is_private)"
      )
      .eq("id", postId)
      .maybeSingle();

    if (!post || post.deleted_at || post.status !== "published") {
      return NextResponse.json({ error: "Post not found." }, { status: 404 });
    }

    const author = Array.isArray(post.author) ? post.author[0] : post.author;
    if (author?.is_private) {
      if (!user) {
        return NextResponse.json({ error: "Private post." }, { status: 403 });
      }
      if (user.id !== post.author_id) {
        const { data: follow } = await admin
          .from("follows")
          .select("status")
          .eq("follower_id", user.id)
          .eq("following_id", post.author_id)
          .eq("status", "accepted")
          .maybeSingle();
        if (!follow) {
          return NextResponse.json({ error: "Private post." }, { status: 403 });
        }
      }
    }

    const nextCount = (post.shares_count || 0) + 1;
    await admin
      .from("posts")
      .update({ shares_count: nextCount })
      .eq("id", postId);

    return NextResponse.json({
      success: true,
      tracked: true,
      sharesCount: nextCount,
    });
  } catch {
    return NextResponse.json({ success: true, tracked: false });
  }
}
