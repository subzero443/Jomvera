import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MEDIA_CONFIG, formatFileSize } from "@/lib/media-config";

const BUCKET = MEDIA_CONFIG.storage.sponsoredAdsBucketName;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to upload Sponsored Ad media." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Select an image or video file to upload." },
        { status: 400 }
      );
    }

    const isImage = (
      MEDIA_CONFIG.sponsoredAds.acceptedImageMimeTypes as readonly string[]
    ).includes(file.type);
    const isVideo = (
      MEDIA_CONFIG.sponsoredAds.acceptedVideoMimeTypes as readonly string[]
    ).includes(file.type);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        {
          error:
            "Unsupported file type. Upload a JPG, PNG, WebP, GIF image or MP4, WebM, MOV video.",
        },
        { status: 400 }
      );
    }

    if (isImage && file.size > MEDIA_CONFIG.sponsoredAds.imageMaxSizeBytes) {
      return NextResponse.json(
        {
          error: `Images must be ${MEDIA_CONFIG.sponsoredAds.imageMaxSizeMB} MB or smaller (selected: ${formatFileSize(file.size)}).`,
        },
        { status: 400 }
      );
    }

    if (isVideo && file.size > MEDIA_CONFIG.sponsoredAds.videoMaxSizeBytes) {
      return NextResponse.json(
        {
          error: `Videos must be ${MEDIA_CONFIG.sponsoredAds.videoMaxSizeMB} MB or smaller (selected: ${formatFileSize(file.size)}).`,
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Ensure the sponsored-ads-media bucket exists so uploads never fail with 404 Bucket not found
    const { data: buckets } = await admin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === BUCKET)) {
      await admin.storage.createBucket(BUCKET, {
        public: true,
        fileSizeLimit: MEDIA_CONFIG.sponsoredAds.videoMaxSizeBytes,
      });
    }

    const rawExt =
      file.name.split(".").pop()?.toLowerCase() || (isVideo ? "mp4" : "jpg");
    const safeExt =
      rawExt.replace(/[^a-z0-9]/g, "").slice(0, 6) || (isVideo ? "mp4" : "jpg");
    const storagePath = `${user.id}/ad-${Date.now()}-${crypto
      .randomBytes(4)
      .toString("hex")}.${safeExt}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message || "Unable to upload ad media." },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = admin.storage
      .from(BUCKET)
      .getPublicUrl(storagePath);

    return NextResponse.json({
      ok: true,
      mediaType: isVideo ? "video" : "image",
      mediaUrl: publicUrlData.publicUrl,
      storagePath,
      fileName: file.name,
      fileSizeBytes: file.size,
      message: isVideo
        ? "Promotional video uploaded and attached to your ad preview."
        : "Promotional image uploaded and attached to your ad preview.",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to upload Sponsored Ad media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
