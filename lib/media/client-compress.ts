"use client";

import { MEDIA_CONFIG, formatFileSize } from "@/lib/media-config";

export interface PreparedImageResult {
  file: File;
  originalBytes: number;
  finalBytes: number;
  wasCompressed: boolean;
  width: number;
  height: number;
}

export interface PreparedVideoResult {
  file: File;
  originalBytes: number;
  finalBytes: number;
  wasCompressed: boolean;
  durationSeconds: number;
  width: number;
  height: number;
  thumbnailFile: File | null;
  thumbnailPreviewUrl: string | null;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unable to decode image file."));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compresses and downscales images client-side before uploading to Supabase
 * Storage so the 1 GB storage capacity lasts significantly longer.
 */
export async function compressImageFile(
  file: File,
  maxBytes: number = MEDIA_CONFIG.image.maxSizeBytes
): Promise<PreparedImageResult> {
  const originalBytes = file.size;

  // Preserve animated GIFs untouched if already under the limit
  if (file.type === "image/gif") {
    if (file.size > maxBytes) {
      throw new Error(
        `GIF exceeds the ${formatFileSize(maxBytes)} limit (${formatFileSize(file.size)}).`
      );
    }
    return {
      file,
      originalBytes,
      finalBytes: file.size,
      wasCompressed: false,
      width: 0,
      height: 0,
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const maxDim = MEDIA_CONFIG.image.compressionMaxDimension;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const targetW = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const targetH = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      if (file.size > maxBytes) {
        throw new Error(
          `Image exceeds ${formatFileSize(maxBytes)} (${formatFileSize(file.size)}).`
        );
      }
      return {
        file,
        originalBytes,
        finalBytes: file.size,
        wasCompressed: false,
        width: img.naturalWidth,
        height: img.naturalHeight,
      };
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const preferredMime =
      file.type === "image/png" || file.type === "image/webp"
        ? "image/webp"
        : "image/jpeg";

    // Try progressively stronger compression if file is still near the cap
    const qualities = [MEDIA_CONFIG.image.compressionQuality, 0.68, 0.55];
    let bestBlob: Blob | null = null;
    let usedMime = preferredMime;

    for (const q of qualities) {
      let blob = await canvasToBlob(canvas, preferredMime, q);
      if (!blob || blob.type !== preferredMime) {
        usedMime = "image/jpeg";
        blob = await canvasToBlob(canvas, "image/jpeg", q);
      }
      if (blob) {
        bestBlob = blob;
        if (blob.size <= maxBytes && blob.size < originalBytes) {
          break;
        }
      }
    }

    if (bestBlob && (bestBlob.size < originalBytes || originalBytes > maxBytes)) {
      if (bestBlob.size > maxBytes) {
        throw new Error(
          `Image is still ${formatFileSize(bestBlob.size)} after compression (max ${formatFileSize(maxBytes)}). Try a smaller photo.`
        );
      }
      const ext = usedMime === "image/webp" ? "webp" : "jpg";
      const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
      const compressedFile = new File([bestBlob], `${baseName}.${ext}`, {
        type: usedMime,
        lastModified: Date.now(),
      });
      return {
        file: compressedFile,
        originalBytes,
        finalBytes: compressedFile.size,
        wasCompressed: true,
        width: targetW,
        height: targetH,
      };
    }

    if (file.size > maxBytes) {
      throw new Error(
        `Image exceeds ${formatFileSize(maxBytes)} (${formatFileSize(file.size)}).`
      );
    }

    return {
      file,
      originalBytes,
      finalBytes: file.size,
      wasCompressed: false,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadVideoMetadata(
  src: string
): Promise<{ video: HTMLVideoElement; duration: number; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = "anonymous";

    const cleanup = () => {
      video.onloadedmetadata = null;
      video.onerror = null;
    };

    video.onloadedmetadata = () => {
      cleanup();
      resolve({
        video,
        duration: Number.isFinite(video.duration) ? video.duration : 0,
        width: video.videoWidth || 0,
        height: video.videoHeight || 0,
      });
    };

    video.onerror = () => {
      cleanup();
      reject(
        new Error(
          "Could not decode this video. Please upload a valid MP4 (H.264) file."
        )
      );
    };

    video.src = src;
  });
}

async function captureVideoThumbnail(
  video: HTMLVideoElement,
  durationSeconds: number,
  baseName: string
): Promise<{ file: File; previewUrl: string } | null> {
  if (!video.videoWidth || !video.videoHeight) return null;

  const seekTarget = Math.min(
    Math.max(0.1, durationSeconds * 0.15),
    Math.max(0.1, durationSeconds - 0.1),
    1.2
  );

  await new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      video.onseeked = null;
      resolve();
    };
    video.onseeked = done;
    try {
      video.currentTime = Number.isFinite(seekTarget) ? seekTarget : 0;
    } catch {
      done();
    }
    window.setTimeout(done, 1500);
  });

  const maxW = MEDIA_CONFIG.video.thumbnailMaxWidth;
  const scale = Math.min(1, maxW / video.videoWidth);
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, w, h);
  let blob = await canvasToBlob(
    canvas,
    "image/webp",
    MEDIA_CONFIG.video.thumbnailQuality
  );
  let mime = "image/webp";
  let ext = "webp";
  if (!blob || blob.type !== "image/webp") {
    blob = await canvasToBlob(
      canvas,
      "image/jpeg",
      MEDIA_CONFIG.video.thumbnailQuality
    );
    mime = "image/jpeg";
    ext = "jpg";
  }
  if (!blob) return null;

  const cleanBase = baseName.replace(/\.[^.]+$/, "") || "video";
  const thumbFile = new File([blob], `${cleanBase}-thumb.${ext}`, {
    type: mime,
    lastModified: Date.now(),
  });
  return {
    file: thumbFile,
    previewUrl: URL.createObjectURL(thumbFile),
  };
}

/**
 * Practical browser-side MP4 (H.264) compression:
 * Only runs when the browser natively supports MediaRecorder with H.264 MP4
 * output (`video/mp4;codecs=avc1`) AND the source video is large enough to
 * benefit. Never degrades an MP4 into WebM.
 */
async function tryCompressMp4InBrowser(
  file: File,
  sourceUrl: string,
  durationSeconds: number,
  width: number,
  height: number
): Promise<File | null> {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return null;
  }

  const candidateMimeTypes = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4",
  ];
  const supportedMime = candidateMimeTypes.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });
  if (!supportedMime) return null;

  // Only attempt re-encoding when the video is > 8 MB or exceeds 15 MB / 720p
  const shouldCompress =
    file.size > MEDIA_CONFIG.video.maxSizeBytes ||
    (file.size > 8 * 1024 * 1024 && height > MEDIA_CONFIG.video.compressionTargetMaxHeight);
  if (!shouldCompress || durationSeconds <= 0 || durationSeconds > MEDIA_CONFIG.video.maxDurationSeconds) {
    return null;
  }

  return new Promise<File | null>((resolve) => {
    const video = document.createElement("video");
    video.src = sourceUrl;
    video.muted = true;
    video.playsInline = true;

    const maxH = MEDIA_CONFIG.video.compressionTargetMaxHeight;
    const scale = Math.min(1, maxH / Math.max(1, height));
    const targetW = Math.max(2, Math.round((width * scale) / 2) * 2);
    const targetH = Math.max(2, Math.round((height * scale) / 2) * 2);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function") {
      resolve(null);
      return;
    }

    const stream = canvas.captureStream(24);
    const chunks: Blob[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: supportedMime,
        videoBitsPerSecond: MEDIA_CONFIG.video.compressionTargetBitrateBps,
      });
    } catch {
      resolve(null);
      return;
    }

    let rafId = 0;
    const finish = (result: File | null) => {
      cancelAnimationFrame(rafId);
      stream.getTracks().forEach((t) => t.stop());
      video.pause();
      resolve(result);
    };

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => finish(null);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/mp4" });
      if (blob.size > 0 && blob.size < file.size) {
        const compressed = new File(
          [blob],
          file.name.replace(/\.[^.]+$/, "") + "-optimized.mp4",
          { type: "video/mp4", lastModified: Date.now() }
        );
        finish(compressed);
      } else {
        finish(null);
      }
    };

    const drawFrame = () => {
      if (video.paused || video.ended) return;
      ctx.drawImage(video, 0, 0, targetW, targetH);
      rafId = requestAnimationFrame(drawFrame);
    };

    video.onended = () => {
      if (recorder.state !== "inactive") recorder.stop();
    };
    video.onerror = () => finish(null);

    video
      .play()
      .then(() => {
        recorder.start(250);
        drawFrame();
        window.setTimeout(() => {
          if (recorder.state !== "inactive") recorder.stop();
        }, Math.ceil((durationSeconds + 2) * 1000));
      })
      .catch(() => finish(null));
  });
}

/**
 * Validates MP4 (H.264), duration <= 30s, file size <= 30MB,
 * generates a lightweight video thumbnail, and compresses when practical.
 */
export async function inspectAndPrepareVideoFile(
  file: File,
  onStage?: (stageLabel: string) => void
): Promise<PreparedVideoResult> {
  const originalBytes = file.size;

  const isMp4Mime = file.type === "video/mp4";
  const isMp4Ext = file.name.toLowerCase().endsWith(".mp4");
  if (!isMp4Mime && !(file.type === "" && isMp4Ext)) {
    throw new Error(
      "Only MP4 (H.264) videos are supported initially. Please select an .mp4 file."
    );
  }

  // Reject massively oversized files immediately (> 90 MB cannot practically fit 30 MB)
  if (file.size > MEDIA_CONFIG.video.maxSizeBytes * 3) {
    throw new Error(
      `Video is ${formatFileSize(file.size)}. Maximum allowed video size is ${MEDIA_CONFIG.video.maxSizeMB} MB.`
    );
  }

  onStage?.("Checking video duration & format...");
  const sourceUrl = URL.createObjectURL(file);

  try {
    const { video, duration, width, height } = await loadVideoMetadata(sourceUrl);
    if (!duration || duration <= 0) {
      throw new Error(
        "Unable to read video duration. Please upload a standard MP4 (H.264) video."
      );
    }

    const roundedDuration = Number(duration.toFixed(1));
    if (duration > MEDIA_CONFIG.video.maxDurationSeconds + 0.4) {
      throw new Error(
        `Video is ${roundedDuration}s long. Maximum allowed duration is ${MEDIA_CONFIG.video.maxDurationSeconds} seconds.`
      );
    }

    onStage?.("Generating video thumbnail...");
    const thumb = await captureVideoThumbnail(video, duration, file.name);

    let finalFile = file;
    let wasCompressed = false;

    if (file.size > MEDIA_CONFIG.video.maxSizeBytes || file.size > 8 * 1024 * 1024) {
      onStage?.("Compressing video for lightweight upload...");
      const compressed = await tryCompressMp4InBrowser(
        file,
        sourceUrl,
        duration,
        width,
        height
      );
      if (compressed && compressed.size < file.size) {
        finalFile = compressed;
        wasCompressed = true;
      }
    }

    if (finalFile.size > MEDIA_CONFIG.video.maxSizeBytes) {
      if (thumb?.previewUrl) URL.revokeObjectURL(thumb.previewUrl);
      throw new Error(
        `Video is ${formatFileSize(finalFile.size)}. Maximum allowed video size is ${MEDIA_CONFIG.video.maxSizeMB} MB. Trim or compress it below ${MEDIA_CONFIG.video.maxSizeMB} MB and try again.`
      );
    }

    return {
      file: finalFile,
      originalBytes,
      finalBytes: finalFile.size,
      wasCompressed,
      durationSeconds: Math.min(MEDIA_CONFIG.video.maxDurationSeconds, roundedDuration),
      width,
      height,
      thumbnailFile: thumb?.file || null,
      thumbnailPreviewUrl: thumb?.previewUrl || null,
    };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}
