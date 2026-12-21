import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MEDIA_CONFIG } from "@/lib/media-config";
import { extractHashtags, extractMentions } from "@/lib/jomvera-social";
import { getMediaStorageProvider } from "@/lib/media/storage-provider";
import {
  computeVideoExpiresAt,
  isValidVideoExpiryOption,
} from "@/lib/media/video-expiry-helpers";
import {
  extractOwnedPathsFromPost,
  filterUnsharedDeletablePaths,
  runExpiredVideoCleanup,
} from "@/lib/media/video-expiry";
import { notifyMentionedHandles } from "@/lib/notifications/social-notifications";

type PostMediaInput = {
  id?: string;
  url: string;
  type: "image" | "video";
  alt?: string;
  durationSeconds?: number;
  storagePath?: string;
  thumbnailUrl?: string;
  thumbnailStoragePath?: string;
  provider?: "supabase" | "external";
  mimeType?: string;
  fileSizeBytes?: number;
  width?: number;
  height?: number;
};

function isOwnedStoragePath(userId: string, candidate: unknown): candidate is string {
  return (
    typeof candidate === "string" &&
    candidate.startsWith(`${userId}/`) &&
    !candidate.split("/").some((segment) => segment === "..")
  );
}

function collectOwnedStoragePaths(
  userId: string,
  items: PostMediaInput[]
): string[] {
  const paths: string[] = [];
  for (const item of items) {
    if (isOwnedStoragePath(userId, item.storagePath)) {
      paths.push(item.storagePath);
    }
    if (isOwnedStoragePath(userId, item.thumbnailStoragePath)) {
      paths.push(item.thumbnailStoragePath);
    }
  }
  return Array.from(new Set(paths));
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const page = Math.max(
      1,
      Number(request.nextUrl.searchParams.get("page") || "1")
    );
    const limit = Math.min(
      20,
      Math.max(
        1,
        Number(
          request.nextUrl.searchParams.get("limit") ||
            MEDIA_CONFIG.feed.pageSize
        )
      )
    );
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const authorHandleParam = (request.nextUrl.searchParams.get("author") || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    const likedByParam = (request.nextUrl.searchParams.get("likedBy") || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    const repostedByParam = (
      request.nextUrl.searchParams.get("repostedBy") || ""
    )
      .trim()
      .replace(/^@/, "")
      .toLowerCase();
    const mediaTypeParam = (request.nextUrl.searchParams.get("mediaType") || "")
      .trim()
      .toLowerCase();
    const includeExpiredNotices =
      request.nextUrl.searchParams.get("includeExpiredNotices") === "1";

    const nowIso = new Date().toISOString();

    // Automatically clean up any expired posts/videos whose duration has elapsed
    try {
      const admin = createAdminClient();
      const { count: dueCount } = await admin
        .from("posts")
        .select("id", { count: "exact", head: true })
        .not("expires_at", "is", null)
        .lte("expires_at", nowIso)
        .in("deletion_status", ["active", "pending_deletion", "failed"]);
      if ((dueCount ?? 0) > 0) {
        await runExpiredVideoCleanup({
          batchSize: 15,
          triggeredBy: "feed_auto",
        });
      }
    } catch {
      // Non-fatal; feed query below still excludes expired posts strictly
    }

    let authorIdFilter: string | null = null;
    if (authorHandleParam) {
      if (!/^[a-z0-9_]{3,24}$/.test(authorHandleParam)) {
        return NextResponse.json({
          posts: [],
          likedPostIds: [],
          repostedPostIds: [],
          followingHandles: [],
          hasMore: false,
        });
      }
      const { data: authorRow } = await supabase
        .from("profiles")
        .select("id")
        .eq("handle", authorHandleParam)
        .is("deleted_at", null)
        .maybeSingle();

      if (!authorRow) {
        return NextResponse.json({
          posts: [],
          likedPostIds: [],
          repostedPostIds: [],
          followingHandles: [],
          hasMore: false,
        });
      }
      authorIdFilter = authorRow.id;
    }

    let interactionPostOrder: string[] | null = null;
    const interactionHandle = likedByParam || repostedByParam;
    if (interactionHandle) {
      if (!/^[a-z0-9_]{3,24}$/.test(interactionHandle)) {
        return NextResponse.json({
          posts: [],
          likedPostIds: [],
          repostedPostIds: [],
          followingHandles: [],
          hasMore: false,
        });
      }
      const adminForInteractions = createAdminClient();
      const { data: targetUserRow } = await adminForInteractions
        .from("profiles")
        .select("id")
        .eq("handle", interactionHandle)
        .is("deleted_at", null)
        .maybeSingle();

      if (!targetUserRow) {
        return NextResponse.json({
          posts: [],
          likedPostIds: [],
          repostedPostIds: [],
          followingHandles: [],
          hasMore: false,
        });
      }

      const interactionTable = likedByParam ? "post_likes" : "post_reposts";
      const { data: interactionRows } = await adminForInteractions
        .from(interactionTable)
        .select("post_id, created_at")
        .eq("user_id", targetUserRow.id)
        .order("created_at", { ascending: false })
        .range(from, to);

      const orderedIds = Array.from(
        new Set(
          (interactionRows || [])
            .map((r) => r.post_id)
            .filter((id): id is string => typeof id === "string" && Boolean(id))
        )
      );

      if (orderedIds.length === 0) {
        return NextResponse.json({
          posts: [],
          likedPostIds: [],
          repostedPostIds: [],
          followingHandles: [],
          hasMore: false,
        });
      }
      interactionPostOrder = orderedIds;
    }

    // Deleted & expired content is strictly excluded server-side from ordinary feed queries
    const postReader = interactionPostOrder ? createAdminClient() : supabase;
    let postsQuery = postReader
      .from("posts")
      .select(
        "id, author_id, pillar, content_type, content, media_url, media_type, media_items, hashtags, mentions, likes_count, comments_count, reposts_count, shares_count, views_count, is_sponsored, sponsor_meta, target_campus, storage_provider, storage_path, expires_at, expired_at, deletion_status, deleted_at, created_at, author:profiles!posts_author_id_fkey(full_name, handle, avatar_url, is_verified, subscription_tier, campus, is_private)",
        { count: "exact" }
      )
      .is("deleted_at", null)
      .is("expired_at", null)
      .eq("deletion_status", "active")
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (interactionPostOrder) {
      postsQuery = postsQuery.in("id", interactionPostOrder);
    } else if (authorIdFilter) {
      postsQuery = postsQuery.eq("author_id", authorIdFilter);
    }
    if (mediaTypeParam === "video") {
      postsQuery = postsQuery.in("content_type", ["short_video", "long_video"]);
    }

    const { data: rawData, error, count } = interactionPostOrder
      ? await postsQuery
      : await postsQuery.range(from, to);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const data = interactionPostOrder
      ? interactionPostOrder
          .map((id) => (rawData || []).find((row) => row.id === id))
          .filter((row): row is NonNullable<typeof row> => Boolean(row))
      : rawData;

    const postIds = (data || []).map((post) => post.id);
    const commentsByPostId = new Map<
      string,
      Array<{
        id: string;
        content: string;
        likes_count: number;
        parent_comment_id: string | null;
        created_at: string;
        author: {
          full_name: string | null;
          handle: string | null;
          avatar_url: string | null;
        } | null;
      }>
    >();

    if (postIds.length > 0) {
      try {
        const adminForComments = createAdminClient();
        const { data: commentRows } = await adminForComments
          .from("post_comments")
          .select(
            "id, post_id, parent_comment_id, content, likes_count, created_at, author:profiles(full_name, handle, avatar_url)"
          )
          .in("post_id", postIds)
          .order("created_at", { ascending: true })
          .limit(300);

        for (const row of commentRows || []) {
          const authorObj = Array.isArray(row.author)
            ? row.author[0] ?? null
            : row.author ?? null;
          const bucket = commentsByPostId.get(row.post_id) || [];
          bucket.push({
            id: row.id,
            content: row.content,
            likes_count: Number(row.likes_count || 0),
            parent_comment_id: row.parent_comment_id || null,
            created_at: row.created_at,
            author: authorObj
              ? {
                  full_name: authorObj.full_name || null,
                  handle: authorObj.handle || null,
                  avatar_url: authorObj.avatar_url || null,
                }
              : null,
          });
          commentsByPostId.set(row.post_id, bucket);
        }
      } catch {
        // Non-fatal fallback; posts still load
      }
    }

    let likedPostIds: string[] = [];
    let repostedPostIds: string[] = [];
    let followingHandles: string[] = [];
    if (user) {
      const [likesResult, repostsResult] = postIds.length
        ? await Promise.all([
            supabase
              .from("post_likes")
              .select("post_id")
              .eq("user_id", user.id)
              .in("post_id", postIds),
            supabase
              .from("post_reposts")
              .select("post_id")
              .eq("user_id", user.id)
              .in("post_id", postIds),
          ])
        : [
            { data: [], error: null },
            { data: [], error: null },
          ];

      const { data: followRows, error: followsError } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", user.id)
        .eq("status", "accepted");

      const followedIds = (followRows || []).map((follow) => follow.following_id);
      const { data: followedProfiles, error: profilesError } = followedIds.length
        ? await supabase
            .from("profiles")
            .select("handle")
            .in("id", followedIds)
        : { data: [], error: null };

      if (
        likesResult.error ||
        repostsResult.error ||
        followsError ||
        profilesError
      ) {
        return NextResponse.json(
          { error: "Unable to load your feed preferences." },
          { status: 500 }
        );
      }

      likedPostIds = (likesResult.data || []).map((item) => item.post_id);
      repostedPostIds = (repostsResult.data || []).map((item) => item.post_id);
      followingHandles = (followedProfiles || [])
        .map((profile) => profile.handle)
        .filter((handle): handle is string => Boolean(handle));
    }

    const normalizedPosts = (data || []).map((post) => ({
      ...post,
      author: Array.isArray(post.author)
        ? post.author[0] ?? null
        : post.author ?? null,
      comments: commentsByPostId.get(post.id) || [],
    }));

    let expiredDeletedNotices: Array<{
      id: string;
      caption: string;
      authorName: string;
      authorHandle: string;
      expiresAt: string | null;
      deletedAt: string | null;
    }> = [];

    if (includeExpiredNotices && user && authorIdFilter === user.id) {
      try {
        const admin = createAdminClient();
        const { data: expiredRows } = await admin
          .from("posts")
          .select(
            "id, content, expires_at, expired_at, deleted_media_at, deleted_at, deletion_status, author:profiles!posts_author_id_fkey(full_name, handle)"
          )
          .eq("author_id", user.id)
          .not("expires_at", "is", null)
          .or(
            `deletion_status.eq.deleted,deletion_status.eq.retained_external,expired_at.not.is.null,expires_at.lte.${nowIso}`
          )
          .order("expires_at", { ascending: false })
          .limit(20);

        expiredDeletedNotices = (expiredRows || []).map((row) => {
          const authorObj = Array.isArray(row.author)
            ? row.author[0] ?? null
            : row.author ?? null;
          return {
            id: row.id,
            caption: (row.content || "Video post").trim(),
            authorName: authorObj?.full_name || "You",
            authorHandle: authorObj?.handle || authorHandleParam,
            expiresAt: row.expires_at || null,
            deletedAt:
              row.deleted_media_at ||
              row.deleted_at ||
              row.expired_at ||
              row.expires_at ||
              null,
          };
        });
      } catch {
        expiredDeletedNotices = [];
      }
    }

    return NextResponse.json({
      posts: normalizedPosts,
      expiredDeletedNotices,
      likedPostIds,
      repostedPostIds,
      followingHandles,
      page,
      limit,
      total: count || 0,
      hasMore: (count || 0) > to + 1,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load feed posts";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  let uploadedPathsForCleanup: string[] = [];

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: postingSetting, error: settingsError } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "content_posting_enabled")
      .maybeSingle();

    if (settingsError || !postingSetting) {
      return NextResponse.json(
        { error: "Post settings are unavailable. Please try again later." },
        { status: 503 }
      );
    }

    if (postingSetting.value === false) {
      return NextResponse.json(
        { error: "Posting is temporarily disabled." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const content = String(body.content || "").trim();
    const contentType = body.content_type || "text";
    const pillar = body.pillar || "entertainment";
    const rawMediaItems = Array.isArray(body.media_items) ? body.media_items : [];
    const allowedContentTypes = ["text", "image", "carousel", "short_video"];

    if (contentType === "long_video") {
      return NextResponse.json(
        {
          error: `Only short videos up to ${MEDIA_CONFIG.video.maxDurationSeconds} seconds and ${MEDIA_CONFIG.video.maxSizeMB} MB are supported initially.`,
        },
        { status: 400 }
      );
    }

    if (!allowedContentTypes.includes(contentType)) {
      return NextResponse.json(
        { error: "Unsupported post format." },
        { status: 400 }
      );
    }

    if (
      rawMediaItems.some(
        (item: unknown) =>
          !item ||
          typeof item !== "object" ||
          !("url" in item) ||
          typeof item.url !== "string" ||
          !("type" in item) ||
          (item.type !== "image" && item.type !== "video")
      )
    ) {
      return NextResponse.json(
        { error: "Media items must be valid images or MP4 videos." },
        { status: 400 }
      );
    }

    const typedRawItems = rawMediaItems as PostMediaInput[];
    uploadedPathsForCleanup = collectOwnedStoragePaths(user.id, typedRawItems);

    const cleanupOnFailure = async () => {
      if (uploadedPathsForCleanup.length > 0) {
        await getMediaStorageProvider().deleteMany(uploadedPathsForCleanup);
      }
    };

    if (
      typedRawItems.some(
        (item) =>
          (item.storagePath !== undefined &&
            !isOwnedStoragePath(user.id, item.storagePath)) ||
          (item.thumbnailStoragePath !== undefined &&
            !isOwnedStoragePath(user.id, item.thumbnailStoragePath))
      )
    ) {
      await cleanupOnFailure();
      return NextResponse.json(
        { error: "Uploaded media must belong to your account." },
        { status: 400 }
      );
    }

    const storageProvider = getMediaStorageProvider();
    const mediaItems: PostMediaInput[] = typedRawItems.map((item) => {
      const resolvedUrl = item.storagePath
        ? storageProvider.getPublicUrl(item.storagePath)
        : item.url;
      const resolvedThumbUrl = item.thumbnailStoragePath
        ? storageProvider.getPublicUrl(item.thumbnailStoragePath)
        : item.thumbnailUrl;

      return {
        ...item,
        url: resolvedUrl,
        ...(resolvedThumbUrl ? { thumbnailUrl: resolvedThumbUrl } : {}),
        provider: item.storagePath ? storageProvider.name : "external",
      };
    });

    if (!content && mediaItems.length === 0) {
      await cleanupOnFailure();
      return NextResponse.json(
        { error: "Post must include a caption or media." },
        { status: 400 }
      );
    }

    if (content.length > MEDIA_CONFIG.caption.maxLength) {
      await cleanupOnFailure();
      return NextResponse.json(
        {
          error: `Caption exceeds maximum of ${MEDIA_CONFIG.caption.maxLength} characters.`,
        },
        { status: 400 }
      );
    }

    if (
      contentType === "carousel" &&
      (mediaItems.length < MEDIA_CONFIG.carousel.minItems ||
        mediaItems.length > MEDIA_CONFIG.carousel.maxItems)
    ) {
      await cleanupOnFailure();
      return NextResponse.json(
        {
          error: `Carousel needs ${MEDIA_CONFIG.carousel.minItems} to ${MEDIA_CONFIG.carousel.maxItems} photos.`,
        },
        { status: 400 }
      );
    }

    if (
      (contentType === "image" &&
        (mediaItems.length !== 1 || mediaItems[0].type !== "image")) ||
      (contentType === "carousel" &&
        mediaItems.some((item) => item.type !== "image")) ||
      (contentType === "short_video" &&
        (mediaItems.length !== 1 || mediaItems[0].type !== "video")) ||
      (contentType === "text" && mediaItems.length > 0)
    ) {
      await cleanupOnFailure();
      return NextResponse.json(
        { error: "Media does not match the selected post format." },
        { status: 400 }
      );
    }

    // Server-side video constraints & expiry duration check
    let videoExpiresAt: string | null = null;
    if (contentType === "short_video") {
      const requestedExpiry =
        body.expiry_duration ?? MEDIA_CONFIG.video.defaultExpiryOption;
      if (!isValidVideoExpiryOption(requestedExpiry)) {
        await cleanupOnFailure();
        return NextResponse.json(
          {
            error:
              "Invalid video expiry duration. Choose 24 hours, 3 days, 5 days, or 7 days.",
          },
          { status: 400 }
        );
      }
      videoExpiresAt = computeVideoExpiresAt(requestedExpiry);

      const videoItem = mediaItems[0];
      if (
        typeof videoItem.durationSeconds === "number" &&
        videoItem.durationSeconds > MEDIA_CONFIG.video.maxDurationSeconds + 0.5
      ) {
        await cleanupOnFailure();
        return NextResponse.json(
          {
            error: `Video duration cannot exceed ${MEDIA_CONFIG.video.maxDurationSeconds} seconds.`,
          },
          { status: 400 }
        );
      }
      if (
        typeof videoItem.fileSizeBytes === "number" &&
        videoItem.fileSizeBytes > MEDIA_CONFIG.video.maxSizeBytes
      ) {
        await cleanupOnFailure();
        return NextResponse.json(
          {
            error: `Video size cannot exceed ${MEDIA_CONFIG.video.maxSizeMB} MB.`,
          },
          { status: 400 }
        );
      }
      if (
        videoItem.mimeType &&
        !MEDIA_CONFIG.video.acceptedMimeTypes.includes(videoItem.mimeType)
      ) {
        await cleanupOnFailure();
        return NextResponse.json(
          {
            error: `Only ${MEDIA_CONFIG.video.acceptedCodecsLabel} videos are supported initially.`,
          },
          { status: 400 }
        );
      }
    }

    const requestedPostId =
      typeof body.id === "string" ? body.id.trim() : undefined;
    if (
      requestedPostId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        requestedPostId
      )
    ) {
      await cleanupOnFailure();
      return NextResponse.json({ error: "Invalid post id." }, { status: 400 });
    }

    if (requestedPostId) {
      const { data: existingPost, error: existingPostError } = await supabase
        .from("posts")
        .select("id, author_id")
        .eq("id", requestedPostId)
        .eq("author_id", user.id)
        .maybeSingle();

      if (existingPostError) {
        return NextResponse.json(
          { error: "Unable to verify this post retry." },
          { status: 500 }
        );
      }
      if (existingPost) {
        return NextResponse.json(
          { success: true, post: existingPost },
          { status: 200 }
        );
      }
    }

    const ALLOWED_CAMPUS_CODES = new Set([
      "ALL",
      "FUTA",
      "OAU",
      "UNILAG",
      "UI",
      "UNIBEN",
    ]);
    const requestedAudience =
      body.audience === "followers"
        ? "followers"
        : body.audience === "selected_campuses"
          ? "selected_campuses"
          : "everyone";
    const selectedCampuses: string[] =
      requestedAudience === "selected_campuses" &&
      Array.isArray(body.selected_campuses)
        ? Array.from(
            new Set(
              body.selected_campuses
                .map((c: unknown) => String(c || "").trim().toUpperCase())
                .filter((c: string) => ALLOWED_CAMPUS_CODES.has(c))
            )
          )
        : [];

    const hashtags = Array.from(
      new Set([
        ...extractHashtags(content).slice(0, MEDIA_CONFIG.caption.maxHashtags),
        ...(requestedAudience === "followers" ? ["audience:followers"] : []),
        ...selectedCampuses.map((c) => `campus:${c}`),
      ])
    );
    const mentions = extractMentions(content).slice(
      0,
      MEDIA_CONFIG.caption.maxMentions
    );

    const mediaType =
      mediaItems.length === 0
        ? "none"
        : mediaItems[0].type === "video"
          ? "video"
          : "image";
    const primaryMedia = mediaItems[0];
    const primaryStorageProvider = primaryMedia?.provider || "supabase";
    const primaryStoragePath = primaryMedia?.storagePath || null;

    const { data, error } = await supabase
      .from("posts")
      .insert([
        {
          ...(requestedPostId ? { id: requestedPostId } : {}),
          author_id: user.id,
          pillar,
          content_type: contentType,
          content,
          media_items: mediaItems,
          media_url: primaryMedia?.url || null,
          media_type: mediaType,
          storage_provider: primaryStorageProvider,
          storage_path: primaryStoragePath,
          expires_at: videoExpiresAt,
          expired_at: null,
          deletion_status: "active",
          hashtags,
          mentions,
          status: "published",
        },
      ])
      .select()
      .single();

    if (error) {
      await cleanupOnFailure();
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (mentions.length > 0 && data?.id) {
      await notifyMentionedHandles({
        actorId: user.id,
        postId: data.id,
        handles: mentions,
        contextLabel: "post",
      });
    }

    return NextResponse.json({ success: true, post: data }, { status: 201 });
  } catch (err: unknown) {
    if (uploadedPathsForCleanup.length > 0) {
      await getMediaStorageProvider()
        .deleteMany(uploadedPathsForCleanup)
        .catch(() => {});
    }
    const message =
      err instanceof Error ? err.message : "Failed to publish post";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      id?: string;
      content?: string;
    } | null;

    const postId = String(body?.id || "").trim();
    const content = String(body?.content || "").trim();

    if (!postId) {
      return NextResponse.json(
        { error: "Post id is required." },
        { status: 400 }
      );
    }

    if (content.length > 2000) {
      return NextResponse.json(
        { error: "Post text cannot exceed 2,000 characters." },
        { status: 400 }
      );
    }

    const hashtags = Array.from(
      new Set(
        (content.match(/#[a-zA-Z0-9_]+/g) || []).map((t) =>
          t.slice(1).toLowerCase()
        )
      )
    ).slice(0, 15);
    const mentions = Array.from(
      new Set(
        (content.match(/@[a-zA-Z0-9_]+/g) || []).map((m) =>
          m.slice(1).toLowerCase()
        )
      )
    ).slice(0, 15);

    const { data: updated, error } = await supabase
      .from("posts")
      .update({
        content,
        hashtags,
        mentions,
      })
      .eq("id", postId)
      .eq("author_id", user.id)
      .is("deleted_at", null)
      .select("id, content, hashtags, mentions")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json(
        { error: "Post not found or you do not have permission to edit it." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, post: updated });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update post";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const postId = request.nextUrl.searchParams.get("id");
    if (!postId) {
      return NextResponse.json(
        { error: "Post id is required" },
        { status: 400 }
      );
    }

    // Fetch media paths before soft-deleting so we free storage safely & immediately
    const { data: postRecord } = await supabase
      .from("posts")
      .select("id, author_id, media_type, storage_provider, storage_path, media_items, expired_at")
      .eq("id", postId)
      .eq("author_id", user.id)
      .maybeSingle();

    const nowIso = new Date().toISOString();
    let mediaDeletionStatus: "deleted" | "failed" | "retained_external" = "deleted";
    let deletionError: string | null = null;

    if (postRecord) {
      const candidatePaths = extractOwnedPathsFromPost(
        user.id,
        postRecord.storage_path,
        postRecord.media_items
      );
      const providerName = postRecord.storage_provider || "supabase";

      if (providerName === "external" && candidatePaths.length === 0) {
        mediaDeletionStatus = "retained_external";
      } else if (candidatePaths.length > 0) {
        let safePaths = candidatePaths;
        try {
          const admin = createAdminClient();
          safePaths = await filterUnsharedDeletablePaths(
            admin,
            postId,
            user.id,
            candidatePaths
          );
        } catch {
          // Proceed with owner-verified paths if admin client is unavailable
        }

        if (safePaths.length > 0) {
          const deleteResult = await getMediaStorageProvider(
            providerName
          ).deleteMany(safePaths);
          if (deleteResult.failedPaths.length > 0) {
            mediaDeletionStatus = "failed";
            deletionError = `Failed to delete ${deleteResult.failedPaths.length} media file(s) during immediate user deletion.`;
          }
        }
      }
    }

    const permanentDelete =
      request.nextUrl.searchParams.get("permanent") === "1";

    if (permanentDelete) {
      const admin = createAdminClient();
      const { error: permError } = await admin
        .from("posts")
        .delete()
        .eq("id", postId)
        .eq("author_id", user.id);

      if (permError) {
        return NextResponse.json({ error: permError.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        permanent: true,
        message: "Deleted post notice permanently removed.",
      });
    }

    // Soft-delete preserves engagement/analytics records while hiding the post immediately
    // and clearing playable media URLs + post_media rows via sync_post_media().
    const { error } = await supabase
      .from("posts")
      .update({
        deleted_at: nowIso,
        expired_at: postRecord?.expired_at || nowIso,
        deletion_status: mediaDeletionStatus,
        deleted_media_at: mediaDeletionStatus === "failed" ? null : nowIso,
        last_deletion_error: deletionError,
        media_url: null,
        media_items: [],
      })
      .eq("id", postId)
      .eq("author_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      deletionStatus: mediaDeletionStatus,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to delete post";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
