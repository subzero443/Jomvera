import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";

export interface ActivePublicProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bio: string;
  campus: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  isPrivate: boolean;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isCurrentUser: boolean;
}

/**
 * GET /api/profiles
 * Returns active, non-deleted, non-suspended Jomvera user profiles with their
 * real uploaded profile pictures so newly signed-in users immediately see live
 * campus profiles across Home, Discover/Explore, and People search.
 */
export async function GET(request: NextRequest) {
  try {
    const query = (request.nextUrl.searchParams.get("q") || "")
      .trim()
      .toLowerCase();
    const limit = Math.min(
      50,
      Math.max(1, Number(request.nextUrl.searchParams.get("limit") || "30"))
    );

    const supabase = await createClient();
    const {
      data: { user: viewer },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    const { data: rows, error } = await admin
      .from("profiles")
      .select(
        "id, handle, full_name, avatar_url, banner_url, bio, campus, is_verified, subscription_tier, is_private, followers_count, following_count, status, deleted_at, role, created_at"
      )
      .is("deleted_at", null)
      .eq("status", "active")
      .neq("role", "super_admin")
      .not("handle", "is", null)
      .order("followers_count", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { profiles: [] as ActivePublicProfile[] },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    let viewerFollowingSet = new Set<string>();
    if (viewer) {
      const { data: follows } = await admin
        .from("follows")
        .select("following_id")
        .eq("follower_id", viewer.id)
        .eq("status", "accepted");
      viewerFollowingSet = new Set(
        (follows || []).map((f) => f.following_id)
      );
    }

    const mapped: ActivePublicProfile[] = (rows || [])
      .filter((r) => typeof r.handle === "string" && r.handle.trim().length > 0)
      .map((r) => {
        const handle = String(r.handle).trim().toLowerCase();
        const isBusinessVerified =
          BUSINESS_SUBSCRIPTION_ENABLED &&
          Boolean(r.is_verified) &&
          r.subscription_tier === "BUSINESS";
        return {
          id: r.id,
          username: handle,
          displayName: r.full_name || `@${handle}`,
          avatarUrl: r.avatar_url || null,
          bannerUrl: r.banner_url || null,
          bio: r.bio || "",
          campus: r.campus || "",
          isVerified: Boolean(r.is_verified),
          isBusinessVerified,
          isPrivate: Boolean(r.is_private),
          followersCount: Number(r.followers_count || 0),
          followingCount: Number(r.following_count || 0),
          isFollowing: viewerFollowingSet.has(r.id),
          isCurrentUser: Boolean(viewer && viewer.id === r.id),
        };
      })
      .filter((p) => {
        if (!query) return true;
        return (
          p.displayName.toLowerCase().includes(query) ||
          p.username.includes(query) ||
          p.campus.toLowerCase().includes(query) ||
          p.bio.toLowerCase().includes(query)
        );
      })
      // Prioritize highest follower counts first, then verification & real avatar
      .sort((a, b) => {
        if (b.followersCount !== a.followersCount) {
          return b.followersCount - a.followersCount;
        }
        const tieA = (a.isVerified ? 2 : 0) + (a.avatarUrl ? 1 : 0);
        const tieB = (b.isVerified ? 2 : 0) + (b.avatarUrl ? 1 : 0);
        return tieB - tieA;
      })
      .slice(0, limit);

    return NextResponse.json(
      { profiles: mapped },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { profiles: [] as ActivePublicProfile[] },
      { headers: { "Cache-Control": "no-store" } }
    );
  }
}
