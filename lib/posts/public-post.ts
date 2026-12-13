import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  INITIAL_SOCIAL_POSTS,
  MediaItem,
  PostCommentItem,
  SocialPost,
  SponsorMeta,
} from "@/lib/jomvera-social";
import { PillarCategory } from "@/types/database";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function tryCreateAdminClient() {
  try {
    return createAdminClient();
  } catch {
    return null;
  }
}

export interface PublicPostViewerContext {
  isAuthenticated: boolean;
  userId: string | null;
  username: string | null;
  isVerified: boolean;
  isOwner: boolean;
  isLiked: boolean;
  isReposted: boolean;
  isFollowing: boolean;
}

export type PublicPostLookupResult =
  | {
      status: "ok";
      source: "database" | "sample";
      post: SocialPost;
      viewer: PublicPostViewerContext;
    }
  | { status: "private"; authorHandle?: string }
  | { status: "not_found" };

export type PostMetadataLookupResult =
  | {
      status: "ok";
      post: SocialPost;
    }
  | { status: "unavailable" };

interface RawAuthorRow {
  id?: string;
  full_name: string | null;
  handle: string | null;
  avatar_url: string | null;
  is_verified: boolean | null;
  subscription_tier?: string | null;
  campus: string | null;
  is_private: boolean | null;
  deleted_at?: string | null;
  status?: string | null;
}

interface RawPostRow {
  id: string;
  author_id: string;
  pillar: PillarCategory;
  content_type: SocialPost["contentType"];
  content: string;
  media_items: unknown;
  media_url: string | null;
  hashtags: string[] | null;
  mentions: string[] | null;
  likes_count: number | null;
  comments_count: number | null;
  reposts_count: number | null;
  shares_count: number | null;
  is_sponsored: boolean | null;
  sponsor_meta: unknown;
  status: string;
  storage_provider?: string | null;
  storage_path?: string | null;
  expires_at?: string | null;
  expired_at?: string | null;
  deletion_status?: SocialPost["deletionStatus"] | null;
  deleted_at: string | null;
  created_at: string;
  author: RawAuthorRow | RawAuthorRow[] | null;
}

interface RawCommentRow {
  id: string;
  content: string;
  likes_count?: number | null;
  created_at: string;
  author:
    | {
        full_name: string | null;
        handle: string | null;
        avatar_url: string | null;
      }
    | {
        full_name: string | null;
        handle: string | null;
        avatar_url: string | null;
      }[]
    | null;
}

function normalizeAuthor(
  raw: RawPostRow["author"]
): RawAuthorRow | null {
  if (!raw) return null;
  return Array.isArray(raw) ? raw[0] ?? null : raw;
}

function formatRelativeTimestamp(iso: string): string {
  const ageSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (ageSeconds < 60) return "Just now";
  if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m`;
  if (ageSeconds < 86400) return `${Math.floor(ageSeconds / 3600)}h`;
  if (ageSeconds < 604800) return `${Math.floor(ageSeconds / 86400)}d`;
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function parseMediaItems(row: RawPostRow): MediaItem[] {
  const items: MediaItem[] = [];
  if (Array.isArray(row.media_items)) {
    for (let i = 0; i < row.media_items.length; i += 1) {
      const candidate = row.media_items[i] as Record<string, unknown> | null;
      if (
        candidate &&
        typeof candidate.url === "string" &&
        candidate.url.trim().length > 0 &&
        (candidate.type === "image" || candidate.type === "video")
      ) {
        items.push({
          id:
            typeof candidate.id === "string"
              ? candidate.id
              : `media-${row.id}-${i}`,
          url: candidate.url,
          type: candidate.type,
          alt: typeof candidate.alt === "string" ? candidate.alt : undefined,
          durationSeconds:
            typeof candidate.durationSeconds === "number"
              ? candidate.durationSeconds
              : undefined,
          storagePath:
            typeof candidate.storagePath === "string"
              ? candidate.storagePath
              : undefined,
          thumbnailUrl:
            typeof candidate.thumbnailUrl === "string"
              ? candidate.thumbnailUrl
              : undefined,
          thumbnailStoragePath:
            typeof candidate.thumbnailStoragePath === "string"
              ? candidate.thumbnailStoragePath
              : undefined,
          provider:
            candidate.provider === "supabase" ||
            candidate.provider === "external"
              ? candidate.provider
              : undefined,
          mimeType:
            typeof candidate.mimeType === "string"
              ? candidate.mimeType
              : undefined,
          fileSizeBytes:
            typeof candidate.fileSizeBytes === "number"
              ? candidate.fileSizeBytes
              : undefined,
          width:
            typeof candidate.width === "number" ? candidate.width : undefined,
          height:
            typeof candidate.height === "number" ? candidate.height : undefined,
        });
      }
    }
  } else if (
    row.media_url &&
    (row.content_type === "image" || row.content_type === "short_video")
  ) {
    items.push({
      id: `media-${row.id}-0`,
      url: row.media_url,
      type: row.content_type === "short_video" ? "video" : "image",
    });
  }
  return items;
}

function parseSponsorMeta(raw: unknown): SponsorMeta | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.ctaLabel === "string" && typeof obj.ctaHref === "string") {
    return {
      campaignId:
        typeof obj.campaignId === "string" ? obj.campaignId : undefined,
      adFormat:
        obj.adFormat === "Sponsored Post" ||
        obj.adFormat === "Promotional Video" ||
        obj.adFormat === "Campus Campaign" ||
        obj.adFormat === "Event Promotion"
          ? obj.adFormat
          : "Sponsored Post",
      ctaLabel: obj.ctaLabel,
      ctaHref: obj.ctaHref,
      destinationType:
        obj.destinationType === "website" ||
        obj.destinationType === "whatsapp" ||
        obj.destinationType === "contact"
          ? obj.destinationType
          : undefined,
      durationDays:
        typeof obj.durationDays === "number" ? obj.durationDays : undefined,
      targetCampuses: Array.isArray(obj.targetCampuses)
        ? obj.targetCampuses.filter((c): c is string => typeof c === "string")
        : [],
    };
  }
  return undefined;
}

function mapDatabaseRowToSocialPost(
  row: RawPostRow,
  author: RawAuthorRow | null,
  comments: PostCommentItem[]
): SocialPost {
  return {
    id: row.id,
    authorId: row.author_id,
    authorName: author?.full_name || author?.handle || "Jomvera creator",
    authorHandle: author?.handle || "creator",
    authorAvatar: author?.avatar_url || "",
    authorBadge: author?.is_verified
      ? author.subscription_tier === "BUSINESS"
        ? "Business"
        : "Verified"
      : null,
    authorCampus: author?.campus || undefined,
    isPrivateAuthor: Boolean(author?.is_private),
    isSponsored: Boolean(row.is_sponsored),
    sponsorMeta: parseSponsorMeta(row.sponsor_meta),
    pillar: row.pillar,
    contentType: row.content_type,
    caption: row.content,
    hashtags: row.hashtags || [],
    mentions: row.mentions || [],
    media: parseMediaItems(row),
    likesCount: row.likes_count || 0,
    commentsCount: Math.max(row.comments_count || 0, comments.length),
    repostsCount: row.reposts_count || 0,
    sharesCount: row.shares_count || 0,
    createdAtIso: row.created_at,
    timestampLabel: formatRelativeTimestamp(row.created_at),
    deletedAt: row.deleted_at,
    expiresAt: row.expires_at ?? null,
    expiredAt: row.expired_at ?? null,
    storageProvider: row.storage_provider ?? null,
    storagePath: row.storage_path ?? null,
    deletionStatus: row.deletion_status ?? "active",
    comments,
  };
}

function mapComments(rows: RawCommentRow[] | null): PostCommentItem[] {
  return (rows || []).map((row) => {
    const author = Array.isArray(row.author) ? row.author[0] : row.author;
    return {
      id: row.id,
      authorName: author?.full_name || author?.handle || "Jomvera member",
      authorHandle: author?.handle || "member",
      authorAvatar: author?.avatar_url || "",
      content: row.content,
      createdAt: formatRelativeTimestamp(row.created_at),
      likesCount: Number(row.likes_count || 0),
    };
  });
}

function findSamplePost(postId: string): SocialPost | null {
  const sample = INITIAL_SOCIAL_POSTS.find((p) => p.id === postId);
  if (!sample) return null;
  if (sample.deletedAt || sample.contentType === "long_video") {
    return null;
  }
  return sample;
}

/**
 * Metadata-only lookup: NEVER exposes deleted, unpublished, video, or private-account posts
 * to unauthenticated social crawlers / link preview bots.
 */
export const getPublicPostForMetadata = cache(
  async (postId: string): Promise<PostMetadataLookupResult> => {
    const trimmedId = postId.trim();
    if (!trimmedId) return { status: "unavailable" };

    if (!UUID_REGEX.test(trimmedId)) {
      const sample = findSamplePost(trimmedId);
      if (!sample || sample.isPrivateAuthor) {
        return { status: "unavailable" };
      }
      return { status: "ok", post: sample };
    }

    try {
      const db = tryCreateAdminClient() ?? (await createClient());
      const { data, error } = await db
        .from("posts")
        .select(
          "id, author_id, pillar, content_type, content, media_items, media_url, hashtags, mentions, likes_count, comments_count, reposts_count, shares_count, is_sponsored, sponsor_meta, status, storage_provider, storage_path, expires_at, expired_at, deletion_status, deleted_at, created_at, author:profiles!posts_author_id_fkey(id, full_name, handle, avatar_url, is_verified, subscription_tier, campus, is_private, deleted_at, status)"
        )
        .eq("id", trimmedId)
        .is("deleted_at", null)
        .is("expired_at", null)
        .eq("deletion_status", "active")
        .eq("status", "published")
        .maybeSingle();

      if (error || !data) {
        return { status: "unavailable" };
      }

      const row = data as unknown as RawPostRow;
      const author = normalizeAuthor(row.author);
      const isExpired =
        Boolean(row.expired_at) ||
        (row.deletion_status && row.deletion_status !== "active") ||
        (row.expires_at && Date.parse(row.expires_at) <= Date.now());

      if (
        row.deleted_at ||
        isExpired ||
        row.status !== "published" ||
        row.content_type === "long_video" ||
        !author ||
        author.deleted_at ||
        author.status === "suspended" ||
        author.status === "banned" ||
        author.is_private
      ) {
        return { status: "unavailable" };
      }

      return {
        status: "ok",
        post: mapDatabaseRowToSocialPost(row, author, []),
      };
    } catch {
      return { status: "unavailable" };
    }
  }
);

/**
 * Full server-side post lookup respecting:
 * - Deleted posts (always hidden)
 * - Draft / scheduled posts (always hidden on public permalink)
 * - Video posts (excluded per platform policy)
 * - Private author accounts (only visible to author or accepted followers)
 * - Blocked accounts (hidden when blocked)
 */
export const getPublicPostForViewer = cache(
  async (postId: string): Promise<PublicPostLookupResult> => {
    const trimmedId = postId.trim();
    if (!trimmedId) return { status: "not_found" };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let viewerUsername: string | null = null;
    let viewerIsVerified = false;
    if (user) {
      const { data: viewerProfile } = await supabase
        .from("profiles")
        .select("handle, is_verified, subscription_tier")
        .eq("id", user.id)
        .maybeSingle();
      viewerUsername = viewerProfile?.handle || null;
      viewerIsVerified = Boolean(
        viewerProfile?.is_verified ||
          viewerProfile?.subscription_tier === "CREATOR_PRO" ||
          viewerProfile?.subscription_tier === "BUSINESS"
      );
    }

    // Fallback support for curated sample posts (non-UUID IDs like "sp-1")
    if (!UUID_REGEX.test(trimmedId)) {
      const sample = findSamplePost(trimmedId);
      if (!sample) return { status: "not_found" };

      if (sample.isPrivateAuthor && !user) {
        return { status: "private", authorHandle: sample.authorHandle };
      }

      return {
        status: "ok",
        source: "sample",
        post: sample,
        viewer: {
          isAuthenticated: Boolean(user),
          userId: user?.id ?? null,
          username: viewerUsername,
          isVerified: viewerIsVerified,
          isOwner:
            Boolean(viewerUsername) &&
            viewerUsername?.toLowerCase() === sample.authorHandle.toLowerCase(),
          isLiked: false,
          isReposted: false,
          isFollowing: false,
        },
      };
    }

    try {
      const db = tryCreateAdminClient() ?? (await createClient());
      const { data, error } = await db
        .from("posts")
        .select(
          "id, author_id, pillar, content_type, content, media_items, media_url, hashtags, mentions, likes_count, comments_count, reposts_count, shares_count, is_sponsored, sponsor_meta, status, storage_provider, storage_path, expires_at, expired_at, deletion_status, deleted_at, created_at, author:profiles!posts_author_id_fkey(id, full_name, handle, avatar_url, is_verified, subscription_tier, campus, is_private, deleted_at, status)"
        )
        .eq("id", trimmedId)
        .maybeSingle();

      if (error || !data) {
        return { status: "not_found" };
      }

      const row = data as unknown as RawPostRow;
      const author = normalizeAuthor(row.author);
      const isExpired =
        Boolean(row.expired_at) ||
        (row.deletion_status && row.deletion_status !== "active") ||
        (row.expires_at && Date.parse(row.expires_at) <= Date.now());

      // Strictly hide deleted, expired, unpublished, suspended-author, or long-video posts
      if (
        row.deleted_at ||
        isExpired ||
        row.status !== "published" ||
        row.content_type === "long_video" ||
        !author ||
        author.deleted_at ||
        author.status === "suspended" ||
        author.status === "banned"
      ) {
        return { status: "not_found" };
      }

      const isOwner = Boolean(user && user.id === row.author_id);
      let isFollowing = false;

      if (user && !isOwner) {
        const [followResult, blockResult] = await Promise.all([
          db
            .from("follows")
            .select("status")
            .eq("follower_id", user.id)
            .eq("following_id", row.author_id)
            .eq("status", "accepted")
            .maybeSingle(),
          db
            .from("blocked_users")
            .select("blocker_id")
            .or(
              `and(blocker_id.eq.${user.id},blocked_id.eq.${row.author_id}),and(blocker_id.eq.${row.author_id},blocked_id.eq.${user.id})`
            )
            .maybeSingle(),
        ]);

        if (blockResult.data) {
          return { status: "not_found" };
        }
        isFollowing = Boolean(followResult.data);
      }

      if (author.is_private && !isOwner && !isFollowing) {
        return {
          status: "private",
          authorHandle: author.handle || undefined,
        };
      }

      // Fetch comments + viewer interaction states
      const commentsQuery = db
        .from("post_comments")
        .select(
          "id, content, likes_count, created_at, author:profiles(full_name, handle, avatar_url)"
        )
        .eq("post_id", row.id)
        .order("created_at", { ascending: true })
        .limit(100);

      const [commentsRes, likeRes, repostRes] = await Promise.all([
        commentsQuery,
        user
          ? db
              .from("post_likes")
              .select("post_id")
              .eq("user_id", user.id)
              .eq("post_id", row.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        user
          ? db
              .from("post_reposts")
              .select("post_id")
              .eq("user_id", user.id)
              .eq("post_id", row.id)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      const comments = mapComments(
        (commentsRes.data as unknown as RawCommentRow[] | null) || []
      );
      const post = mapDatabaseRowToSocialPost(row, author, comments);

      return {
        status: "ok",
        source: "database",
        post,
        viewer: {
          isAuthenticated: Boolean(user),
          userId: user?.id ?? null,
          username: viewerUsername,
          isVerified: viewerIsVerified,
          isOwner,
          isLiked: Boolean(likeRes.data),
          isReposted: Boolean(repostRes.data),
          isFollowing,
        },
      };
    } catch {
      return { status: "not_found" };
    }
  }
);
