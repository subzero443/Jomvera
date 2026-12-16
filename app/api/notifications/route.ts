import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/notifications/web-push-sender";

const SOCIAL_NOTIFICATION_TYPES = [
  "follow",
  "like",
  "comment",
  "repost",
  "mention",
] as const;

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();

    if (request.nextUrl.searchParams.get("count") === "1") {
      const { count, error } = await admin
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false)
        .in("type", [...SOCIAL_NOTIFICATION_TYPES]);
      if (error) {
        return NextResponse.json(
          { error: "Unable to load notification count." },
          { status: 500 }
        );
      }
      return NextResponse.json({ unreadCount: count || 0 });
    }

    const [{ data: rows, error }, { count, error: countError }] =
      await Promise.all([
        admin
          .from("notifications")
          .select("id, actor_id, post_id, type, message, is_read, created_at")
          .eq("user_id", user.id)
          .in("type", [...SOCIAL_NOTIFICATION_TYPES])
          .order("created_at", { ascending: false })
          .limit(50),
        admin
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("is_read", false)
          .in("type", [...SOCIAL_NOTIFICATION_TYPES]),
      ]);

    if (error || countError) {
      return NextResponse.json(
        { error: "Unable to load notifications." },
        { status: 500 }
      );
    }

    const actorIds = Array.from(
      new Set((rows || []).flatMap((row) => (row.actor_id ? [row.actor_id] : [])))
    );
    const postIds = Array.from(
      new Set((rows || []).flatMap((row) => (row.post_id ? [row.post_id] : [])))
    );

    const [actorsResult, postsResult] = await Promise.all([
      actorIds.length
        ? admin
            .from("profiles")
            .select("id, handle, full_name, avatar_url")
            .in("id", actorIds)
        : Promise.resolve({ data: [], error: null }),
      postIds.length
        ? admin.from("posts").select("id, content").in("id", postIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (actorsResult.error || postsResult.error) {
      return NextResponse.json(
        { error: "Unable to load notification details." },
        { status: 500 }
      );
    }

    const actors = new Map(
      (actorsResult.data || []).map((actor) => [actor.id, actor])
    );
    const posts = new Map(
      (postsResult.data || []).map((post) => [post.id, post])
    );

    const notificationsList = (rows || []).flatMap((row) => {
      if (
        !SOCIAL_NOTIFICATION_TYPES.includes(
          row.type as (typeof SOCIAL_NOTIFICATION_TYPES)[number]
        )
      ) {
        return [];
      }

      const actor = row.actor_id ? actors.get(row.actor_id) : undefined;
      const post = row.post_id ? posts.get(row.post_id) : undefined;
      return [
        {
          id: row.id,
          type: row.type as (typeof SOCIAL_NOTIFICATION_TYPES)[number],
          actors: [
            {
              name: actor?.full_name || actor?.handle || "Jomvera member",
              username: actor?.handle || "member",
              avatar: actor?.avatar_url || "",
            },
          ],
          message: row.message || undefined,
          postId: row.post_id || undefined,
          postPreview: post?.content?.slice(0, 120) || undefined,
          timestamp: row.created_at,
          isRead: row.is_read,
        },
      ];
    });

    const counts = {
      total: notificationsList.length,
      unread: count || 0,
      follow: notificationsList.filter((n) => n.type === "follow").length,
      like: notificationsList.filter((n) => n.type === "like").length,
      comment: notificationsList.filter((n) => n.type === "comment").length,
      repost: notificationsList.filter((n) => n.type === "repost").length,
      mention: notificationsList.filter((n) => n.type === "mention").length,
    };

    return NextResponse.json(
      {
        unreadCount: count || 0,
        counts,
        notifications: notificationsList,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to load notifications.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const bodyText = await request.text();
    const body = bodyText ? JSON.parse(bodyText) : {};
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((id: unknown): id is string => typeof id === "string")
      : null;

    let update = supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);

    if (ids) {
      if (ids.length === 0) {
        return NextResponse.json({ success: true });
      }
      update = update.in("id", ids);
    }

    const { error } = await update;
    if (error) {
      return NextResponse.json(
        { error: "Unable to update notifications." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to update notifications.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const title =
      typeof body?.title === "string" && body.title.trim()
        ? body.title.trim().slice(0, 120)
        : "Jomvera Live Alert";
    const message =
      typeof body?.message === "string" && body.message.trim()
        ? body.message.trim().slice(0, 240)
        : "Real-time notifications are connected and working on your device.";

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("notifications")
      .insert({
        user_id: user.id,
        actor_id: user.id,
        type: "mention",
        title,
        message,
        is_read: false,
      })
      .select("id, type, title, message, is_read, created_at")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Unable to create test notification." },
        { status: 500 }
      );
    }

    const pushResult = await sendPushToUser(user.id, {
      title,
      body: message,
      url: "/notifications",
      tag: `test-${data.id}`,
      topic: "activity",
    });

    return NextResponse.json(
      { success: true, notification: data, push: pushResult },
      { status: 201, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to create test notification.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
