import { createAdminClient } from "@/lib/supabase/admin";
import { MEDIA_CONFIG, type MediaProviderName } from "@/lib/media-config";

export interface MediaUploadInput {
  buffer: Buffer;
  contentType: string;
  storagePath: string;
  mediaKind: "image" | "video" | "thumbnail";
}

export interface MediaUploadResult {
  provider: MediaProviderName;
  url: string;
  storagePath: string;
  sizeBytes: number;
  contentType: string;
}

export interface MediaDeleteResult {
  deletedCount: number;
  failedPaths: string[];
}

/**
 * Provider-agnostic media storage contract.
 * Swap Supabase Storage for Cloudflare R2 / AWS S3 / Bunny / Mux by adding an
 * implementation here and updating `getMediaStorageProvider()` — no changes
 * needed in the composer, post APIs, or feed components.
 */
export interface MediaStorageProvider {
  readonly name: MediaProviderName;
  upload(input: MediaUploadInput): Promise<MediaUploadResult>;
  deleteMany(storagePaths: string[]): Promise<MediaDeleteResult>;
  getPublicUrl(storagePath: string): string;
}

class SupabaseMediaStorageProvider implements MediaStorageProvider {
  readonly name: MediaProviderName = "supabase";
  private readonly bucketName = MEDIA_CONFIG.storage.bucketName;
  private bucketReady = false;

  private async ensureBucket(): Promise<ReturnType<typeof createAdminClient>> {
    const admin = createAdminClient();
    if (this.bucketReady) return admin;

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

    const { data: bucket, error: getError } =
      await admin.storage.getBucket(this.bucketName);

    if (bucket && !getError) {
      const needsUpdate =
        !bucket.public ||
        (typeof bucket.file_size_limit === "number" &&
          bucket.file_size_limit < maxFileSize) ||
        !bucket.allowed_mime_types?.includes("video/mp4");

      if (needsUpdate) {
        await admin.storage.updateBucket(this.bucketName, {
          public: true,
          fileSizeLimit: maxFileSize,
          allowedMimeTypes,
        });
      }
      this.bucketReady = true;
      return admin;
    }

    const { error: createError } = await admin.storage.createBucket(
      this.bucketName,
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

    this.bucketReady = true;
    return admin;
  }

  /**
   * Protects the 1 GB Supabase Storage budget by checking tracked stored bytes
   * in `public.post_media` before admitting new video/image uploads.
   */
  private async assertWithinStorageBudget(
    admin: ReturnType<typeof createAdminClient>,
    incomingBytes: number
  ): Promise<void> {
    try {
      const { data, error } = await admin
        .from("post_media")
        .select("file_size_bytes")
        .not("file_size_bytes", "is", null)
        .limit(5000);

      if (error || !Array.isArray(data)) return;

      const usedBytes = data.reduce(
        (sum, row) => sum + Number(row.file_size_bytes || 0),
        0
      );

      if (usedBytes + incomingBytes > MEDIA_CONFIG.storage.softCapacityBytes) {
        throw new Error(
          "Storage capacity threshold reached. Please try a smaller file or try again shortly."
        );
      }
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes("Storage capacity threshold")
      ) {
        throw err;
      }
      // Do not block uploads if the optional file_size_bytes column isn't synced yet
    }
  }

  async upload(input: MediaUploadInput): Promise<MediaUploadResult> {
    const admin = await this.ensureBucket();
    await this.assertWithinStorageBudget(admin, input.buffer.byteLength);

    const { error: uploadError } = await admin.storage
      .from(this.bucketName)
      .upload(input.storagePath, input.buffer, {
        contentType: input.contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      throw new Error(`Storage upload failed: ${uploadError.message}`);
    }

    return {
      provider: this.name,
      url: this.getPublicUrl(input.storagePath),
      storagePath: input.storagePath,
      sizeBytes: input.buffer.byteLength,
      contentType: input.contentType,
    };
  }

  async deleteMany(storagePaths: string[]): Promise<MediaDeleteResult> {
    const uniquePaths = Array.from(
      new Set(storagePaths.map((p) => p.trim()).filter(Boolean))
    );
    if (uniquePaths.length === 0) {
      return { deletedCount: 0, failedPaths: [] };
    }

    const admin = createAdminClient();
    const { data, error } = await admin.storage
      .from(this.bucketName)
      .remove(uniquePaths);

    if (error) {
      return { deletedCount: 0, failedPaths: uniquePaths };
    }

    const deletedCount = Array.isArray(data) ? data.length : uniquePaths.length;
    return { deletedCount, failedPaths: [] };
  }

  getPublicUrl(storagePath: string): string {
    const admin = createAdminClient();
    return admin.storage.from(this.bucketName).getPublicUrl(storagePath).data
      .publicUrl;
  }
}

class ExternalMediaStorageProvider implements MediaStorageProvider {
  readonly name: MediaProviderName = "external";

  async upload(): Promise<MediaUploadResult> {
    throw new Error(
      "Direct upload is not supported for externally hosted media URLs."
    );
  }

  async deleteMany(): Promise<MediaDeleteResult> {
    // External URLs are not owned in Supabase Storage unless a dedicated
    // provider adapter (e.g. Cloudflare R2 / S3 / Bunny / Mux) is registered.
    return { deletedCount: 0, failedPaths: [] };
  }

  getPublicUrl(storagePath: string): string {
    return storagePath;
  }
}

const providerInstances = new Map<string, MediaStorageProvider>();

/**
 * Resolves a storage provider adapter by name.
 * To upgrade video storage in the future (e.g. Cloudflare R2, AWS S3, Bunny,
 * or Mux), register the new adapter here — expiry cleanup, post creation, and
 * user deletion will automatically use it without rewriting callers.
 */
export function getMediaStorageProvider(
  providerName?: string | null
): MediaStorageProvider {
  const normalized = (
    providerName ||
    process.env.MEDIA_STORAGE_PROVIDER ||
    MEDIA_CONFIG.storage.provider
  )
    .trim()
    .toLowerCase();

  const existing = providerInstances.get(normalized);
  if (existing) return existing;

  let provider: MediaStorageProvider;
  switch (normalized) {
    case "external":
      provider = new ExternalMediaStorageProvider();
      break;
    case "supabase":
    default:
      provider = new SupabaseMediaStorageProvider();
      break;
  }

  providerInstances.set(normalized, provider);
  return provider;
}
