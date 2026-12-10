import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MEDIA_CONFIG } from "@/lib/media-config";
import { inspectMp4Buffer } from "@/lib/media/mp4-validator";
import { getMediaStorageProvider } from "@/lib/media/storage-provider";

function isSafeOwnedPath(userId: string, rawPath: string): boolean {
  const trimmed = rawPath.trim();
  if (!trimmed || !trimmed.startsWith(`${userId}/`)) return false;
  return !trimmed.split("/").some((segment) => segment === "..");
}

/**
 * POST /api/media/upload
 * Authenticated, provider-agnostic media upload endpoint.
 * Enforces server-side:
 *  - Auth (only registered signed-in users)
 *  - Image MIME + 5 MB cap
 *  - MP4 (H.264) MIME + binary container/codec check + 15 MB cap + 30s duration cap
 *  - 1 GB storage capacity guard via MediaStorageProvider
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to upload photos or videos." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const requestedPath = String(formData.get("storagePath") || "").trim();
    const rawMediaKind = String(formData.get("mediaKind") || "").trim();
    const rawDuration = Number(formData.get("durationSeconds") || "0");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a photo or MP4 video file to upload." },
        { status: 400 }
      );
    }

    const isVideo =
      rawMediaKind === "video" || file.type.startsWith("video/");

    if (isVideo) {
      if (!MEDIA_CONFIG.video.enabled) {
        return NextResponse.json(
          { error: "Video uploads are temporarily disabled." },
          { status: 403 }
        );
      }
      if (
        !MEDIA_CONFIG.video.acceptedMimeTypes.some((mime) => mime === file.type)
      ) {
        return NextResponse.json(
          {
            error: `Unsupported video format. Please upload ${MEDIA_CONFIG.video.acceptedCodecsLabel}.`,
          },
          { status: 400 }
        );
      }
      if (file.size > MEDIA_CONFIG.video.maxSizeBytes) {
        return NextResponse.json(
          {
            error: `Video exceeds the ${MEDIA_CONFIG.video.maxSizeMB} MB limit.`,
          },
          { status: 400 }
        );
      }
    } else {
      if (
        !MEDIA_CONFIG.image.acceptedMimeTypes.some((mime) => mime === file.type)
      ) {
        return NextResponse.json(
          { error: "Unsupported image type. Use JPEG, PNG, WEBP, or GIF." },
          { status: 400 }
        );
      }
      if (file.size > MEDIA_CONFIG.image.maxSizeBytes) {
        return NextResponse.json(
          {
            error: `Image exceeds the ${MEDIA_CONFIG.image.maxSizeMB} MB limit.`,
          },
          { status: 400 }
        );
      }
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let verifiedDurationSeconds: number | undefined;
    if (isVideo) {
      const inspection = inspectMp4Buffer(buffer);
      if (!inspection.isValidMp4 || !inspection.isH264) {
        return NextResponse.json(
          {
            error:
              inspection.error ||
              "Only valid MP4 (H.264) videos are supported initially.",
          },
          { status: 400 }
        );
      }

      const effectiveDuration =
        inspection.durationSeconds !== null && inspection.durationSeconds > 0
          ? inspection.durationSeconds
          : Number.isFinite(rawDuration) && rawDuration > 0
            ? rawDuration
            : null;

      if (effectiveDuration === null) {
        return NextResponse.json(
          {
            error:
              "Could not verify video duration. Please upload a standard MP4 (H.264) video up to 30 seconds.",
          },
          { status: 400 }
        );
      }

      if (effectiveDuration > MEDIA_CONFIG.video.maxDurationSeconds + 0.5) {
        return NextResponse.json(
          {
            error: `Video is ${effectiveDuration.toFixed(1)}s long. Maximum allowed duration is ${MEDIA_CONFIG.video.maxDurationSeconds} seconds.`,
          },
          { status: 400 }
        );
      }

      verifiedDurationSeconds = Math.min(
        MEDIA_CONFIG.video.maxDurationSeconds,
        Number(effectiveDuration.toFixed(1))
      );
    }

    const safeFilename = (file.name || (isVideo ? "video.mp4" : "image")).replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );
    const storagePath = isSafeOwnedPath(user.id, requestedPath)
      ? requestedPath
      : `${user.id}/${crypto.randomUUID()}/${safeFilename}`;

    const mediaKind: "image" | "video" | "thumbnail" = isVideo
      ? "video"
      : rawMediaKind === "thumbnail"
        ? "thumbnail"
        : "image";

    const provider = getMediaStorageProvider();
    const uploaded = await provider.upload({
      buffer,
      contentType: file.type,
      storagePath,
      mediaKind,
    });

    return NextResponse.json({
      success: true,
      provider: uploaded.provider,
      url: uploaded.url,
      storagePath: uploaded.storagePath,
      sizeBytes: uploaded.sizeBytes,
      contentType: uploaded.contentType,
      ...(verifiedDurationSeconds !== undefined
        ? { durationSeconds: verifiedDurationSeconds }
        : {}),
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to upload media.";
    const status = message.includes("Storage capacity threshold") ? 507 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * DELETE /api/media/upload
 * Cleans up uploaded files owned by the current user (e.g. if post creation
 * fails or a user discards an uploaded attachment).
 */
export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const rawPaths = Array.isArray(body?.storagePaths) ? body.storagePaths : [];
    const ownedPaths = rawPaths.filter(
      (p: unknown): p is string =>
        typeof p === "string" && isSafeOwnedPath(user.id, p)
    );

    if (ownedPaths.length === 0) {
      return NextResponse.json({ success: true, deletedCount: 0 });
    }

    const provider = getMediaStorageProvider();
    const result = await provider.deleteMany(ownedPaths);

    return NextResponse.json({
      success: true,
      deletedCount: result.deletedCount,
      failedPaths: result.failedPaths,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to clean up uploaded files.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
