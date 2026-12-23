"use client";

import React, { useEffect, useRef, useState } from "react";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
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
import {
  FEED_POST_CATEGORIES,
  FEED_POST_CATEGORY_MAP,
  type FeedPostCategoryId,
} from "@/lib/posts/post-categories";
import { UserSettingsState } from "@/lib/jomvera-store";
import {
  compressImageFile,
  inspectAndPrepareVideoFile,
} from "@/lib/media/client-compress";
import {
  computeVideoExpiresAt,
  formatExpiryPreview,
} from "@/lib/media/video-expiry-helpers";
import {
  cleanupUploadedMediaPaths,
  createMediaStoragePath,
  uploadMediaFile,
} from "@/lib/supabase/media-upload";
import {
  AlertCircle,
  AtSign,
  Check,
  Clock,
  Film,
  Globe,
  GraduationCap,
  Hash,
  ImagePlus,
  Loader2,
  Search,
  Send,
  Users,
  Video,
  X,
} from "lucide-react";

const MAX_CAPTION_LENGTH = 1000;

const SELECTABLE_CAMPUSES = [
  "ALL",
  "FUTA",
  "OAU",
  "UNILAG",
  "UI",
  "UNIBEN",
] as const;

const SUGGESTED_HASHTAGS = [
  "Opportunity",
  "Project",
  "Collaborate",
  "Knowledge",
  "Win",
  "CampusBusiness",
  "Scholarships",
  "Internships",
  "FUTA",
  "UNILAG",
  "OAU",
  "UI",
  "Jomvera",
  "CampusLife",
];

interface MentionCandidate {
  handle: string;
  fullName: string;
  avatarUrl?: string;
  isVerified?: boolean;
  relation?: string;
}

interface HomeComposeDialogProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettingsState;
  currentUsername: string;
  initialCategory?: FeedPostCategoryId;
  onPostPublished: (post: SocialPost) => void;
}

function formatDurationLabel(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return "";
  const total = Math.max(1, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function generateMediaItemId(prefix: "img" | "vid"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function currentTimestampMs(): number {
  return Date.now();
}

export default function HomeComposeDialog({
  isOpen,
  onClose,
  settings,
  currentUsername,
  initialCategory = "knowledge",
  onPostPublished,
}: HomeComposeDialogProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const selectedFilesRef = useRef<Map<string, File>>(new Map());
  const selectedThumbsRef = useRef<Map<string, File>>(new Map());
  const publishPostIdRef = useRef<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] =
    useState<FeedPostCategoryId>(initialCategory);
  const activeCategory =
    FEED_POST_CATEGORY_MAP.get(selectedCategoryId) || FEED_POST_CATEGORIES[3];

  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState<
    "everyone" | "followers" | "selected_campuses"
  >("everyone");
  const [selectedCampuses, setSelectedCampuses] = useState<string[]>(["FUTA"]);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [videoExpiry, setVideoExpiry] = useState<VideoExpiryOption>(
    MEDIA_CONFIG.video.defaultExpiryOption
  );
  const [preparingMedia, setPreparingMedia] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStage, setUploadStage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activePicker, setActivePicker] = useState<"hashtag" | "mention" | null>(null);
  const [customTagInput, setCustomTagInput] = useState("");
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionCandidates, setMentionCandidates] = useState<MentionCandidate[]>([]);
  const [mentionLoading, setMentionLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || activePicker !== "mention") return;
    let cancelled = false;

    const loadConnections = async () => {
      setMentionLoading(true);
      try {
        const cleanHandle = currentUsername.trim().toLowerCase();
        const combined = new Map<string, MentionCandidate>();

        // 1. Load followers & following (friends) first
        if (cleanHandle && cleanHandle !== "member") {
          const [followersRes, followingRes] = await Promise.all([
            fetch(
              `/api/profiles/${encodeURIComponent(cleanHandle)}/connections?type=followers`,
              { cache: "no-store" }
            ).catch(() => null),
            fetch(
              `/api/profiles/${encodeURIComponent(cleanHandle)}/connections?type=following`,
              { cache: "no-store" }
            ).catch(() => null),
          ]);

          for (const [res, relation] of [
            [followingRes, "Following"],
            [followersRes, "Follower"],
          ] as const) {
            if (!res || !res.ok) continue;
            const json = await res.json().catch(() => null);
            const list = Array.isArray(json?.users) ? json.users : [];
            for (const u of list) {
              const handle = String(u.handle || u.username || "").trim().toLowerCase();
              if (!handle || handle === cleanHandle) continue;
              if (!combined.has(handle)) {
                combined.set(handle, {
                  handle,
                  fullName: String(u.full_name || u.displayName || handle),
                  avatarUrl: typeof (u.avatar_url || u.avatarUrl) === "string" ? (u.avatar_url || u.avatarUrl) : undefined,
                  isVerified: Boolean(u.is_verified || u.isVerified),
                  relation,
                });
              }
            }
          }
        }

        // 2. Also load broader Jomvera creators so users can mention anyone
        const profilesRes = await fetch("/api/profiles?limit=30", {
          cache: "no-store",
        }).catch(() => null);
        if (profilesRes && profilesRes.ok) {
          const json = await profilesRes.json().catch(() => null);
          const rows = Array.isArray(json?.profiles) ? json.profiles : [];
          for (const p of rows) {
            const handle = String(p.handle || "").trim().toLowerCase();
            if (!handle || handle === cleanHandle || combined.has(handle)) continue;
            combined.set(handle, {
              handle,
              fullName: String(p.full_name || handle),
              avatarUrl: typeof p.avatar_url === "string" ? p.avatar_url : undefined,
              isVerified: Boolean(p.is_verified),
              relation: p.campus ? String(p.campus) : "Member",
            });
          }
        }

        if (!cancelled) {
          setMentionCandidates(Array.from(combined.values()));
        }
      } finally {
        if (!cancelled) {
          setMentionLoading(false);
        }
      }
    };

    void loadConnections();
    return () => {
      cancelled = true;
    };
  }, [isOpen, activePicker, currentUsername]);

  const hasVideo = mediaItems.some((m) => m.type === "video");
  const hasImages = mediaItems.some((m) => m.type === "image");

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 60);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !publishing && !preparingMedia) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose, publishing, preparingMedia]);

  const clearAllMedia = () => {
    for (const item of mediaItems) {
      if (item.url.startsWith("blob:")) URL.revokeObjectURL(item.url);
      if (item.thumbnailUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(item.thumbnailUrl);
      }
    }
    selectedFilesRef.current.clear();
    selectedThumbsRef.current.clear();
    setMediaItems([]);
  };

  const removeMediaItem = (id: string) => {
    const target = mediaItems.find((m) => m.id === id);
    if (target) {
      if (target.url.startsWith("blob:")) URL.revokeObjectURL(target.url);
      if (target.thumbnailUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(target.thumbnailUrl);
      }
    }
    selectedFilesRef.current.delete(id);
    selectedThumbsRef.current.delete(id);
    setMediaItems((prev) => prev.filter((m) => m.id !== id));
    setErrorMsg("");
  };

  const handleSelectImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (files.length === 0) return;

    setErrorMsg("");
    setPreparingMedia(true);
    try {
      // Clear any existing video if switching to photos
      const baseItems = hasVideo ? [] : [...mediaItems];
      if (hasVideo) {
        clearAllMedia();
      }

      const maxAllowed = MEDIA_CONFIG.carousel.maxItems;
      const remainingSlots = Math.max(0, maxAllowed - baseItems.length);
      if (remainingSlots === 0) {
        throw new Error(`You can attach up to ${maxAllowed} photos per post.`);
      }

      const chosen = files.slice(0, remainingSlots);
      const additions: MediaItem[] = [];

      for (const file of chosen) {
        if (
          !MEDIA_CONFIG.image.acceptedMimeTypes.some(
            (mime) => mime === file.type
          )
        ) {
          throw new Error("Choose JPEG, PNG, WEBP, or GIF images.");
        }
        const prepared = await compressImageFile(file);
        const itemId = generateMediaItemId("img");
        const previewUrl = URL.createObjectURL(prepared.file);
        selectedFilesRef.current.set(itemId, prepared.file);
        additions.push({
          id: itemId,
          type: "image",
          url: previewUrl,
          alt: file.name,
          mimeType: prepared.file.type,
          fileSizeBytes: prepared.finalBytes,
          width: prepared.width || undefined,
          height: prepared.height || undefined,
        });
      }

      setMediaItems([...baseItems, ...additions]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to process selected photo."
      );
    } finally {
      setPreparingMedia(false);
    }
  };

  const handleSelectVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg("");
    setPreparingMedia(true);
    setNowMs(currentTimestampMs());

    try {
      clearAllMedia();
      const prepared = await inspectAndPrepareVideoFile(file);
      const itemId = generateMediaItemId("vid");
      const previewUrl = URL.createObjectURL(prepared.file);
      selectedFilesRef.current.set(itemId, prepared.file);
      if (prepared.thumbnailFile) {
        selectedThumbsRef.current.set(itemId, prepared.thumbnailFile);
      }

      setMediaItems([
        {
          id: itemId,
          type: "video",
          url: previewUrl,
          alt: file.name,
          durationSeconds: prepared.durationSeconds,
          thumbnailUrl: prepared.thumbnailPreviewUrl || undefined,
          mimeType: prepared.file.type,
          fileSizeBytes: prepared.finalBytes,
          width: prepared.width || undefined,
          height: prepared.height || undefined,
        },
      ]);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Upload an MP4 (H.264) video up to ${MEDIA_CONFIG.video.maxSizeMB} MB and ${MEDIA_CONFIG.video.maxDurationSeconds}s.`
      );
    } finally {
      setPreparingMedia(false);
    }
  };

  const insertToken = (token: string) => {
    const el = textareaRef.current;
    if (!el) {
      setCaption((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`);
      return;
    }
    const start = el.selectionStart ?? caption.length;
    const end = el.selectionEnd ?? caption.length;
    const prefix = caption.slice(0, start);
    const suffix = caption.slice(end);
    const needsSpace = prefix.length > 0 && !/\s$/.test(prefix);
    const next = `${prefix}${needsSpace ? " " : ""}${token}${suffix}`;
    setCaption(next.slice(0, MAX_CAPTION_LENGTH));
    window.setTimeout(() => {
      el.focus();
      const pos = Math.min(
        next.length,
        start + (needsSpace ? 1 : 0) + token.length
      );
      el.setSelectionRange(pos, pos);
    }, 20);
  };

  const handlePublish = async () => {
    const trimmed = caption.trim();
    if ((!trimmed && mediaItems.length === 0) || publishing || preparingMedia) {
      return;
    }

    const categoryTagRegex = new RegExp(`#${activeCategory.hashtag}\\b`, "i");
    const contentWithCategoryTag =
      trimmed && !categoryTagRegex.test(trimmed)
        ? `${trimmed}${trimmed.length + activeCategory.hashtag.length + 2 <= MAX_CAPTION_LENGTH ? ` #${activeCategory.hashtag}` : ""}`
        : trimmed || `#${activeCategory.hashtag}`;

    setErrorMsg("");
    setPublishing(true);
    setUploadProgress(5);
    setUploadStage("Preparing post...");

    if (!publishPostIdRef.current) {
      publishPostIdRef.current = crypto.randomUUID();
    }

    const newlyUploadedPaths: string[] = [];

    try {
      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (meRes.status === 401) {
        throw new Error("Please sign in to publish posts on Jomvera.");
      }
      const meJson: {
        error?: string;
        user?: { id?: string };
        profile?: { id?: string; handle?: string; full_name?: string | null };
      } = await meRes.json().catch(() => ({}));
      if (!meRes.ok) {
        throw new Error(
          meJson.error || "Unable to load your account. Please try again."
        );
      }
      const userId = meJson.user?.id || meJson.profile?.id || "";
      if (mediaItems.length > 0 && !userId) {
        throw new Error("Unable to verify your session. Please sign in again.");
      }

      const resolvedContentType: PostContentType = hasVideo
        ? "short_video"
        : mediaItems.length > 1
          ? "carousel"
          : mediaItems.length === 1
            ? "image"
            : "text";

      const totalBytes = mediaItems.reduce((sum, item) => {
        const f = selectedFilesRef.current.get(item.id);
        const t = selectedThumbsRef.current.get(item.id);
        return sum + (f?.size || 0) + (t?.size || 0);
      }, 0);
      let completedBytes = 0;

      const uploadedMedia: MediaItem[] = [];

      for (let i = 0; i < mediaItems.length; i += 1) {
        const item = mediaItems[i];
        const file = selectedFilesRef.current.get(item.id);
        const thumbFile = selectedThumbsRef.current.get(item.id);

        if (!file) {
          uploadedMedia.push({
            ...item,
            provider: item.provider || "external",
          });
          continue;
        }

        let uploadedThumbUrl: string | undefined;
        let uploadedThumbPath: string | undefined;

        if (item.type === "video" && thumbFile) {
          setUploadStage("Uploading video thumbnail...");
          const thumbPath = createMediaStoragePath(userId, thumbFile);
          const thumbRes = await uploadMediaFile(
            thumbFile,
            thumbPath,
            (sent) => {
              if (totalBytes > 0) {
                setUploadProgress(
                  Math.min(
                    90,
                    Math.round(((completedBytes + sent) / totalBytes) * 90)
                  )
                );
              }
            },
            { mediaKind: "thumbnail" }
          );
          newlyUploadedPaths.push(thumbRes.storagePath);
          uploadedThumbUrl = thumbRes.url;
          uploadedThumbPath = thumbRes.storagePath;
          completedBytes += thumbFile.size;
        }

        setUploadStage(
          item.type === "video"
            ? "Uploading MP4 video..."
            : mediaItems.length > 1
              ? `Uploading photo ${i + 1} of ${mediaItems.length}...`
              : "Uploading photo..."
        );

        const storagePath = createMediaStoragePath(userId, file);
        const uploaded = await uploadMediaFile(
          file,
          storagePath,
          (sent) => {
            if (totalBytes > 0) {
              setUploadProgress(
                Math.min(
                  92,
                  Math.round(((completedBytes + sent) / totalBytes) * 92)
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

      setUploadStage("Publishing to feed...");
      setUploadProgress(96);

      const postRes = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: publishPostIdRef.current,
          content: contentWithCategoryTag,
          pillar: activeCategory.pillar,
          content_type: resolvedContentType,
          audience,
          ...(audience === "selected_campuses"
            ? { selected_campuses: selectedCampuses }
            : {}),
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
      } = await postRes.json();

      if (!postRes.ok || !result.post) {
        throw new Error(result.error || "Unable to publish your post.");
      }

      const resolvedExpiresAt =
        resolvedContentType === "short_video"
          ? result.post.expires_at || computeVideoExpiresAt(videoExpiry)
          : null;

      const createdPost: SocialPost = {
        id: result.post.id,
        authorId: userId,
        authorName: settings.displayName || meJson.profile?.full_name || currentUsername,
        authorHandle: currentUsername,
        authorAvatar: settings.avatarUrl || "",
        authorBadge: settings.isVerified
          ? settings.subscriptionTier === "BUSINESS"
            ? "Business"
            : "Verified"
          : null,
        authorCampus: settings.campus || undefined,
        isPrivateAuthor: settings.isPrivate,
        pillar: activeCategory.pillar,
        contentType: resolvedContentType,
        caption: contentWithCategoryTag,
        hashtags: extractHashtags(contentWithCategoryTag),
        mentions: extractMentions(contentWithCategoryTag),
        audience,
        selectedCampuses:
          audience === "selected_campuses" ? selectedCampuses : undefined,
        media: uploadedMedia,
        likesCount: 0,
        commentsCount: 0,
        repostsCount: 0,
        sharesCount: 0,
        createdAtIso: result.post.created_at || new Date().toISOString(),
        timestampLabel: "Just now",
        expiresAt: resolvedExpiresAt,
        expiredAt: null,
        storageProvider:
          (result.post.storage_provider as SocialPost["storageProvider"]) ||
          uploadedMedia[0]?.provider ||
          "supabase",
        storagePath:
          result.post.storage_path || uploadedMedia[0]?.storagePath || null,
        deletionStatus: "active",
        comments: [],
      };

      setUploadProgress(100);
      clearAllMedia();
      setCaption("");
      publishPostIdRef.current = null;
      onPostPublished(createdPost);
      onClose();
    } catch (err: unknown) {
      if (newlyUploadedPaths.length > 0) {
        await cleanupUploadedMediaPaths(newlyUploadedPaths);
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to publish post. Please try again."
      );
    } finally {
      setPublishing(false);
      setUploadStage("");
    }
  };

  if (!isOpen) return null;

  const canPost =
    (caption.trim().length > 0 || mediaItems.length > 0) &&
    (audience !== "selected_campuses" || selectedCampuses.length > 0) &&
    !publishing &&
    !preparingMedia;
  const remainingChars = MAX_CAPTION_LENGTH - caption.length;
  const charRatio = Math.min(1, caption.length / MAX_CAPTION_LENGTH);
  const ringCircumference = 2 * Math.PI * 10;
  const expiryPreview = hasVideo
    ? formatExpiryPreview(videoExpiry, new Date(nowMs))
    : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create a new post"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-neutral-950/65 p-3 pt-10 backdrop-blur-sm sm:p-6 sm:pt-16"
      onClick={() => {
        if (!publishing && !preparingMedia) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-[0_28px_90px_rgba(10,10,10,0.32)]"
      >
        {/* Top X-Style Bar */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-4 py-3 sm:px-5">
          <button
            type="button"
            disabled={publishing || preparingMedia}
            onClick={onClose}
            aria-label="Close composer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-700 transition hover:border-neutral-950 hover:text-neutral-950 disabled:opacity-40 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <span className="inline-flex items-center gap-1.5 text-sm font-black tracking-tight text-neutral-950">
            <span className="h-2 w-2 rounded-full bg-[#FCBC0C]" />
            <span>Post</span>
          </span>

          <button
            type="button"
            disabled={!canPost}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#FACC15] bg-[#FDE047] px-4 py-1.5 text-xs font-black text-neutral-950 shadow-[0_4px_14px_rgba(250,204,21,0.38)] transition hover:bg-[#FEF08A] active:scale-95 disabled:opacity-40 sm:hidden cursor-pointer"
          >
            {publishing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{publishing ? "Posting..." : "Post"}</span>
          </button>
          <div className="hidden w-9 sm:block" />
        </div>

        {/* Hidden Media File Pickers */}
        <input
          ref={imageInputRef}
          type="file"
          accept={MEDIA_CONFIG.image.acceptedMimeTypes.join(",")}
          multiple
          onChange={(e) => void handleSelectImages(e)}
          className="hidden"
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4"
          onChange={(e) => void handleSelectVideo(e)}
          className="hidden"
        />

        {/* Compose Body */}
        <div className="px-4 pt-4 pb-3 sm:px-5">
          {errorMsg && (
            <div
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-start gap-3">
            <UserAvatar
              src={settings.avatarUrl}
              name={settings.displayName || currentUsername}
              handle={currentUsername}
              shape={
                settings.isVerified && settings.subscriptionTier === "BUSINESS"
                  ? "business"
                  : "circle"
              }
              className="h-11 w-11 shrink-0"
            />

            <div className="min-w-0 flex-1">
              {/* What are you sharing? — Purposeful Jomvera post type selector */}
              <div className="mb-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                    What are you sharing?
                  </p>
                  {activeCategory.starterPrompt && !caption.trim() && (
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={() => setCaption(activeCategory.starterPrompt)}
                      className="cursor-pointer rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-900 transition hover:bg-[#FCBC0C] hover:text-neutral-950"
                    >
                      Insert template
                    </button>
                  )}
                </div>
                <div
                  role="radiogroup"
                  aria-label="Post category"
                  className="flex gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible"
                >
                  {FEED_POST_CATEGORIES.map((cat) => {
                    const active = selectedCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={publishing}
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                          active
                            ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C] shadow-2xs"
                            : "border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-[#FCBC0C] hover:bg-amber-50"
                        }`}
                      >
                        <span>{cat.emoji}</span>
                        <span>{cat.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Who can see this post? Selector */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                  Who can see this post?
                </p>
                <div
                  role="radiogroup"
                  aria-label="Who can see this post?"
                  className="inline-flex flex-wrap items-center gap-1.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={audience === "everyone"}
                    disabled={publishing}
                    onClick={() => setAudience("everyone")}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                      audience === "everyone"
                        ? "border-[#FACC15] bg-[#FEF08A] text-neutral-950 shadow-2xs"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-[#FACC15] hover:bg-[#FEF9C3]"
                    }`}
                  >
                    <Globe className="h-3 w-3" />
                    <span>Everyone</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={audience === "followers"}
                    disabled={publishing}
                    onClick={() => setAudience("followers")}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                      audience === "followers"
                        ? "border-[#FACC15] bg-[#FEF08A] text-neutral-950 shadow-2xs"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-[#FACC15] hover:bg-[#FEF9C3]"
                    }`}
                  >
                    <Users className="h-3 w-3" />
                    <span>Followers only</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={audience === "selected_campuses"}
                    disabled={publishing}
                    onClick={() => {
                      setAudience("selected_campuses");
                      if (selectedCampuses.length === 0) {
                        setSelectedCampuses(["FUTA"]);
                      }
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                      audience === "selected_campuses"
                        ? "border-[#FACC15] bg-[#FEF08A] text-neutral-950 shadow-2xs"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-[#FACC15] hover:bg-[#FEF9C3]"
                    }`}
                  >
                    <GraduationCap className="h-3 w-3" />
                    <span>Selected campuses</span>
                  </button>
                </div>

                {audience === "selected_campuses" && (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-2.5">
                    <p className="mb-2 text-[11px] font-bold text-neutral-700">
                      Choose one or multiple universities.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SELECTABLE_CAMPUSES.map((campusCode) => {
                        const isSelected = selectedCampuses.includes(campusCode);
                        return (
                          <button
                            key={campusCode}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedCampuses((prev) => {
                                if (campusCode === "ALL") {
                                  return prev.includes("ALL") ? [] : ["ALL"];
                                }
                                const withoutAll = prev.filter((item) => item !== "ALL");
                                return withoutAll.includes(campusCode)
                                  ? withoutAll.filter((item) => item !== campusCode)
                                  : [...withoutAll, campusCode];
                              });
                            }}
                            className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-extrabold transition ${
                              isSelected
                                ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C]"
                                : "border-amber-200 bg-white text-neutral-700 hover:border-neutral-950"
                            }`}
                          >
                            <span>{campusCode === "ALL" ? "All" : campusCode}</span>
                            {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <textarea
                ref={textareaRef}
                rows={4}
                maxLength={MAX_CAPTION_LENGTH}
                value={caption}
                disabled={publishing}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={activeCategory.placeholder}
                className="mt-2.5 w-full resize-none border-0 bg-transparent text-base leading-relaxed text-neutral-950 outline-none placeholder:text-neutral-400 sm:text-[17px]"
              />

              {/* Media Preparing Spinner */}
              {preparingMedia && (
                <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A00D]" />
                  <span>Optimizing media...</span>
                </div>
              )}

              {/* Media Preview Grid (Photos / Carousel or Short MP4 Video) */}
              {mediaItems.length > 0 && (
                <div className="mt-3 space-y-3">
                  {hasVideo ? (
                    <div className="space-y-2.5">
                      <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-black">
                        <video
                          src={mediaItems[0].url}
                          poster={mediaItems[0].thumbnailUrl}
                          controls
                          playsInline
                          className="max-h-72 w-full object-contain"
                        />
                        <button
                          type="button"
                          disabled={publishing}
                          onClick={() => removeMediaItem(mediaItems[0].id)}
                          aria-label="Remove video"
                          className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-950/80 text-white transition hover:bg-rose-600 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-neutral-950/80 px-2.5 py-1 text-[10px] font-extrabold text-[#FCBC0C]">
                          <Film className="h-3 w-3" />
                          <span>
                            MP4 ·{" "}
                            {formatDurationLabel(mediaItems[0].durationSeconds)}
                            {mediaItems[0].fileSizeBytes
                              ? ` · ${formatFileSize(mediaItems[0].fileSizeBytes)}`
                              : ""}
                          </span>
                        </div>
                      </div>

                      {/* Video Availability / Expiry Picker */}
                      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-extrabold text-neutral-950">
                            <Clock className="h-3.5 w-3.5 text-[#E5A00D]" />
                            <span>Video stays live for:</span>
                          </span>
                          {expiryPreview && (
                            <span className="font-semibold text-amber-900">
                              Expires {expiryPreview.expiresAtFormatted}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 grid grid-cols-4 gap-1.5">
                          {VIDEO_EXPIRY_OPTIONS.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={publishing}
                              onClick={() => setVideoExpiry(opt.id)}
                              className={`rounded-xl py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                                videoExpiry === opt.id
                                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                                  : "border border-amber-200 bg-white text-neutral-700 hover:border-neutral-950"
                              }`}
                            >
                              {opt.shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`grid gap-2 ${
                        mediaItems.length === 1 ? "grid-cols-1" : "grid-cols-2"
                      }`}
                    >
                      {mediaItems.map((item) => (
                        <div
                          key={item.id}
                          className="group relative overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.url}
                            alt={item.alt || "Selected photo"}
                            className={`w-full object-cover ${
                              mediaItems.length === 1 ? "max-h-72" : "h-36"
                            }`}
                          />
                          <button
                            type="button"
                            disabled={publishing}
                            onClick={() => removeMediaItem(item.id)}
                            aria-label="Remove photo"
                            className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-neutral-950/80 text-white transition hover:bg-rose-600 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Upload Progress Bar */}
              {publishing && (
                <div className="mt-3 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-neutral-600">
                    <span>{uploadStage || "Publishing..."}</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                    <div
                      className="h-full rounded-full bg-[#FCBC0C] transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* X-Style Reply Permission Line */}
        <div className="px-4 pb-2.5 sm:px-5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#A36D00]">
            {audience === "followers" ? (
              <>
                <Users className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Only your followers can see &amp; reply</span>
              </>
            ) : audience === "selected_campuses" ? (
              <>
                <GraduationCap className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>
                  {selectedCampuses.length > 0
                    ? `Visible to: ${selectedCampuses.join(" · ")}`
                    : "Select at least one campus above"}
                </span>
              </>
            ) : (
              <>
                <Globe className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Everyone on Jomvera can reply</span>
              </>
            )}
          </div>
        </div>

        {/* Interactive Hashtag (#) & Mention (@) Pickers */}
        {activePicker === "hashtag" && (
          <div className="border-t border-amber-200/70 bg-amber-50/55 px-4 py-3 sm:px-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-neutral-900">
                <Hash className="h-3.5 w-3.5 text-[#C98E00]" />
                <span>Add Hashtags</span>
              </span>
              <button
                type="button"
                onClick={() => setActivePicker(null)}
                aria-label="Close hashtags picker"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-neutral-500 hover:bg-white hover:text-neutral-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_HASHTAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    insertToken(`#${tag} `);
                  }}
                  className="cursor-pointer rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-neutral-900 transition hover:bg-[#FEF08A]"
                >
                  #{tag}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = customTagInput
                  .trim()
                  .replace(/^#+/, "")
                  .replace(/[^a-zA-Z0-9_]/g, "");
                if (!cleaned) return;
                insertToken(`#${cleaned} `);
                setCustomTagInput("");
              }}
              className="mt-2.5 flex items-center gap-2"
            >
              <input
                type="text"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                placeholder="Type a custom hashtag..."
                className="min-w-0 flex-1 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs text-neutral-900 outline-none focus:border-neutral-950"
              />
              <button
                type="submit"
                disabled={!customTagInput.trim()}
                className="shrink-0 cursor-pointer rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] disabled:opacity-40"
              >
                Add #
              </button>
            </form>
          </div>
        )}

        {activePicker === "mention" && (
          <div className="border-t border-amber-200/70 bg-amber-50/55 px-4 py-3 sm:px-5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-neutral-900">
                <AtSign className="h-3.5 w-3.5 text-[#C98E00]" />
                <span>Tag Friends &amp; Followers</span>
              </span>
              <button
                type="button"
                onClick={() => setActivePicker(null)}
                aria-label="Close mention picker"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-neutral-500 hover:bg-white hover:text-neutral-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={mentionQuery}
                onChange={(e) => setMentionQuery(e.target.value)}
                placeholder="Search friends or @username..."
                className="w-full rounded-full border border-amber-200 bg-white py-1.5 pl-8 pr-3 text-xs text-neutral-900 outline-none focus:border-neutral-950"
              />
            </div>
            <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
              {mentionLoading ? (
                <div className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-neutral-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C98E00]" />
                  <span>Loading your friends &amp; followers...</span>
                </div>
              ) : (
                mentionCandidates
                  .filter((person) => {
                    const q = mentionQuery.trim().replace(/^@/, "").toLowerCase();
                    if (!q) return true;
                    return (
                      person.handle.includes(q) ||
                      person.fullName.toLowerCase().includes(q)
                    );
                  })
                  .slice(0, 15)
                  .map((person) => (
                    <button
                      key={person.handle}
                      type="button"
                      onClick={() => {
                        insertToken(`@${person.handle} `);
                        setMentionQuery("");
                        setActivePicker(null);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl bg-white px-2.5 py-2 text-left transition hover:bg-[#FEF08A]/70"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          src={person.avatarUrl}
                          name={person.fullName}
                          handle={person.handle}
                          className="h-8 w-8 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1">
                            <p className="truncate text-xs font-extrabold text-neutral-950">
                              {person.fullName}
                            </p>
                            {person.isVerified && (
                              <VerifiedTick className="h-3 w-3 shrink-0" />
                            )}
                          </div>
                          <p className="truncate text-[11px] font-medium text-neutral-500">
                            @{person.handle}
                          </p>
                        </div>
                      </div>
                      {person.relation && (
                        <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600">
                          {person.relation}
                        </span>
                      )}
                    </button>
                  ))
              )}
              {!mentionLoading &&
                mentionCandidates.filter((person) => {
                  const q = mentionQuery.trim().replace(/^@/, "").toLowerCase();
                  if (!q) return true;
                  return (
                    person.handle.includes(q) ||
                    person.fullName.toLowerCase().includes(q)
                  );
                }).length === 0 && (
                  <p className="py-3 text-center text-xs text-neutral-500">
                    No matching users found. You can still type @username manually.
                  </p>
                )}
            </div>
          </div>
        )}

        {/* Modern X-Style Bottom Action Toolbar (Light Yellow Buttons) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-neutral-100 bg-[#FAFAF8] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Light Yellow Photo Upload Button */}
            <button
              type="button"
              disabled={publishing || preparingMedia}
              onClick={() => imageInputRef.current?.click()}
              title="Add photos (up to 10)"
              aria-label="Add photos"
              className={`group inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold transition-all duration-150 active:scale-95 cursor-pointer disabled:opacity-40 ${
                hasImages
                  ? "border-[#EAB308] bg-[#FDE047] text-neutral-950 ring-2 ring-[#FEF08A] shadow-xs"
                  : "border-[#FACC15] bg-[#FEF08A] text-neutral-950 hover:-translate-y-0.5 hover:bg-[#FDE047]"
              }`}
            >
              <ImagePlus className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110" />
              <span>Photo</span>
              {hasImages && (
                <span className="rounded-full bg-neutral-950/15 px-1.5 py-0.5 text-[10px] font-black">
                  {mediaItems.length}/10
                </span>
              )}
            </button>

            {/* Light Yellow Video Upload Button */}
            <button
              type="button"
              disabled={publishing || preparingMedia}
              onClick={() => videoInputRef.current?.click()}
              title="Add MP4 video (max 30 MB · 30s)"
              aria-label="Add video"
              className={`group inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-extrabold transition-all duration-150 active:scale-95 cursor-pointer disabled:opacity-40 ${
                hasVideo
                  ? "border-[#EAB308] bg-[#FDE047] text-neutral-950 ring-2 ring-[#FEF08A] shadow-xs"
                  : "border-[#FACC15] bg-[#FEF08A] text-neutral-950 hover:-translate-y-0.5 hover:bg-[#FDE047]"
              }`}
            >
              <Video className="h-4 w-4 shrink-0 transition-transform group-hover:scale-110" />
              <span>Video</span>
              {hasVideo && (
                <span className="rounded-full bg-neutral-950 px-1.5 py-0.5 text-[10px] font-black text-[#FEF08A]">
                  MP4
                </span>
              )}
            </button>

            {/* Light Yellow Hashtag & Mention Buttons */}
            <button
              type="button"
              disabled={publishing}
              onClick={() =>
                setActivePicker((prev) =>
                  prev === "hashtag" ? null : "hashtag"
                )
              }
              title="Add hashtags"
              aria-label="Add hashtags"
              className={`inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-extrabold text-neutral-950 transition-all duration-150 active:scale-95 disabled:opacity-40 cursor-pointer ${
                activePicker === "hashtag"
                  ? "border-[#EAB308] bg-[#FDE047] ring-2 ring-[#FEF08A]"
                  : "border-[#FACC15] bg-[#FEF9C3] hover:-translate-y-0.5 hover:bg-[#FEF08A]"
              }`}
            >
              <Hash className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tag</span>
            </button>

            <button
              type="button"
              disabled={publishing}
              onClick={() =>
                setActivePicker((prev) =>
                  prev === "mention" ? null : "mention"
                )
              }
              title="Mention friends & followers"
              aria-label="Mention friends & followers"
              className={`inline-flex h-9 items-center gap-1 rounded-full border px-3 text-xs font-extrabold text-neutral-950 transition-all duration-150 active:scale-95 disabled:opacity-40 cursor-pointer ${
                activePicker === "mention"
                  ? "border-[#EAB308] bg-[#FDE047] ring-2 ring-[#FEF08A]"
                  : "border-[#FACC15] bg-[#FEF9C3] hover:-translate-y-0.5 hover:bg-[#FEF08A]"
              }`}
            >
              <AtSign className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mention</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Circular Character Counter Ring (X-style) */}
            {caption.length > 0 && (
              <div className="flex items-center gap-1.5">
                <svg className="h-6 w-6 -rotate-90" viewBox="0 0 24 24">
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    fill="none"
                    className="stroke-neutral-200"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="10"
                    fill="none"
                    stroke={
                      remainingChars < 50
                        ? "#EF4444"
                        : remainingChars < 150
                          ? "#F59E0B"
                          : "#FACC15"
                    }
                    strokeWidth="2.5"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - charRatio)}
                    strokeLinecap="round"
                  />
                </svg>
                {remainingChars <= 120 && (
                  <span
                    className={`text-[11px] font-extrabold tabular-nums ${
                      remainingChars < 50
                        ? "text-rose-600"
                        : "text-neutral-500"
                    }`}
                  >
                    {remainingChars}
                  </span>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={!canPost}
              onClick={() => void handlePublish()}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#FACC15] bg-[#FDE047] px-5 py-2 text-xs font-black text-neutral-950 shadow-[0_6px_18px_rgba(250,204,21,0.38)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FEF08A] active:scale-95 disabled:translate-y-0 disabled:opacity-40 disabled:shadow-none cursor-pointer"
            >
              {publishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{publishing ? "Posting..." : "Post"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
