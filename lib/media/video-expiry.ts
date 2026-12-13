import { createAdminClient } from "@/lib/supabase/admin";
import { MEDIA_CONFIG } from "@/lib/media-config";
import { getMediaStorageProvider } from "@/lib/media/storage-provider";

type MediaItemRecord = {
  storagePath?: unknown;
  thumbnailStoragePath?: unknown;
};

export interface ClaimedExpiredVideoRow {
  id: string;
  author_id: string;
  storage_provider: string | null;
  storage_path: string | null;
  media_url: string | null;
  media_items: unknown;
  expires_at: string;
  expired_at: string | null;
  deletion_attempts: number;
}

export interface ExpiredVideoCleanupSummary {
  runId: string | null;
  triggeredBy: string;
  claimed: number;
  deleted: number;
  retainedExternal: number;
  failed: number;
  skipped: number;
  errors: Array<{ postId: string; error: string }>;
}

/**
 * Strictly validates that a storage path is scoped to the post author's folder
 * and contains no path traversal segments.
 */
export function isStrictlyOwnedStoragePath(
  authorId: string,
  candidate: unknown
): candidate is string {
  if (typeof candidate !== "string") return false;
  const trimmed = candidate.trim();
  if (!trimmed || !authorId) return false;
  if (!trimmed.startsWith(`${authorId}/`)) return false;
  return !trimmed.split("/").some((segment) => segment === ".." || segment === ".");
}

/**
 * Extracts all unique storage paths (primary video + thumbnail) owned by authorId.
 */
export function extractOwnedPathsFromPost(
  authorId: string,
  storagePath: string | null | undefined,
  mediaItems: unknown
): string[] {
  const candidates: string[] = [];

  if (isStrictlyOwnedStoragePath(authorId, storagePath)) {
    candidates.push(storagePath.trim());
  }

  if (Array.isArray(mediaItems)) {
    for (const raw of mediaItems as MediaItemRecord[]) {
      if (!raw || typeof raw !== "object") continue;
      if (isStrictlyOwnedStoragePath(authorId, raw.storagePath)) {
        candidates.push(raw.storagePath.trim());
      }
      if (isStrictlyOwnedStoragePath(authorId, raw.thumbnailStoragePath)) {
        candidates.push(raw.thumbnailStoragePath.trim());
      }
    }
  }

  return Array.from(new Set(candidates));
}

/**
 * Cross-post safeguard: ensures a storage path is NEVER deleted if any other
 * post in `public.post_media` still references it.
 */
export async function filterUnsharedDeletablePaths(
  admin: ReturnType<typeof createAdminClient>,
  postId: string,
  authorId: string,
  rawPaths: string[]
): Promise<string[]> {
  const owned = Array.from(
    new Set(rawPaths.filter((p) => isStrictlyOwnedStoragePath(authorId, p)))
  );
  if (owned.length === 0) return [];

  const [mainRefs, thumbRefs] = await Promise.all([
    admin
      .from("post_media")
      .select("storage_path")
      .in("storage_path", owned)
      .neq("post_id", postId),
    admin
      .from("post_media")
      .select("thumbnail_storage_path")
      .in("thumbnail_storage_path", owned)
      .neq("post_id", postId),
  ]);

  const sharedPaths = new Set<string>();
  for (const row of mainRefs.data || []) {
    if (row.storage_path) sharedPaths.add(row.storage_path);
  }
  for (const row of thumbRefs.data || []) {
    if (row.thumbnail_storage_path) sharedPaths.add(row.thumbnail_storage_path);
  }

  return owned.filter((path) => !sharedPaths.has(path));
}

/**
 * Modular, idempotent expired-video cleanup engine.
 *
 * Safeguards:
 * - Atomically claims rows via `claim_expired_videos_for_cleanup` (FOR UPDATE SKIP LOCKED)
 *   so overlapping cron runs never process the same video twice.
 * - Verifies `expires_at <= now` again in application code before touching storage.
 * - Never deletes files belonging to another user or referenced by another post.
 * - Preserves the `posts` row and all engagement/analytics tables (likes, comments, reposts).
 * - Marks failures as `deletion_status = 'failed'` for safe retry on subsequent cron runs.
 */
export async function runExpiredVideoCleanup(options?: {
  batchSize?: number;
  maxAttempts?: number;
  triggeredBy?: string;
}): Promise<ExpiredVideoCleanupSummary> {
  const admin = createAdminClient();
  const batchSize = Math.min(
    100,
    Math.max(1, options?.batchSize ?? MEDIA_CONFIG.video.cleanupBatchSize)
  );
  const maxAttempts = Math.min(
    10,
    Math.max(1, options?.maxAttempts ?? MEDIA_CONFIG.video.maxCleanupRetryAttempts)
  );
  const triggeredBy = options?.triggeredBy || "cron";

  let runId: string | null = null;
  try {
    const { data: runRow } = await admin
      .from("video_expiry_cleanup_runs")
      .insert([{ triggered_by: triggeredBy }])
      .select("id")
      .single();
    runId = runRow?.id ?? null;
  } catch {
    // Non-fatal if audit log insert fails
  }

  const summary: ExpiredVideoCleanupSummary = {
    runId,
    triggeredBy,
    claimed: 0,
    deleted: 0,
    retainedExternal: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };

  try {
    const { data: claimedRows, error: claimError } = await admin.rpc(
      "claim_expired_videos_for_cleanup",
      {
        p_batch_size: batchSize,
        p_max_attempts: maxAttempts,
      }
    );

    if (claimError) {
      throw new Error(`Failed to claim expired videos: ${claimError.message}`);
    }

    const posts = (claimedRows || []) as ClaimedExpiredVideoRow[];
    summary.claimed = posts.length;

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    for (const post of posts) {
      try {
        // Safeguard 1: Never delete an active video
        const expiresMs = Date.parse(post.expires_at);
        if (!Number.isFinite(expiresMs) || expiresMs > nowMs) {
          await admin
            .from("posts")
            .update({
              deletion_status: "active",
              expired_at: null,
              last_deletion_error: null,
            })
            .eq("id", post.id)
            .eq("author_id", post.author_id);
          summary.skipped += 1;
          continue;
        }

        const providerName = (post.storage_provider || "supabase").toLowerCase();
        const candidatePaths = extractOwnedPathsFromPost(
          post.author_id,
          post.storage_path,
          post.media_items
        );

        // External video URLs with no managed storage paths
        if (providerName === "external" && candidatePaths.length === 0) {
          await admin
            .from("posts")
            .update({
              deleted_at: nowIso,
              expired_at: post.expired_at || nowIso,
              deletion_status: "retained_external",
              deleted_media_at: nowIso,
              last_deletion_error: null,
              media_url: null,
              media_items: [],
            })
            .eq("id", post.id)
            .eq("author_id", post.author_id);
          summary.retainedExternal += 1;
          continue;
        }

        // Safeguard 2 & 3: Strict author prefix + cross-post reference check
        const safePaths = await filterUnsharedDeletablePaths(
          admin,
          post.id,
          post.author_id,
          candidatePaths
        );

        const provider = getMediaStorageProvider(providerName);
        if (safePaths.length > 0) {
          const deleteResult = await provider.deleteMany(safePaths);
          if (deleteResult.failedPaths.length > 0) {
            const errMsg = `Storage provider (${provider.name}) failed to delete ${deleteResult.failedPaths.length} file(s).`;
            await admin
              .from("posts")
              .update({
                deletion_status: "failed",
                last_deletion_error: errMsg,
              })
              .eq("id", post.id)
              .eq("author_id", post.author_id);
            summary.failed += 1;
            summary.errors.push({ postId: post.id, error: errMsg });
            continue;
          }
        }

        // Mark deleted & clear playable media references while preserving
        // a deletion notice record until dismissed by the user or admin.
        const { data: updatedPostRow, error: updateError } = await admin
          .from("posts")
          .update({
            deleted_at: nowIso,
            expired_at: post.expired_at || nowIso,
            deletion_status: "deleted",
            deleted_media_at: nowIso,
            last_deletion_error: null,
            media_url: null,
            media_items: [],
          })
          .eq("id", post.id)
          .eq("author_id", post.author_id)
          .select("content")
          .maybeSingle();

        if (updateError) {
          throw new Error(updateError.message);
        }

        const captionSnippet = (updatedPostRow?.content || "Video post")
          .trim()
          .slice(0, 72);
        const formattedDeletedDate = new Date(nowIso).toLocaleString("en-NG", {
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        });

        await admin.from("notifications").insert([
          {
            user_id: post.author_id,
            title: "Expired Post Auto-Deleted",
            message: `Your post "${captionSnippet}" reached its duration limit and was automatically deleted on ${formattedDeletedDate}.`,
            type: "info",
          },
        ]);

        summary.deleted += 1;
      } catch (postErr: unknown) {
        const message =
          postErr instanceof Error ? postErr.message : "Unknown cleanup error";
        await admin
          .from("posts")
          .update({
            deletion_status: "failed",
            last_deletion_error: message.slice(0, 500),
          })
          .eq("id", post.id)
          .eq("author_id", post.author_id);
        summary.failed += 1;
        summary.errors.push({ postId: post.id, error: message });
      }
    }
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Expired video cleanup run failed";
    summary.errors.push({ postId: "run", error: message });
    if (runId) {
      await admin
        .from("video_expiry_cleanup_runs")
        .update({
          claimed_count: summary.claimed,
          deleted_count: summary.deleted,
          retained_external_count: summary.retainedExternal,
          failed_count: summary.failed,
          skipped_count: summary.skipped,
          error_summary: message.slice(0, 1000),
          completed_at: new Date().toISOString(),
        })
        .eq("id", runId);
    }
    throw err;
  }

  if (runId) {
    await admin
      .from("video_expiry_cleanup_runs")
      .update({
        claimed_count: summary.claimed,
        deleted_count: summary.deleted,
        retained_external_count: summary.retainedExternal,
        failed_count: summary.failed,
        skipped_count: summary.skipped,
        error_summary:
          summary.errors.length > 0
            ? summary.errors
                .map((e) => `${e.postId}: ${e.error}`)
                .join(" | ")
                .slice(0, 1000)
            : null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", runId);
  }

  return summary;
}
