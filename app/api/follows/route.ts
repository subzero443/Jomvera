import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ensureSocialNotification } from "@/lib/notifications/social-notifications";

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

    const body = await request.json();
    const username =
      typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
    if (!/^[a-z0-9_]{3,24}$/.test(username) || typeof body.enabled !== "boolean") {
      return NextResponse.json(
        { error: "A valid username and follow state are required." },
        { status: 400 }
      );
    }

    const { data: target, error: targetError } = await supabase
      .from("profiles")
      .select("id, is_private")
      .eq("handle", username)
      .is("deleted_at", null)
      .maybeSingle();

    if (targetError || !target) {
      return NextResponse.json(
        { error: "That profile could not be found." },
        { status: 404 }
      );
    }
    if (target.id === user.id) {
      return NextResponse.json(
        { error: "You cannot follow your own profile." },
        { status: 400 }
      );
    }

    if (body.enabled) {
      const { error } = await supabase.from("follows").upsert(
        {
          follower_id: user.id,
          following_id: target.id,
          status: target.is_private ? "pending" : "accepted",
        },
        { onConflict: "follower_id,following_id", ignoreDuplicates: true }
      );
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    } else {
      const { error } = await supabase
        .from("follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", target.id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
    }

    const admin = createAdminClient();
    const [
      { count: targetFollowersCount },
      { count: targetFollowingCount },
      { count: actorFollowingCount },
    ] = await Promise.all([
      admin
        .from("follows")
        .select("follower_id", { count: "exact", head: true })
        .eq("following_id", target.id)
        .eq("status", "accepted"),
      admin
        .from("follows")
        .select("following_id", { count: "exact", head: true })
        .eq("follower_id", target.id)
        .eq("status", "accepted"),
      admin
        .from("follows")
        .select("following_id", { count: "exact", head: true })
        .eq("follower_id", user.id)
        .eq("status", "accepted"),
    ]);

    await Promise.all([
      admin
        .from("profiles")
        .update({ followers_count: targetFollowersCount ?? 0 })
        .eq("id", target.id),
      admin
        .from("profiles")
        .update({ following_count: actorFollowingCount ?? 0 })
        .eq("id", user.id),
    ]);

    const { data: peerFollowsBack } = await admin
      .from("follows")
      .select("status")
      .eq("follower_id", target.id)
      .eq("following_id", user.id)
      .eq("status", "accepted")
      .maybeSingle();

    const isMutualFollow = Boolean(
      body.enabled && !target.is_private && peerFollowsBack
    );

    if (body.enabled) {
      if (isMutualFollow) {
        await Promise.all([
          ensureSocialNotification({
            userId: target.id,
            actorId: user.id,
            type: "follow",
            title: "Followed you back",
            message:
              "followed you back — end-to-end encrypted chat is now unlocked!",
          }),
          ensureSocialNotification({
            userId: user.id,
            actorId: target.id,
            type: "follow",
            title: "Mutual follow unlocked",
            message:
              "and you now follow each other — end-to-end encrypted chat is unlocked!",
          }),
        ]);
      } else {
        await Promise.all([
          ensureSocialNotification({
            userId: target.id,
            actorId: user.id,
            type: "follow",
            title: "New follower waiting",
            message: target.is_private
              ? "requested to follow you"
              : "followed you and is waiting for you to follow back to unlock chat",
          }),
          ensureSocialNotification({
            userId: user.id,
            actorId: target.id,
            type: "follow",
            title: "Waiting for follow back",
            message: target.is_private
              ? "has received your follow request"
              : "is waiting to follow you back before encrypted chat unlocks",
          }),
        ]);
      }
    }

    return NextResponse.json({
      success: true,
      following: body.enabled && !target.is_private,
      pending: body.enabled && target.is_private,
      isMutualFollow,
      followersCount: targetFollowersCount ?? 0,
      followingCount: targetFollowingCount ?? 0,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to update follow.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
