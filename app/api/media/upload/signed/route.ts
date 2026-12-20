import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MEDIA_CONFIG } from "@/lib/media-config";

function isSafeOwnedPath(userId: string, rawPath: string): boolean {
  const trimmed = rawPath.trim();
  if (!trimmed || !trimmed.startsWith(`${userId}/`)) return false;
  return !trimmed.split("/").some((segment) => segment === "..");
}

/**
 * POST /api/media/upload/signed
 * Issues a short-lived, single-use Supabase Storage signed upload URL so
 * MP4 videos up to 30 MB upload directly from the browser to the `post-media`
 * bucket — bypassing Vercel's ~4.5 MB serverless request body limit.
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
        { error: "Sign in to upload videos." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      fileName?: string;
      contentType?: string;
      sizeBytes?: number;
      storagePath?: string;
      durationSeconds?: number;
    } | null;

    if (!body) {
      return NextResponse.json(
        { error: "Invalid upload request." },
        { status: 400 }
      );
    }

    if (!MEDIA_CONFIG.video.enabled) {
      return NextResponse.json(
        { error: "Video uploads are temporarily disabled." },
        { status: 403 }
      );
    }

    const contentType = String(body.contentType || "").trim().toLowerCase();
    const sizeBytes = Number(body.sizeBytes || 0);
    const durationSeconds = Number(body.durationSeconds || 0);

    if (
      !MEDIA_CONFIG.video.acceptedMimeTypes.some((mime) => mime === contentType)
    ) {
      return NextResponse.json(
        {
          error: `Unsupported video format. Please upload ${MEDIA_CONFIG.video.acceptedCodecsLabel}.`,
        },
        { status: 400 }
      );
    }

    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      return NextResponse.json(
        { error: "Invalid video file size." },
        { status: 400 }
      );
    }

    if (sizeBytes > MEDIA_CONFIG.video.maxSizeBytes) {
      return NextResponse.json(
        {
          error: `Video exceeds the ${MEDIA_CONFIG.video.maxSizeMB} MB limit.`,
        },
        { status: 400 }
      );
    }

    if (
      Number.isFinite(durationSeconds) &&
      durationSeconds > MEDIA_CONFIG.video.maxDurationSeconds + 0.5
    ) {
      return NextResponse.json(
        {
          error: `Video is ${durationSeconds.toFixed(1)}s long. Maximum allowed duration is ${MEDIA_CONFIG.video.maxDurationSeconds} seconds.`,
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const bucketName = MEDIA_CONFIG.storage.bucketName;
    const allowedMimeTypes = Array.from(
      new Set([
        ...MEDIA_CONFIG.image.acceptedMimeTypes,
        ...MEDIA_CONFIG.video.acceptedMimeTypes,
      ])
    );
    const maxFileSize = Math.max(
      MEDIA_CONFIG.image.maxSizeBytes,
      MEDIA_CONFIG.video.maxSizeBytes
    );

    const { data: bucket, error: getBucketError } =
      await admin.storage.getBucket(bucketName);

    if (bucket && !getBucketError) {
      const needsUpdate =
        !bucket.public ||
        (typeof bucket.file_size_limit === "number" &&
          bucket.file_size_limit < maxFileSize) ||
        !bucket.allowed_mime_types?.includes("video/mp4");

      if (needsUpdate) {
        await admin.storage.updateBucket(bucketName, {
          public: true,
          fileSizeLimit: maxFileSize,
          allowedMimeTypes,
        });
      }
    } else {
      const { error: createError } = await admin.storage.createBucket(
        bucketName,
        {
          public: true,
          fileSizeLimit: maxFileSize,
          allowedMimeTypes,
        }
      );
      if (
        createError &&
        !createError.message.toLowerCase().includes("already exists")
      ) {
        throw new Error(
          `Unable to provision storage bucket: ${createError.message}`
        );
      }
    }

    // Soft capacity guard against the 1 GB storage budget
    try {
      const { data: trackedMedia, error: trackedErr } = await admin
        .from("post_media")
        .select("file_size_bytes")
        .not("file_size_bytes", "is", null)
        .limit(5000);

      if (!trackedErr && Array.isArray(trackedMedia)) {
        const usedBytes = trackedMedia.reduce(
          (sum, row) => sum + Number(row.file_size_bytes || 0),
          0
        );
        if (usedBytes + sizeBytes > MEDIA_CONFIG.storage.softCapacityBytes) {
          return NextResponse.json(
            {
              error:
                "Storage capacity threshold reached. Please try a smaller file or try again shortly.",
            },
            { status: 507 }
          );
        }
      }
    } catch {
      // Do not block uploads if the optional column isn't synced
    }

    const safeFilename = String(body.fileName || "video.mp4").replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );
    const requestedPath = String(body.storagePath || "").trim();
    const storagePath = isSafeOwnedPath(user.id, requestedPath)
      ? requestedPath
      : `${user.id}/${crypto.randomUUID()}/${safeFilename}`;

    const { data: signed, error: signedError } = await admin.storage
      .from(bucketName)
      .createSignedUploadUrl(storagePath, { upsert: false });

    if (signedError || !signed?.signedUrl) {
      throw new Error(
        signedError?.message || "Unable to generate signed upload URL."
      );
    }

    const publicUrl = admin.storage.from(bucketName).getPublicUrl(storagePath)
      .data.publicUrl;

    return NextResponse.json({
      success: true,
      provider: "supabase",
      signedUrl: signed.signedUrl,
      token: signed.token,
      storagePath,
      publicUrl,
      sizeBytes,
      contentType,
      ...(durationSeconds > 0
        ? {
            durationSeconds: Math.min(
              MEDIA_CONFIG.video.maxDurationSeconds,
              Number(durationSeconds.toFixed(1))
            ),
          }
        : {}),
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to initialize video upload.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
