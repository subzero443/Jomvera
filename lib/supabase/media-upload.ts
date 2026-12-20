"use client";

import {
  MEDIA_CONFIG,
  formatFileSize,
  type MediaProviderName,
} from "@/lib/media-config";

export function createMediaStoragePath(userId: string, file: File): string {
  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${userId}/${crypto.randomUUID()}/${safeFilename || "media"}`;
}

export interface UploadedMediaResponse {
  url: string;
  storagePath: string;
  provider: MediaProviderName;
  sizeBytes: number;
  contentType: string;
  durationSeconds?: number;
}

export interface UploadMediaOptions {
  mediaKind?: "image" | "video" | "thumbnail";
  durationSeconds?: number;
  width?: number;
  height?: number;
}

/**
 * Uploads compressed images, lightweight MP4 (H.264) videos, or video
 * thumbnails through `/api/media/upload`, backed by the swappable server
 * MediaStorageProvider with real XHR progress reporting.
 */
export async function uploadMediaFile(
  file: File,
  storagePath: string,
  onProgress: (bytesSent: number, bytesTotal: number) => void,
  options: UploadMediaOptions = {}
): Promise<UploadedMediaResponse> {
  const isVideo =
    options.mediaKind === "video" || file.type === "video/mp4";

  if (isVideo) {
    if (
      !MEDIA_CONFIG.video.acceptedMimeTypes.some((mime) => mime === file.type)
    ) {
      throw new Error(
        `Unsupported video format. Please upload ${MEDIA_CONFIG.video.acceptedCodecsLabel}.`
      );
    }
    if (file.size > MEDIA_CONFIG.video.maxSizeBytes) {
      throw new Error(
        `Video exceeds the ${MEDIA_CONFIG.video.maxSizeMB} MB limit (${formatFileSize(file.size)}).`
      );
    }
    if (
      typeof options.durationSeconds === "number" &&
      options.durationSeconds > MEDIA_CONFIG.video.maxDurationSeconds + 0.5
    ) {
      throw new Error(
        `Video exceeds the ${MEDIA_CONFIG.video.maxDurationSeconds}-second duration limit.`
      );
    }
  } else {
    if (
      !MEDIA_CONFIG.image.acceptedMimeTypes.some((mime) => mime === file.type)
    ) {
      throw new Error("Choose a supported JPEG, PNG, WEBP, or GIF image.");
    }
    if (file.size > MEDIA_CONFIG.image.maxSizeBytes) {
      throw new Error(
        `Image exceeds the ${MEDIA_CONFIG.image.maxSizeMB} MB limit (${formatFileSize(file.size)}).`
      );
    }
  }

  // Direct-to-Supabase signed upload for MP4 videos (bypasses Vercel's ~4.5 MB body limit so full 30 MB videos succeed)
  if (isVideo) {
    const signRes = await fetch("/api/media/upload/signed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name || "video.mp4",
        contentType: file.type,
        sizeBytes: file.size,
        storagePath,
        durationSeconds: options.durationSeconds,
      }),
    });

    const signData = (await signRes.json().catch(() => ({}))) as {
      signedUrl?: string;
      publicUrl?: string;
      storagePath?: string;
      provider?: MediaProviderName;
      sizeBytes?: number;
      contentType?: string;
      durationSeconds?: number;
      error?: string;
    };

    if (!signRes.ok || !signData.signedUrl || !signData.publicUrl) {
      throw new Error(
        signData.error ||
          `Unable to prepare video upload (status ${signRes.status}).`
      );
    }

    const signedUrl = signData.signedUrl;
    const publicUrl = signData.publicUrl;
    const resolvedPath = signData.storagePath || storagePath;

    return new Promise<UploadedMediaResponse>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", signedUrl, true);
      xhr.setRequestHeader("Content-Type", file.type || "video/mp4");

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(event.loaded, event.total);
        }
      };

      xhr.onerror = () => {
        reject(
          new Error("Network error while uploading video to Supabase Storage.")
        );
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(file.size, file.size);
          resolve({
            url: publicUrl,
            storagePath: resolvedPath,
            provider: signData.provider || "supabase",
            sizeBytes: signData.sizeBytes || file.size,
            contentType: signData.contentType || file.type || "video/mp4",
            durationSeconds:
              signData.durationSeconds ?? options.durationSeconds,
          });
        } else {
          reject(
            new Error(
              `Video upload to storage failed with status ${xhr.status}.`
            )
          );
        }
      };

      xhr.send(file);
    });
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("storagePath", storagePath);
  formData.append("mediaKind", options.mediaKind || (isVideo ? "video" : "image"));
  if (typeof options.durationSeconds === "number") {
    formData.append("durationSeconds", String(options.durationSeconds));
  }
  if (typeof options.width === "number" && options.width > 0) {
    formData.append("width", String(options.width));
  }
  if (typeof options.height === "number" && options.height > 0) {
    formData.append("height", String(options.height));
  }

  return new Promise<UploadedMediaResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media/upload", true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded, event.total);
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading media to storage."));
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || "{}") as {
          url?: string;
          storagePath?: string;
          provider?: MediaProviderName;
          sizeBytes?: number;
          contentType?: string;
          durationSeconds?: number;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
          onProgress(file.size, file.size);
          resolve({
            url: parsed.url,
            storagePath: parsed.storagePath || storagePath,
            provider: parsed.provider || "supabase",
            sizeBytes: parsed.sizeBytes || file.size,
            contentType: parsed.contentType || file.type,
            durationSeconds: parsed.durationSeconds,
          });
        } else {
          reject(
            new Error(
              parsed.error ||
                `Media upload failed with status ${xhr.status}.`
            )
          );
        }
      } catch {
        reject(new Error("Unexpected response from media upload service."));
      }
    };

    xhr.send(formData);
  });
}

/**
 * Deletes uploaded files owned by the current user (used to clean up orphaned
 * uploads if post creation fails or the user discards an uploaded draft).
 */
export async function cleanupUploadedMediaPaths(
  storagePaths: string[]
): Promise<void> {
  const unique = Array.from(new Set(storagePaths.filter(Boolean)));
  if (unique.length === 0) return;

  try {
    await fetch("/api/media/upload", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storagePaths: unique }),
      keepalive: true,
    });
  } catch {
    // Best-effort client cleanup
  }
}
