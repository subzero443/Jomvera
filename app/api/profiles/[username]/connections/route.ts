import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";

type ConnectionsRouteContext = {
  params: Promise<{ username: string }>;
};

export interface ProfileConnectionUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  campus: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  isFollowingByViewer: boolean;
  isCurrentUser: boolean;
}

export async function GET(
  request: NextRequest,
  { params }: ConnectionsRouteContext
) {
  try {
    const { username: rawUsername } = await params;
    const username = rawUsername.trim().toLowerCase();
    const typeParam = request.nextUrl.searchParams.get("type");
    const listType: "followers" | "following" =
      typeParam === "following" ? "following" : "followers";

    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return NextResponse.json(
        { error: "Invalid username." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const supabase = await createClient();
    const {
      data: { user: viewer },
    } = await supabase.auth.getUser();

    const { data: target, error: targetError } = await admin
      .from("profiles")
      .select("id, handle, full_name, is_private, status, deleted_at")
      .eq("handle", username)
      .maybeSingle();

    if (targetError || !target || target.deleted_at || target.status === "suspended") {
      return NextResponse.json(
        { error: "Profile not found." },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const isOwner = Boolean(viewer && viewer.id === target.id);

    // Enforce private account visibility
    if (target.is_private && !isOwner) {
      let viewerIsAcceptedFollower = false;
      if (viewer) {
        const { data: followRow } = await admin
          .from("follows")
          .select("follower_id")
          .eq("follower_id", viewer.id)
          .eq("following_id", target.id)
          .eq("status", "accepted")
          .maybeSingle();
        viewerIsAcceptedFollower = Boolean(followRow);
      }

      if (!viewerIsAcceptedFollower) {
        return NextResponse.json(
          {
            type: listType,
            restricted: true,
            users: [] as ProfileConnectionUser[],
            followersCount: 0,
            followingCount: 0,
          },
          { headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const [
      { count: followersCount },
      { count: followingCount },
      connectionsQuery,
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
      listType === "followers"
        ? admin
            .from("follows")
            .select("follower_id, created_at")
            .eq("following_id", target.id)
            .eq("status", "accepted")
            .order("created_at", { ascending: false })
            .limit(100)
        : admin
            .from("follows")
            .select("following_id, created_at")
            .eq("follower_id", target.id)
            .eq("status", "accepted")
            .order("created_at", { ascending: false })
            .limit(100),
    ]);

    if (connectionsQuery.error) {
      return NextResponse.json(
        { error: "Unable to load connections." },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }

    const orderedIds = (connectionsQuery.data || [])
      .map((row) =>
        listType === "followers"
          ? (row as { follower_id?: string }).follower_id
          : (row as { following_id?: string }).following_id
      )
      .filter((id): id is string => typeof id === "string" && id.length > 0);

    if (orderedIds.length === 0) {
      return NextResponse.json(
        {
          type: listType,
          restricted: false,
          users: [] as ProfileConnectionUser[],
          followersCount: followersCount ?? 0,
          followingCount: followingCount ?? 0,
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const [{ data: profileRows }, viewerFollowsResult] = await Promise.all([
      admin
        .from("profiles")
        .select(
          "id, handle, full_name, avatar_url, bio, campus, is_verified, subscription_tier, status, deleted_at"
        )
        .in("id", orderedIds),
      viewer
        ? admin
            .from("follows")
            .select("following_id")
            .eq("follower_id", viewer.id)
            .in("following_id", orderedIds)
            .eq("status", "accepted")
        : Promise.resolve({ data: [] as Array<{ following_id: string }> }),
    ]);

    const viewerFollowingIdSet = new Set<string>(
      (viewerFollowsResult.data || []).map((row) => row.following_id)
    );

    const profileMap = new Map(
      (profileRows || [])
        .filter((p) => !p.deleted_at && p.status !== "suspended" && p.handle)
        .map((p) => [p.id, p])
    );

    const users: ProfileConnectionUser[] = orderedIds
      .map((id) => profileMap.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((p) => {
        const isBusinessVerified =
          BUSINESS_SUBSCRIPTION_ENABLED &&
          Boolean(p.is_verified) &&
          p.subscription_tier === "BUSINESS";
        return {
          id: p.id,
          username: String(p.handle).toLowerCase(),
          displayName: p.full_name || `@${p.handle}`,
          avatarUrl: p.avatar_url || null,
          bio: p.bio || "",
          campus: p.campus || "",
          isVerified: Boolean(p.is_verified),
          isBusinessVerified,
          isFollowingByViewer: viewerFollowingIdSet.has(p.id),
          isCurrentUser: Boolean(viewer && viewer.id === p.id),
        };
      });

    return NextResponse.json(
      {
        type: listType,
        restricted: false,
        users,
        followersCount: followersCount ?? users.length,
        followingCount: followingCount ?? 0,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to load connections.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
