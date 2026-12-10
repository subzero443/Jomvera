import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

      return NextResponse.json({ success: true });
    }

    if (action === "comment") {
      const content = typeof body.content === "string" ? body.content.trim() : "";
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

      return NextResponse.json({ comment }, { status: 201 });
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
