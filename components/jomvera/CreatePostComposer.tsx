"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import PostCard from "@/components/jomvera/PostCard";
import {
  MEDIA_CONFIG,
  PostContentType,
  VIDEO_EXPIRY_OPTIONS,
  VideoExpiryOption,
  formatFileSize,
} from "@/lib/media-config";
import {
  MediaItem,
  SocialPost,
  extractHashtags,
  extractMentions,
} from "@/lib/jomvera-social";
import { socialStore } from "@/lib/jomvera-store";
import {
  compressImageFile,
  inspectAndPrepareVideoFile,
} from "@/lib/media/client-compress";
import {
  computeVideoExpiresAt,
  formatExpiryPreview,
  getVideoExpiryOptionConfig,
  isValidVideoExpiryOption,
} from "@/lib/media/video-expiry-helpers";
import {
  cleanupUploadedMediaPaths,
  createMediaStoragePath,
  uploadMediaFile,
} from "@/lib/supabase/media-upload";
import {
  FileText,
  Image as ImageIcon,
  Images,
  Video,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Save,
  Send,
  ArrowRight,
  Loader2,
  Sparkles,
  Clock,
} from "lucide-react";

const subscribeHydration = () => () => {};
const getClientHydrated = () => true;
const getServerHydrated = () => false;

type CreateMode = "text" | "photo" | "carousel" | "video";

interface ComposerAccount {
  id: string;
  handle: string;
  fullName: string | null;
  campus: string | null;
}

function formatDurationLabel(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "";
  const total = Math.max(1, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function CreatePostComposer({
  account,
}: {
  account: ComposerAccount;
}) {
  const [storedSettings] = useState(() => socialStore.getSettings());
  const settings = {
    ...storedSettings,
    currentUsername: account.handle,
    displayName: account.fullName || storedSettings.displayName,
    campus: account.campus || storedSettings.campus,
  };
  const [mode, setMode] = useState<CreateMode>(() => {
    const savedMode = socialStore.getDraft<{ mode?: string } | null>(null)?.mode;
    return savedMode === "photo" ||
      savedMode === "carousel" ||
      savedMode === "video"
      ? savedMode
      : "text";
  });
  const [caption, setCaption] = useState(
    () =>
      socialStore.getDraft<{
        caption?: string;
      } | null>(null)?.caption || ""
  );
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(() => {
    const savedMedia =
      socialStore.getDraft<{
        mediaItems?: MediaItem[];
      } | null>(null)?.mediaItems || [];
    return savedMedia.filter((item) => !item.url.startsWith("blob:"));
  });
  const [videoExpiry, setVideoExpiry] = useState<VideoExpiryOption>(() => {
    const savedExpiry = socialStore.getDraft<{ videoExpiry?: string } | null>(
      null
    )?.videoExpiry;
    return isValidVideoExpiryOption(savedExpiry)
      ? savedExpiry
      : MEDIA_CONFIG.video.defaultExpiryOption;
  });
  const isClientHydrated = useSyncExternalStore(
    subscribeHydration,
    getClientHydrated,
    getServerHydrated
  );
  const [composerBaseTime] = useState<number>(() => Date.now());

  const selectedFiles = useRef(new Map<string, File>());
  const selectedThumbnails = useRef(new Map<string, File>());
  const previewUrls = useRef(new Set<string>());
  const mediaIdSequence = useRef(0);
  const publishPostId = useRef<string | null>(null);

  const [compressionNotes, setCompressionNotes] = useState<
    Record<string, string>
  >({});
  const [processingMedia, setProcessingMedia] = useState(false);
  const [processingStage, setProcessingStage] = useState("");
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Publishing & Retry state
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadStage, setUploadStage] = useState<string>("");
  const [publishing, setPublishing] = useState(false);
  const [publishFailed, setPublishFailed] = useState(false);
  const [publishedPostId, setPublishedPostId] = useState<string | null>(null);
  const [publishedContentType, setPublishedContentType] =
    useState<PostContentType>("text");
  const [publishedExpiryLabel, setPublishedExpiryLabel] = useState<
    string | null
  >(null);

  // Auto-save draft when editing
  useEffect(() => {
    if (!caption && mediaItems.length === 0) return;
    socialStore.saveDraft({
      mode,
      caption,
      videoExpiry,
      mediaItems: mediaItems.filter((item) => !item.url.startsWith("blob:")),
    });
  }, [mode, caption, videoExpiry, mediaItems]);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.current.clear();
    },
    []
  );

  const registerPreviewUrl = (url: string) => {
    previewUrls.current.add(url);
    return url;
  };

  const createPreviewUrl = (file: File) => {
    return registerPreviewUrl(URL.createObjectURL(file));
  };

  const revokePreviewUrl = (url?: string) => {
    if (!url || !previewUrls.current.delete(url)) return;
    URL.revokeObjectURL(url);
  };

  const createMediaId = () => {
    mediaIdSequence.current += 1;
    return `m-${mediaIdSequence.current}`;
  };

  const clearCurrentMedia = () => {
    mediaItems.forEach((media) => {
      revokePreviewUrl(media.url);
      revokePreviewUrl(media.thumbnailUrl);
    });
    selectedFiles.current.clear();
    selectedThumbnails.current.clear();
    setCompressionNotes({});
    setMediaItems([]);
  };

  const hashtags = extractHashtags(caption);
  const mentions = extractMentions(caption);

  const resolvedContentType: PostContentType =
    mode === "text"
      ? "text"
      : mode === "photo"
        ? "image"
        : mode === "carousel"
          ? "carousel"
          : "short_video";

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setProcessingMedia(true);

    try {
      if (mode === "photo") {
        const file = files[0];
        if (
          !MEDIA_CONFIG.image.acceptedMimeTypes.some(
            (mimeType) => mimeType === file.type
          )
        ) {
          setErrorMsg("Choose a supported JPEG, PNG, WEBP, or GIF image.");
          return;
        }
        setProcessingStage("Optimizing image for fast upload...");
        const prepared = await compressImageFile(
          file,
          MEDIA_CONFIG.image.maxSizeBytes
        );
        clearCurrentMedia();
        const id = createMediaId();
        const item: MediaItem = {
          id,
          url: createPreviewUrl(prepared.file),
          type: "image",
          alt: prepared.file.name,
          mimeType: prepared.file.type,
          fileSizeBytes: prepared.finalBytes,
          width: prepared.width || undefined,
          height: prepared.height || undefined,
        };
        selectedFiles.current.set(id, prepared.file);
        setCompressionNotes({
          [id]: prepared.wasCompressed
            ? `Compressed ${formatFileSize(prepared.originalBytes)} → ${formatFileSize(prepared.finalBytes)}`
            : formatFileSize(prepared.finalBytes),
        });
        setMediaItems([item]);
      } else if (mode === "carousel") {
        const remaining = MEDIA_CONFIG.carousel.maxItems - mediaItems.length;
        const selected = files.slice(0, remaining);
        if (selected.length === 0) {
          setErrorMsg(
            `Carousel max is ${MEDIA_CONFIG.carousel.maxItems} photos.`
          );
          return;
        }

        const addedItems: MediaItem[] = [];
        const newNotes: Record<string, string> = {};

        for (let idx = 0; idx < selected.length; idx += 1) {
          const rawFile = selected[idx];
          if (
            !MEDIA_CONFIG.carousel.acceptedMimeTypes.some(
              (mimeType) => mimeType === rawFile.type
            )
          ) {
            setErrorMsg("Choose supported JPEG, PNG, or WEBP images.");
            return;
          }
          setProcessingStage(
            `Optimizing photo ${idx + 1} of ${selected.length}...`
          );
          const prepared = await compressImageFile(
            rawFile,
            MEDIA_CONFIG.carousel.maxSizePerItemBytes
          );
          const id = `${createMediaId()}-${idx}`;
          addedItems.push({
            id,
            url: createPreviewUrl(prepared.file),
            type: "image",
            alt: prepared.file.name,
            mimeType: prepared.file.type,
            fileSizeBytes: prepared.finalBytes,
            width: prepared.width || undefined,
            height: prepared.height || undefined,
          });
          selectedFiles.current.set(id, prepared.file);
          newNotes[id] = prepared.wasCompressed
            ? `Compressed ${formatFileSize(prepared.originalBytes)} → ${formatFileSize(prepared.finalBytes)}`
            : formatFileSize(prepared.finalBytes);
        }

        setCompressionNotes((prev) => ({ ...prev, ...newNotes }));
        setMediaItems((prev) => [...prev, ...addedItems]);
      } else if (mode === "video") {
        const file = files[0];
        const prepared = await inspectAndPrepareVideoFile(file, (stage) =>
          setProcessingStage(stage)
        );
        clearCurrentMedia();
        const id = createMediaId();
        const thumbnailPreviewUrl = prepared.thumbnailPreviewUrl
          ? registerPreviewUrl(prepared.thumbnailPreviewUrl)
          : undefined;
        const item: MediaItem = {
          id,
          url: createPreviewUrl(prepared.file),
          type: "video",
          alt: prepared.file.name,
          durationSeconds: prepared.durationSeconds,
          thumbnailUrl: thumbnailPreviewUrl,
          mimeType: "video/mp4",
          fileSizeBytes: prepared.finalBytes,
          width: prepared.width || undefined,
          height: prepared.height || undefined,
        };
        selectedFiles.current.set(id, prepared.file);
        if (prepared.thumbnailFile) {
          selectedThumbnails.current.set(id, prepared.thumbnailFile);
        }
        setCompressionNotes({
          [id]: prepared.wasCompressed
            ? `Compressed ${formatFileSize(prepared.originalBytes)} → ${formatFileSize(prepared.finalBytes)} · ${formatDurationLabel(prepared.durationSeconds)}`
            : `${formatFileSize(prepared.finalBytes)} · ${formatDurationLabel(prepared.durationSeconds)}`,
        });
        setMediaItems([item]);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to prepare this media file. Please try another file."
      );
    } finally {
      setProcessingMedia(false);
      setProcessingStage("");
    }
  };

  const handleAddMediaUrl = () => {
    setErrorMsg("");
    const trimmed = mediaUrlInput.trim();
    if (!trimmed) return;

    if (!/^https?:\/\//i.test(trimmed)) {
      setErrorMsg("Enter a valid http:// or https:// media URL.");
      return;
    }

    if (
      mode === "carousel" &&
      mediaItems.length >= MEDIA_CONFIG.carousel.maxItems
    ) {
      setErrorMsg(`Carousel max is ${MEDIA_CONFIG.carousel.maxItems} photos.`);
      return;
    }

    if (mode === "video") {
      clearCurrentMedia();
      const item: MediaItem = {
        id: createMediaId(),
        url: trimmed,
        type: "video",
        provider: "external",
        mimeType: "video/mp4",
        alt: "External MP4 video",
      };
      setMediaItems([item]);
      setMediaUrlInput("");
      return;
    }

    const item: MediaItem = {
      id: createMediaId(),
      url: trimmed,
      type: "image",
      provider: "external",
    };
    if (mode === "photo") {
      clearCurrentMedia();
      setMediaItems([item]);
    } else {
      setMediaItems((prev) => [...prev, item]);
    }
    setMediaUrlInput("");
  };

  const handleSaveDraft = () => {
    socialStore.saveDraft({
      mode,
      caption,
      videoExpiry,
      mediaItems: mediaItems.filter((item) => !item.url.startsWith("blob:")),
    });
    setDraftSavedAt(new Date().toLocaleTimeString());
  };

  const runPublish = async () => {
    setErrorMsg("");
    setPublishFailed(false);

    if (processingMedia) {
      setErrorMsg("Please wait until media optimization finishes.");
      return;
    }

    if (!caption.trim() && mediaItems.length === 0) {
      setErrorMsg("Add a caption or select media before publishing.");
      return;
    }
    if (caption.length > MEDIA_CONFIG.caption.maxLength) {
      setErrorMsg(
        `Caption exceeds ${MEDIA_CONFIG.caption.maxLength} characters.`
      );
      return;
    }
    if (mode === "photo" && mediaItems.length === 0) {
      setErrorMsg("Select a photo before publishing a photo post.");
      return;
    }
    if (
      mode === "carousel" &&
      mediaItems.length < MEDIA_CONFIG.carousel.minItems
    ) {
      setErrorMsg(
        `A story set needs at least ${MEDIA_CONFIG.carousel.minItems} photos.`
      );
      return;
    }
    if (mode === "video" && mediaItems.length === 0) {
      setErrorMsg(
        "Select an MP4 (H.264) video (max 30s, 15 MB) or paste an external video URL."
      );
      return;
    }

    setPublishing(true);
    setUploadProgress(0);
    setUploadStage("Preparing upload...");
    publishPostId.current ||= crypto.randomUUID();

    let completedBytes = 0;
    const totalBytes = mediaItems.reduce((total, item) => {
      const mainSize = selectedFiles.current.get(item.id)?.size || 0;
      const thumbSize = selectedThumbnails.current.get(item.id)?.size || 0;
      return total + mainSize + thumbSize;
    }, 0);

    const newlyUploadedPaths: string[] = [];

    try {
      const uploadedMedia: MediaItem[] = [];

      for (let i = 0; i < mediaItems.length; i += 1) {
        const item = mediaItems[i];
        const file = selectedFiles.current.get(item.id);
        const thumbFile = selectedThumbnails.current.get(item.id);

        if (!file) {
          uploadedMedia.push({
            ...item,
            provider: item.provider || "external",
          });
          continue;
        }

        let uploadedThumbUrl: string | undefined =
          item.thumbnailUrl && !item.thumbnailUrl.startsWith("blob:")
            ? item.thumbnailUrl
            : undefined;
        let uploadedThumbPath: string | undefined = item.thumbnailStoragePath;

        if (item.type === "video" && thumbFile) {
          setUploadStage("Uploading video thumbnail...");
          const thumbPath = createMediaStoragePath(account.id, thumbFile);
          const thumbResult = await uploadMediaFile(
            thumbFile,
            thumbPath,
            (bytesSent) => {
              if (totalBytes > 0) {
                setUploadProgress(
                  Math.min(
                    90,
                    Math.round(((completedBytes + bytesSent) / totalBytes) * 90)
                  )
                );
              }
            },
            { mediaKind: "thumbnail" }
          );
          newlyUploadedPaths.push(thumbResult.storagePath);
          uploadedThumbUrl = thumbResult.url;
          uploadedThumbPath = thumbResult.storagePath;
          completedBytes += thumbFile.size;
        }

        setUploadStage(
          item.type === "video"
            ? "Uploading MP4 video..."
            : mediaItems.length > 1
              ? `Uploading photo ${i + 1} of ${mediaItems.length}...`
              : "Uploading photo..."
        );

        const storagePath = createMediaStoragePath(account.id, file);
        const uploaded = await uploadMediaFile(
          file,
          storagePath,
          (bytesSent) => {
            if (totalBytes > 0) {
              setUploadProgress(
                Math.min(
                  92,
                  Math.round(((completedBytes + bytesSent) / totalBytes) * 92)
                )
              );
            }
          },
          {
            mediaKind: item.type === "video" ? "video" : "image",
            durationSeconds: item.durationSeconds,
            width: item.width,
            height: item.height,
          }
        );

        newlyUploadedPaths.push(uploaded.storagePath);
        completedBytes += file.size;

        uploadedMedia.push({
          ...item,
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          provider: uploaded.provider,
          mimeType: uploaded.contentType,
          fileSizeBytes: uploaded.sizeBytes,
          durationSeconds: uploaded.durationSeconds ?? item.durationSeconds,
          thumbnailUrl: uploadedThumbUrl,
          thumbnailStoragePath: uploadedThumbPath,
        });
      }

      setUploadStage("Publishing post...");
      setUploadProgress(95);

      const response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: publishPostId.current,
          content: caption.trim(),
          content_type: resolvedContentType,
          media_items: uploadedMedia,
          ...(resolvedContentType === "short_video"
            ? { expiry_duration: videoExpiry }
            : {}),
        }),
      });
      const result: {
        post?: {
          id: string;
          created_at?: string;
          expires_at?: string | null;
          storage_provider?: string | null;
          storage_path?: string | null;
        };
        error?: string;
      } = await response.json();
      if (!response.ok || !result.post) {
        throw new Error(result.error || "Unable to publish your post.");
      }

      setUploadProgress(100);
      setUploadStage("Published!");
      const resolvedExpiresAt =
        resolvedContentType === "short_video"
          ? result.post.expires_at || computeVideoExpiresAt(videoExpiry)
          : null;
      const newPost: SocialPost = {
        id: result.post.id,
        authorId: account.id,
        authorName: settings.displayName,
        authorHandle: settings.currentUsername,
        authorAvatar:
          settings.avatarUrl ||
          "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
        authorBadge: settings.isVerified
          ? settings.subscriptionTier === "BUSINESS"
            ? "Business"
            : "Verified"
          : null,
        authorCampus: settings.campus,
        isPrivateAuthor: settings.isPrivate,
        pillar: "entertainment",
        contentType: resolvedContentType,
        caption: caption.trim(),
        hashtags,
        mentions,
        media: uploadedMedia,
        likesCount: 0,
        commentsCount: 0,
        repostsCount: 0,
        sharesCount: 0,
        createdAtIso: result.post.created_at || new Date().toISOString(),
        timestampLabel: "Just now",
        expiresAt: resolvedExpiresAt,
        expiredAt: null,
        storageProvider: result.post.storage_provider || uploadedMedia[0]?.provider || "supabase",
        storagePath: result.post.storage_path || uploadedMedia[0]?.storagePath || null,
        deletionStatus: "active",
        comments: [],
      };

      const existing = socialStore.getPosts();
      socialStore.savePosts([newPost, ...existing]);
      socialStore.clearDraft();
      clearCurrentMedia();
      publishPostId.current = null;
      setCaption("");
      setPublishedContentType(resolvedContentType);
      setPublishedExpiryLabel(
        resolvedContentType === "short_video"
          ? getVideoExpiryOptionConfig(videoExpiry).label
          : null
      );
      setPublishedPostId(newPost.id);
    } catch (error: unknown) {
      // Clean up any files uploaded during this failed attempt so storage is never leaked
      if (newlyUploadedPaths.length > 0) {
        await cleanupUploadedMediaPaths(newlyUploadedPaths);
      }
      setPublishFailed(true);
      setUploadStage("");
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Upload failed. Check your connection and retry."
      );
    } finally {
      setPublishing(false);
    }
  };

  const selectedExpiryConfig = getVideoExpiryOptionConfig(videoExpiry);
  const expiryPreview = isClientHydrated
    ? formatExpiryPreview(videoExpiry, new Date(composerBaseTime))
    : null;

  const previewPost: SocialPost = {
    id: "preview",
    authorId: account.id,
    authorName: settings.displayName,
    authorHandle: settings.currentUsername,
    authorAvatar:
      settings.avatarUrl ||
      "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
    authorBadge: settings.isVerified
      ? settings.subscriptionTier === "BUSINESS"
        ? "Business"
        : "Verified"
      : null,
    authorCampus: settings.campus,
    pillar: "entertainment",
    contentType: resolvedContentType,
    caption: caption || "Your post preview appears here as you type #Jomvera...",
    hashtags,
    mentions,
    media: mediaItems,
    likesCount: 0,
    commentsCount: 0,
    repostsCount: 0,
    sharesCount: 0,
    createdAtIso: "2025-01-01T00:00:00.000Z",
    timestampLabel: "Preview",
    expiresAt:
      mode === "video" && expiryPreview ? expiryPreview.expiresAtIso : null,
    deletionStatus: "active",
    comments: [],
  };

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
              <FileText className="h-3.5 w-3.5 text-[#E5A00D]" />
              Creator studio
            </span>
            <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
              Create a post
            </h1>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-neutral-500 sm:text-sm">
              Share text, compressed photos, or lightweight MP4 videos (up to{" "}
              {MEDIA_CONFIG.video.maxDurationSeconds}s &amp;{" "}
              {MEDIA_CONFIG.video.maxSizeMB} MB) with your campus community.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-4 py-2 text-xs font-bold text-neutral-800 transition hover:border-neutral-400 hover:bg-white"
          >
            <Save className="h-4 w-4" />
            <span>
              {draftSavedAt ? `Saved ${draftSavedAt}` : "Save draft"}
            </span>
          </button>
        </div>

        {publishedPostId ? (
          <div className="mx-auto mt-8 max-w-2xl rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h2 className="mt-3 text-xl font-extrabold text-emerald-950">
              Your post is live on Jomvera!
            </h2>
            <p className="mt-1 text-sm text-emerald-800">
              Your{" "}
              {publishedContentType === "short_video"
                ? "short video"
                : publishedContentType.replace("_", " ")}{" "}
              post has been published to the feed.
              {publishedExpiryLabel
                ? ` It will stay available for ${publishedExpiryLabel}, and you can delete it anytime.`
                : ""}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={`/${encodeURIComponent(settings.currentUsername)}/home`}
                className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-xs font-extrabold text-white"
              >
                <span>View on Home Feed</span>
                <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setPublishedPostId(null);
                  clearCurrentMedia();
                  setUploadProgress(0);
                  setUploadStage("");
                }}
                className="rounded-full border border-neutral-300 bg-white px-6 py-3 text-xs font-bold text-neutral-900"
              >
                Create Another
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] lg:items-start">
            {/* Left Composer Panel */}
            <div className="space-y-4">
              {/* Content Mode Tabs */}
              <section className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3">
                  <h2 className="text-sm font-extrabold text-neutral-950">
                    What would you like to share?
                  </h2>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Choose a format. Images and videos are automatically
                    optimized before upload.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      {
                        id: "text",
                        label: "Text",
                        description: "A quick thought",
                        icon: FileText,
                      },
                      {
                        id: "photo",
                        label: "Photo",
                        description: `Up to ${MEDIA_CONFIG.image.maxSizeMB} MB`,
                        icon: ImageIcon,
                      },
                      {
                        id: "carousel",
                        label: "Story set",
                        description: `${MEDIA_CONFIG.carousel.minItems}–${MEDIA_CONFIG.carousel.maxItems} images`,
                        icon: Images,
                      },
                      {
                        id: "video",
                        label: "Video",
                        description: `MP4 · ≤${MEDIA_CONFIG.video.maxDurationSeconds}s · ≤${MEDIA_CONFIG.video.maxSizeMB} MB`,
                        icon: Video,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setMode(item.id);
                          clearCurrentMedia();
                          setErrorMsg("");
                        }}
                        aria-pressed={mode === item.id}
                        className={`flex min-h-24 flex-col items-start justify-between rounded-2xl border p-3 text-left transition sm:min-h-28 sm:p-3.5 ${
                          mode === item.id
                            ? "border-neutral-950 bg-neutral-950 text-white shadow-sm"
                            : "border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-neutral-400 hover:bg-white"
                        }`}
                      >
                        <Icon
                          className={`h-5 w-5 ${
                            mode === item.id
                              ? "text-[#FCBC0C]"
                              : "text-neutral-500"
                          }`}
                        />
                        <span>
                          <span className="block text-xs font-extrabold">
                            {item.label}
                          </span>
                          <span
                            className={`mt-0.5 block text-[10px] ${
                              mode === item.id
                                ? "text-neutral-300"
                                : "text-neutral-500"
                            }`}
                          >
                            {item.description}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Caption Box */}
              <div className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <label
                    htmlFor="post-caption"
                    className="text-sm font-extrabold text-neutral-950"
                  >
                    Your caption
                  </label>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-semibold text-neutral-500">
                    #hashtags · @mentions
                  </span>
                </div>
                <textarea
                  id="post-caption"
                  rows={5}
                  value={caption}
                  maxLength={MEDIA_CONFIG.caption.maxLength}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What’s happening on campus? Share something worth passing on..."
                  className="w-full resize-y rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 text-sm leading-relaxed text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-neutral-950 focus:bg-white sm:min-h-44"
                />
                <div className="mt-3 flex min-h-6 flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
                  <div className="flex flex-wrap gap-1.5">
                    {hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-900"
                      >
                        {tag}
                      </span>
                    ))}
                    {mentions.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-sky-50 px-2.5 py-1 font-bold text-sky-700"
                      >
                        @{m}
                      </span>
                    ))}
                    {hashtags.length === 0 && mentions.length === 0 && (
                      <span>
                        Add a hashtag or mention to help people find your post.
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 font-semibold">
                    {caption.length}/{MEDIA_CONFIG.caption.maxLength}
                  </span>
                </div>
              </div>

              {/* Media Selection */}
              {mode !== "text" && (
                <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
                  <div>
                    <h2 className="text-sm font-extrabold text-neutral-950">
                      {mode === "photo"
                        ? "Add a photo"
                        : mode === "carousel"
                          ? "Build a photo story"
                          : "Upload a short video"}
                    </h2>
                    <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                      {mode === "photo"
                        ? `Choose one image (up to ${MEDIA_CONFIG.image.maxSizeMB} MB). Auto-compressed before upload.`
                        : mode === "carousel"
                          ? `Choose ${MEDIA_CONFIG.carousel.minItems}–${MEDIA_CONFIG.carousel.maxItems} images (up to ${MEDIA_CONFIG.carousel.maxSizePerItemMB} MB each). Auto-compressed before upload.`
                          : `MP4 (H.264) only · max ${MEDIA_CONFIG.video.maxDurationSeconds} seconds · max ${MEDIA_CONFIG.video.maxSizeMB} MB. Thumbnail generated automatically.`}
                    </p>
                  </div>

                  <label
                    className={`flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-neutral-300 bg-[linear-gradient(135deg,#fafaf8_0%,#fff7dd_100%)] p-5 text-center transition hover:border-neutral-950 hover:bg-amber-50 sm:min-h-44 ${
                      processingMedia ? "pointer-events-none opacity-70" : ""
                    }`}
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-neutral-800 shadow-sm">
                      {processingMedia ? (
                        <Loader2 className="h-5 w-5 animate-spin text-[#E5A00D]" />
                      ) : mode === "video" ? (
                        <Video className="h-5 w-5" />
                      ) : (
                        <Upload className="h-5 w-5" />
                      )}
                    </span>
                    <span className="mt-3 text-xs font-extrabold text-neutral-900">
                      {processingMedia
                        ? processingStage || "Optimizing media..."
                        : mode === "carousel"
                          ? "Tap to choose photos"
                          : mode === "video"
                            ? "Tap to choose an MP4 video"
                            : "Tap to choose an image"}
                    </span>
                    <span className="mt-1 text-[10px] text-neutral-500">
                      {mode === "photo"
                        ? `JPG, PNG, WEBP or GIF · up to ${MEDIA_CONFIG.image.maxSizeMB} MB`
                        : mode === "carousel"
                          ? `JPG, PNG or WEBP · up to ${MEDIA_CONFIG.carousel.maxSizePerItemMB} MB each`
                          : `${MEDIA_CONFIG.video.acceptedCodecsLabel} · up to ${MEDIA_CONFIG.video.maxDurationSeconds}s & ${MEDIA_CONFIG.video.maxSizeMB} MB`}
                    </span>
                    <input
                      type="file"
                      disabled={processingMedia || publishing}
                      multiple={mode === "carousel"}
                      accept={
                        mode === "photo"
                          ? MEDIA_CONFIG.image.acceptAttr
                          : mode === "carousel"
                            ? MEDIA_CONFIG.carousel.acceptAttr
                            : MEDIA_CONFIG.video.acceptAttr
                      }
                      onChange={(e) => void handleFileChange(e)}
                      className="sr-only"
                    />
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={mediaUrlInput}
                      onChange={(e) => setMediaUrlInput(e.target.value)}
                      placeholder={
                        mode === "video"
                          ? "Or paste an external MP4 video URL..."
                          : "Or paste an image URL..."
                      }
                      className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-3 text-xs outline-none focus:border-neutral-950"
                    />
                    <button
                      type="button"
                      disabled={processingMedia || publishing}
                      onClick={handleAddMediaUrl}
                      className="rounded-xl bg-neutral-950 px-4 py-2 text-xs font-bold text-white transition hover:bg-neutral-700 disabled:opacity-50"
                    >
                      Add
                    </button>
                  </div>

                  {mediaItems.length > 0 && (
                    <div className="space-y-2">
                      {mediaItems.map((item) => (
                        <div
                          key={item.id}
                          className="relative flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 pr-10 text-xs font-semibold text-emerald-950"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {item.type === "video" && item.thumbnailUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.thumbnailUrl}
                                alt="Video thumbnail preview"
                                className="h-11 w-16 shrink-0 rounded-lg border border-emerald-200 object-cover bg-neutral-950"
                              />
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-bold text-emerald-950">
                                {item.alt || item.url}
                              </p>
                              <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-emerald-800">
                                <Sparkles className="h-3 w-3 shrink-0 text-emerald-600" />
                                <span className="truncate">
                                  {compressionNotes[item.id] ||
                                    (item.provider === "external"
                                      ? "External URL"
                                      : "Ready to upload")}
                                </span>
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                            Ready
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${item.alt || "media"}`}
                            onClick={() => {
                              selectedFiles.current.delete(item.id);
                              selectedThumbnails.current.delete(item.id);
                              revokePreviewUrl(item.url);
                              revokePreviewUrl(item.thumbnailUrl);
                              setCompressionNotes((prev) => {
                                const next = { ...prev };
                                delete next[item.id];
                                return next;
                              });
                              setMediaItems((prev) =>
                                prev.filter((media) => media.id !== item.id)
                              );
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-rose-600"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Video Availability / Automatic Expiry Selector */}
                  {mode === "video" && (
                    <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-neutral-950 text-[#FCBC0C]">
                            <Clock className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <h3 className="text-xs font-extrabold text-neutral-950">
                              Video availability duration
                            </h3>
                            <p className="text-[10px] text-neutral-600">
                              Choose how long this video stays live before automatic expiry.
                            </p>
                          </div>
                        </div>
                        <span className="rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-extrabold text-[#FCBC0C]">
                          Selected: {selectedExpiryConfig.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {VIDEO_EXPIRY_OPTIONS.map((option) => {
                          const isSelected = videoExpiry === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              aria-pressed={isSelected}
                              onClick={() => setVideoExpiry(option.id)}
                              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                                isSelected
                                  ? "border-neutral-950 bg-neutral-950 text-white shadow-xs"
                                  : "border-amber-200/80 bg-white text-neutral-800 hover:border-neutral-950"
                              }`}
                            >
                              <span className="block text-xs font-extrabold">
                                {option.label}
                              </span>
                              <span
                                className={`mt-0.5 block text-[10px] ${
                                  isSelected
                                    ? "text-neutral-300"
                                    : "text-neutral-500"
                                }`}
                              >
                                {option.description}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <p className="rounded-xl border border-amber-200/80 bg-white px-3 py-2 text-[11px] leading-relaxed text-neutral-700">
                        <strong className="font-extrabold text-neutral-950">
                          Auto-expiry preview:
                        </strong>{" "}
                        Active for{" "}
                        <span className="font-bold text-neutral-950">
                          {selectedExpiryConfig.label}
                        </span>
                        {expiryPreview
                          ? ` (until ${expiryPreview.expiresAtFormatted})`
                          : ""}
                        . After expiry, the video is removed from public feeds and
                        storage automatically while keeping your engagement stats.
                        You can also delete it immediately at any time.
                      </p>
                    </div>
                  )}
                </section>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
                >
                  <span className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    <span>{errorMsg}</span>
                  </span>
                  {publishFailed && (
                    <button
                      type="button"
                      onClick={() => void runPublish()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}

              {/* Upload Progress */}
              {publishing && (
                <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{uploadStage || "Uploading & publishing..."}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className="h-full bg-[#FCBC0C] transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Publish Buttons */}
              <div className="sticky bottom-24 z-20 -mx-1 flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-white/95 p-2 shadow-lg shadow-neutral-950/10 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
                <button
                  type="button"
                  disabled={publishing || processingMedia}
                  onClick={() => void runPublish()}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#FCBC0C] px-6 py-3.5 text-sm font-extrabold text-neutral-950 shadow-sm transition hover:bg-[#eab00a] disabled:opacity-60"
                >
                  {publishing || processingMedia ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {processingMedia
                      ? "Optimizing..."
                      : publishing
                        ? "Publishing..."
                        : "Publish Post"}
                  </span>
                </button>
              </div>
            </div>

            {/* Right Live Preview (Desktop) */}
            <aside className="hidden space-y-4 lg:block">
              <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold text-neutral-950">
                  Post checklist
                </h2>
                <div className="mt-4 space-y-3">
                  {[
                    {
                      label: "Add a caption",
                      complete: Boolean(caption.trim()),
                    },
                    {
                      label:
                        mode === "text"
                          ? "Choose a post format"
                          : mode === "video"
                            ? `Attach MP4 video (≤${MEDIA_CONFIG.video.maxDurationSeconds}s, ≤${MEDIA_CONFIG.video.maxSizeMB} MB)`
                            : "Attach your media",
                      complete:
                        mode === "text" ? true : mediaItems.length > 0,
                    },
                    ...(mode === "video"
                      ? [
                          {
                            label: `Availability set: ${selectedExpiryConfig.label}`,
                            complete: true,
                          },
                        ]
                      : []),
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 text-xs"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 ${
                          item.complete
                            ? "text-emerald-600"
                            : "text-neutral-300"
                        }`}
                      />
                      <span
                        className={
                          item.complete
                            ? "font-semibold text-neutral-800"
                            : "text-neutral-500"
                        }
                      >
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
              <div className="sticky top-6 overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
                <div className="border-b border-neutral-200 px-5 py-4">
                  <h2 className="text-sm font-extrabold text-neutral-950">
                    Live preview
                  </h2>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    This is how your post will look in the feed.
                  </p>
                </div>
                <PostCard
                  post={previewPost}
                  isLiked={false}
                  isReposted={false}
                  isSaved={false}
                  isFollowing={false}
                  isOwner
                  onToggleLike={() => {}}
                  onToggleRepost={() => {}}
                  onToggleSave={() => {}}
                  onToggleFollow={() => {}}
                  onAddComment={() => {}}
                  onHidePost={() => {}}
                  onReportPost={() => {}}
                />
              </div>
            </aside>

            <details className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm lg:hidden">
              <summary className="cursor-pointer list-none px-4 py-4 text-sm font-extrabold text-neutral-950 marker:hidden">
                <span className="flex items-center justify-between gap-3">
                  Preview your post
                  <ArrowRight className="h-4 w-4 rotate-90 text-neutral-500" />
                </span>
                <span className="mt-1 block text-[11px] font-medium text-neutral-500">
                  Tap to see how it will look in the feed.
                </span>
              </summary>
              <div className="border-t border-neutral-200">
                <PostCard
                  post={previewPost}
                  isLiked={false}
                  isReposted={false}
                  isSaved={false}
                  isFollowing={false}
                  isOwner
                  onToggleLike={() => {}}
                  onToggleRepost={() => {}}
                  onToggleSave={() => {}}
                  onToggleFollow={() => {}}
                  onAddComment={() => {}}
                  onHidePost={() => {}}
                  onReportPost={() => {}}
                />
              </div>
            </details>
          </div>
        )}
      </div>
    </AppShell>
  );
}
