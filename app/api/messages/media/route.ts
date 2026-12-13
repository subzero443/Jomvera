import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatFileSize } from "@/lib/media-config";

const CHAT_BUCKET = "chat-media";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
const ACCEPTED_IMAGES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const ACCEPTED_VIDEOS = new Set(["video/mp4", "video/quicktime", "video/webm"]);

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to share photos or videos in chat." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const toUsername = String(formData.get("toUsername") || "")
      .trim()
      .toLowerCase();

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Choose an image or video file to send." },
        { status: 400 }
      );
    }
    if (!/^[a-z0-9_]{3,24}$/.test(toUsername)) {
      return NextResponse.json(
        { error: "Valid recipient username is required." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: peer } = await admin
      .from("profiles")
      .select("id")
      .eq("handle", toUsername)
      .is("deleted_at", null)
      .maybeSingle();

    if (!peer || peer.id === user.id) {
      return NextResponse.json(
        { error: "Recipient profile not found." },
        { status: 404 }
      );
    }

    // Require mutual follow before allowing chat media uploads
    const [myFollow, peerFollow] = await Promise.all([
      admin
        .from("follows")
        .select("status")
        .eq("follower_id", user.id)
        .eq("following_id", peer.id)
        .eq("status", "accepted")
        .maybeSingle(),
      admin
        .from("follows")
        .select("status")
        .eq("follower_id", peer.id)
        .eq("following_id", user.id)
        .eq("status", "accepted")
        .maybeSingle(),
    ]);

    if (!myFollow.data || !peerFollow.data) {
      return NextResponse.json(
        {
          error:
            "Follow each other first to send photos and videos in this chat.",
        },
        { status: 403 }
      );
    }

    const isImage = ACCEPTED_IMAGES.has(file.type);
    const isVideo = ACCEPTED_VIDEOS.has(file.type);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: "Upload a JPG, PNG, WebP, GIF photo or MP4, MOV, WebM video." },
        { status: 400 }
      );
    }

    if (isImage && file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        {
          error: `Chat photos must be 5 MB or smaller (selected: ${formatFileSize(file.size)}).`,
        },
        { status: 400 }
      );
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        {
          error: `Chat videos must be 15 MB or smaller (selected: ${formatFileSize(file.size)}).`,
        },
        { status: 400 }
      );
    }

    const { data: buckets } = await admin.storage.listBuckets();
    if (!buckets?.some((b) => b.name === CHAT_BUCKET)) {
      await admin.storage.createBucket(CHAT_BUCKET, {
        public: true,
        fileSizeLimit: MAX_VIDEO_BYTES,
      });
    }

    const rawExt =
      file.name.split(".").pop()?.toLowerCase() || (isVideo ? "mp4" : "jpg");
    const safeExt =
      rawExt.replace(/[^a-z0-9]/g, "").slice(0, 6) || (isVideo ? "mp4" : "jpg");
    const storagePath = `${user.id}/chat-${Date.now()}-${crypto
      .randomBytes(4)
      .toString("hex")}.${safeExt}`;

    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: uploadError } = await admin.storage
      .from(CHAT_BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: uploadError.message || "Unable to upload chat media." },
        { status: 500 }
      );
    }

    const { data: pub } = admin.storage
      .from(CHAT_BUCKET)
      .getPublicUrl(storagePath);

    return NextResponse.json({
      ok: true,
      mediaUrl: pub.publicUrl,
      mediaType: isVideo ? "video" : "image",
      storagePath,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to upload chat media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
