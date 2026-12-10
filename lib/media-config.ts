/**
 * Centralized, configurable media and content restrictions for Jomvera.
 * Default storage provider: Supabase Storage ("post-media" bucket), abstracted
 * behind `lib/media/storage-provider.ts` so video storage can be switched to
 * Cloudflare R2 / S3 / Bunny / Mux without rewriting the posting system.
 */

export type CreatablePostContentType =
  | "text"
  | "image"
  | "carousel"
  | "short_video";
export type PostContentType = CreatablePostContentType | "long_video";
export type MediaProviderName = "supabase" | "external";
export type VideoExpiryOption = "24h" | "3d" | "5d" | "7d";
export type VideoDeletionStatus =
  | "active"
  | "pending_deletion"
  | "deleting"
  | "deleted"
  | "failed"
  | "retained_external";

export interface VideoExpiryOptionConfig {
  id: VideoExpiryOption;
  label: string;
  shortLabel: string;
  hours: number;
  description: string;
}

export const VIDEO_EXPIRY_OPTIONS: readonly VideoExpiryOptionConfig[] = [
  {
    id: "24h",
    label: "24 hours",
    shortLabel: "24h",
    hours: 24,
    description: "Quick campus moment",
  },
  {
    id: "3d",
    label: "3 days",
    shortLabel: "3 days",
    hours: 72,
    description: "Weekend & event clips",
  },
  {
    id: "5d",
    label: "5 days",
    shortLabel: "5 days",
    hours: 120,
    description: "Work-week visibility",
  },
  {
    id: "7d",
    label: "7 days",
    shortLabel: "7 days",
    hours: 168,
    description: "Full week availability",
  },
] as const;

export const MEDIA_CONFIG = {
  storage: {
    provider: "supabase" as MediaProviderName,
    bucketName: "post-media",
    sponsoredAdsBucketName: "sponsored-ads-media",
    /** Temporary capacity guard for the 1 GB Supabase Storage tier (900 MB soft cap). */
    softCapacityBytes: 900 * 1024 * 1024,
    cloudflareStreamEnabled: false,
    muxEnabled: false,
  },
  video: {
    enabled: true,
    /** Temporary cap to protect our 1 GB Supabase Storage capacity. */
    maxSizeMB: 15,
    maxSizeBytes: 15 * 1024 * 1024,
    maxDurationSeconds: 30,
    acceptedMimeTypes: ["video/mp4"] as readonly string[],
    acceptedCodecsLabel: "MP4 (H.264)",
    acceptAttr: "video/mp4,.mp4",
    compressionTargetMaxHeight: 720,
    compressionTargetBitrateBps: 1_800_000,
    thumbnailMaxWidth: 960,
    thumbnailQuality: 0.78,
    defaultExpiryOption: "7d" as VideoExpiryOption,
    maxCleanupRetryAttempts: 5,
    cleanupBatchSize: 25,
  },
  caption: {
    maxLength: 1000,
    maxHashtags: 10,
    maxMentions: 10,
  },
  image: {
    maxSizeMB: 5,
    maxSizeBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    acceptAttr: "image/jpeg,image/png,image/webp,image/gif",
    compressionMaxDimension: 1600,
    compressionQuality: 0.8,
  },
  carousel: {
    minItems: 2,
    maxItems: 10,
    maxSizePerItemMB: 5,
    maxSizePerItemBytes: 5 * 1024 * 1024,
    acceptedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    acceptAttr: "image/jpeg,image/png,image/webp",
  },
  sponsoredAds: {
    imageMaxSizeMB: 5,
    imageMaxSizeBytes: 5 * 1024 * 1024,
    videoMaxSizeMB: 25,
    videoMaxSizeBytes: 25 * 1024 * 1024,
    acceptedImageMimeTypes: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif",
    ],
    acceptedVideoMimeTypes: ["video/mp4", "video/webm", "video/quicktime"],
    acceptAttr:
      "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime",
  },
  feed: {
    pageSize: 5,
  },
} as const;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
