"use client";

import React, { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SocialPost } from "@/lib/jomvera-social";
import { detectPostCategory } from "@/lib/posts/post-categories";
import { socialStore } from "@/lib/jomvera-store";
import SharePostModal from "@/components/jomvera/SharePostModal";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import CommentStickerPicker from "@/components/jomvera/CommentStickerPicker";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { downloadBrandedPostImage } from "@/lib/posts/download-post-image";
import { getPostPermalinkPath } from "@/lib/posts/share-utils";
import { formatRemainingAvailability } from "@/lib/media/video-expiry-helpers";
import {
  getNetworkTier,
  getOptimalFeedVideoPreload,
  getOptimalImageQuality,
  getServerNetworkTier,
  shouldAutoPlayFeedVideo,
  subscribeNetworkTier,
} from "@/lib/network-quality";
import {
  isVideoVisibleInLayout,
  pauseAllOtherVideos,
  pauseHiddenVideos,
} from "@/lib/media/active-video-manager";
import {
  Heart,
  MessageCircle,
  Repeat2,
  Share2,
  MoreHorizontal,
  ChevronLeft,
  Eye,
  SmilePlus,
  ChevronRight,
  Flag,
  EyeOff,
  UserPlus,
  UserCheck,
  Trash2,
  Send,
  Pencil,
  Play,
  Megaphone,
  ArrowUpRight,
  Volume2,
  VolumeX,
  Download,
  Check,
  Loader2,
  Link2,
  Clock,
  Bookmark,
  X,
} from "lucide-react";

const subscribeCardHydration = () => () => {};
const getCardClientHydrated = () => true;
const getCardServerHydrated = () => false;

interface PostCardProps {
  post: SocialPost;
  isLiked: boolean;
  isReposted: boolean;
  isSaved?: boolean;
  isFollowing: boolean;
  isOwner?: boolean;
  showVideoExpiry?: boolean;
  showVideoDuration?: boolean;
  onToggleLike: (postId: string) => void;
  onToggleRepost: (postId: string) => void;
  onToggleSave?: (postId: string) => void;
  onToggleFollow: (authorHandle: string) => void;
  onAddComment: (postId: string, content: string) => void;
  onHidePost: (postId: string) => void;
  onReportPost: (post: SocialPost) => void;
  onDeletePost?: (postId: string) => void;
}

function renderRichCaption(caption: string) {
  const parts = caption.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (/^#[a-zA-Z0-9_]+$/.test(part)) {
      return (
        <Link
          key={idx}
          href={`/home?q=${encodeURIComponent(part)}`}
          className="font-semibold text-[#C68400] hover:underline"
        >
          {part}
        </Link>
      );
    }
    if (/^@[a-zA-Z0-9_]+$/.test(part)) {
      const username = part.slice(1).toLowerCase();
      return (
        <Link
          key={idx}
          href={`/${encodeURIComponent(username)}/profile`}
          className="font-semibold text-sky-600 hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function PostMediaImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const networkTier = useSyncExternalStore(
    subscribeNetworkTier,
    getNetworkTier,
    getServerNetworkTier
  );
  const imageQuality = getOptimalImageQuality(networkTier);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const isOptimizable = (() => {
    try {
      const imageUrl = new URL(src, "https://jomvera.invalid");
      const supabaseHost = supabaseUrl
        ? new URL(supabaseUrl).hostname
        : null;
      return (
        imageUrl.hostname === "images.unsplash.com" ||
        imageUrl.hostname === "plus.unsplash.com" ||
        (imageUrl.hostname === supabaseHost &&
          imageUrl.pathname.startsWith("/storage/v1/object/public/"))
      );
    } catch {
      return false;
    }
  })();

  if (!isOptimizable) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        fetchPriority="low"
        className={className}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={1200}
      height={900}
      sizes="(max-width: 640px) calc(100vw - 5rem), 600px"
      quality={imageQuality}
      loading="lazy"
      unoptimized={src.toLowerCase().includes(".gif")}
      className={className}
    />
  );
}

export default function PostCard({
  post,
  isLiked,
  isReposted,
  isSaved = false,
  isFollowing,
  isOwner = false,
  showVideoExpiry = false,
  showVideoDuration = false,
  onToggleLike,
  onToggleRepost,
  onToggleSave,
  onToggleFollow,
  onAddComment,
  onHidePost,
  onReportPost,
  onDeletePost,
}: PostCardProps) {
  const router = useRouter();
  const [carouselIdx, setCarouselIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [commentStickerOpen, setCommentStickerOpen] = useState(false);
  const [pendingCommentStickerUrl, setPendingCommentStickerUrl] = useState<string | null>(null);
  const [displayedCaption, setDisplayedCaption] = useState(post.caption || "");
  const [editingPost, setEditingPost] = useState(false);
  const [editPostDraft, setEditPostDraft] = useState(post.caption || "");
  const [savingPostEdit, setSavingPostEdit] = useState(false);
  const [editPostError, setEditPostError] = useState("");

  React.useEffect(() => {
    setDisplayedCaption(post.caption || "");
    if (!editingPost) setEditPostDraft(post.caption || "");
  }, [post.caption, editingPost]);

  const handleSavePostEdit = async () => {
    if (savingPostEdit) return;
    const trimmed = editPostDraft.trim();
    setSavingPostEdit(true);
    setEditPostError("");
    try {
      const res = await fetch("/api/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: post.id, content: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setEditPostError(data.error || "Unable to update post.");
        return;
      }
      setDisplayedCaption(trimmed);
      setEditingPost(false);
    } catch {
      setEditPostError("Unable to update post. Please try again.");
    } finally {
      setSavingPostEdit(false);
    }
  };
  const [mentionPickerOpen, setMentionPickerOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionProfiles, setMentionProfiles] = useState<
    Array<{ handle: string; fullName: string; avatarUrl?: string | null }>
  >([]);
  const mentionLoadedRef = useRef(false);

  const loadMentionProfiles = useCallback(async () => {
    if (mentionLoadedRef.current) return;
    mentionLoadedRef.current = true;
    try {
      const res = await fetch("/api/profiles", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        profiles?: Array<{
          handle?: string;
          fullName?: string;
          full_name?: string;
          avatarUrl?: string | null;
          avatar_url?: string | null;
        }>;
      };
      const mapped = (data.profiles || [])
        .filter((p) => Boolean(p.handle))
        .map((p) => ({
          handle: String(p.handle),
          fullName: String(p.fullName || p.full_name || p.handle),
          avatarUrl: p.avatarUrl || p.avatar_url || null,
        }));
      setMentionProfiles(mapped);
    } catch {
      mentionLoadedRef.current = false;
    }
  }, []);

  const filteredMentionProfiles = useMemo(() => {
    const q = mentionQuery.trim().toLowerCase();
    const list = !q
      ? mentionProfiles
      : mentionProfiles.filter(
          (p) =>
            p.handle.toLowerCase().includes(q) ||
            p.fullName.toLowerCase().includes(q)
        );
    return list.slice(0, 6);
  }, [mentionProfiles, mentionQuery]);

  const handleInsertMention = (handle: string) => {
    setCommentInput((prev) => {
      if (/(^|\s)@[a-zA-Z0-9_]*$/.test(prev)) {
        return prev.replace(/(^|\s)@[a-zA-Z0-9_]*$/, `$1@${handle} `);
      }
      const needsSpace = prev.length > 0 && !/\s$/.test(prev);
      return `${prev}${needsSpace ? " " : ""}@${handle} `;
    });
    setMentionPickerOpen(false);
    setMentionQuery("");
  };
  const [localSavedOverride, setLocalSavedOverride] = useState<boolean | null>(
    null
  );
  const effectiveSaved = onToggleSave
    ? isSaved
    : (localSavedOverride ?? isSaved);

  const handleToggleSaveClick = () => {
    if (onToggleSave) {
      onToggleSave(post.id);
    } else {
      const next = !effectiveSaved;
      setLocalSavedOverride(next);
      const current = socialStore.getSavedPostIds();
      const updated = next
        ? Array.from(new Set([...current, post.id]))
        : current.filter((id) => id !== post.id);
      socialStore.saveSavedPostIds(updated);
    }
    if (!effectiveSaved) trackSponsoredEvent("engagement");
  };
  const [liveComments, setLiveComments] = useState<SocialPost["comments"] | null>(
    null
  );
  const [loadingComments, setLoadingComments] = useState(false);

  const displayedComments = useMemo(() => {
    if (!liveComments) return post.comments;
    const byId = new Map<string, SocialPost["comments"][number]>();
    for (const c of liveComments) byId.set(c.id, c);
    for (const c of post.comments) {
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    return Array.from(byId.values());
  }, [liveComments, post.comments]);

  const fetchLatestComments = useCallback(async () => {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        post.id
      )
    ) {
      return;
    }
    setLoadingComments(true);
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(post.id)}/interactions`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data: { comments?: SocialPost["comments"] } = await res.json();
      if (Array.isArray(data.comments)) {
        setLiveComments(data.comments);
      }
    } catch {
      // Keep existing comments if offline
    } finally {
      setLoadingComments(false);
    }
  }, [post.id]);

  const handleToggleCommentsDrawer = () => {
    setCommentsOpen((prev) => {
      const next = !prev;
      if (next) {
        void fetchLatestComments();
      }
      return next;
    });
  };
  const [shareOpen, setShareOpen] = useState(false);
  const [localSharesDelta, setLocalSharesDelta] = useState(0);
  const [viewsCount, setViewsCount] = useState<number>(() =>
    Math.max(0, Number(post.viewsCount || 0))
  );
  const viewTrackedRef = React.useRef(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const cardRef = React.useRef<HTMLElement>(null);
  const impressionTrackedRef = React.useRef(false);

  // Track a single view per browser session when the post card becomes visible
  React.useEffect(() => {
    if (viewTrackedRef.current || post.isSponsored) return;
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        post.id
      )
    ) {
      return;
    }
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const storageKey = "jomvera_viewed_posts_v1";
    const readViewedSet = (): Set<string> => {
      try {
        const raw = window.sessionStorage.getItem(storageKey);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr : []);
      } catch {
        return new Set();
      }
    };

    if (readViewedSet().has(post.id)) {
      viewTrackedRef.current = true;
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (viewTrackedRef.current) return;
        viewTrackedRef.current = true;
        observer.disconnect();

        try {
          const set = readViewedSet();
          set.add(post.id);
          window.sessionStorage.setItem(
            storageKey,
            JSON.stringify(Array.from(set).slice(-300))
          );
        } catch {
          // Ignore storage quota errors
        }

        void fetch(`/api/posts/${encodeURIComponent(post.id)}/interactions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "view" }),
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { viewsCount?: number } | null) => {
            if (data && typeof data.viewsCount === "number") {
              setViewsCount(data.viewsCount);
            } else {
              setViewsCount((prev) => prev + 1);
            }
          })
          .catch(() => {
            // Non-blocking view telemetry
          });
      },
      { threshold: 0.45 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [post.id, post.isSponsored]);
  const [videoMuted, setVideoMuted] = useState(true);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(
    post.media[0]?.durationSeconds || 0
  );
  const [videoPlaybackError, setVideoPlaybackError] = useState("");
  const networkTier = useSyncExternalStore(
    subscribeNetworkTier,
    getNetworkTier,
    getServerNetworkTier
  );
  const feedVideoPreload = getOptimalFeedVideoPreload(networkTier);
  const allowAutoPlay = shouldAutoPlayFeedVideo(networkTier);
  const isCardHydrated = useSyncExternalStore(
    subscribeCardHydration,
    getCardClientHydrated,
    getCardServerHydrated
  );
  const [cardRenderTime] = useState<number>(() => Date.now());
  const remainingAvailability =
    isCardHydrated &&
    showVideoExpiry &&
    isOwner &&
    (post.contentType === "short_video" || post.contentType === "long_video")
      ? formatRemainingAvailability(post.expiresAt, cardRenderTime)
      : null;

  const sponsoredCampaignId = post.isSponsored
    ? post.sponsorMeta?.campaignId
    : undefined;

  const trackSponsoredEvent = React.useCallback(
    (eventType: "impression" | "click" | "engagement") => {
      if (!sponsoredCampaignId) return;
      const payload = JSON.stringify({
        campaignId: sponsoredCampaignId,
        eventType,
      });
      try {
        if (
          eventType === "click" &&
          typeof navigator !== "undefined" &&
          typeof navigator.sendBeacon === "function"
        ) {
          const blob = new Blob([payload], { type: "application/json" });
          navigator.sendBeacon("/api/ads/track", blob);
          return;
        }
        void fetch("/api/ads/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        });
      } catch {
        // Ignore tracking failures
      }
    },
    [sponsoredCampaignId]
  );

  React.useEffect(() => {
    if (!sponsoredCampaignId || impressionTrackedRef.current) return;
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          impressionTrackedRef.current = true;
          trackSponsoredEvent("impression");
          observer.disconnect();
        }
      },
      { threshold: 0.45 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [sponsoredCampaignId, trackSponsoredEvent]);

  const postPermalinkPath = getPostPermalinkPath(post.id);
  const isImagePost =
    (post.contentType === "image" || post.contentType === "carousel") &&
    post.media.some((item) => item.type === "image");
  const isVideoPost =
    (post.contentType === "short_video" || post.contentType === "long_video") &&
    post.media.length > 0;
  const canOpenVideoPlayer = isVideoPost && post.id !== "preview";

  // X-style scroll-triggered muted autoplay for feed videos (strictly single active & visible, skipped on 2G/Data Saver)
  React.useEffect(() => {
    if (!isVideoPost || !allowAutoPlay) return;
    const video = videoRef.current;
    if (!video || typeof IntersectionObserver === "undefined") return;

    const handleViewportChange = () => {
      pauseHiddenVideos();
      if (document.hidden && !video.paused) {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (
          entry.isIntersecting &&
          entry.intersectionRatio >= 0.55 &&
          isVideoVisibleInLayout(video) &&
          !document.hidden
        ) {
          pauseAllOtherVideos(video);
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === "function") {
            playPromise.catch(() => {
              // Ignore browser autoplay restrictions silently
            });
          }
        } else if (!video.paused) {
          video.pause();
        }
      },
      { threshold: [0, 0.55, 0.85] }
    );

    observer.observe(video);
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("visibilitychange", handleViewportChange);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("visibilitychange", handleViewportChange);
      if (!video.paused) {
        video.pause();
      }
    };
  }, [allowAutoPlay, isVideoPost]);

  const formatVideoTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
  };

  const toggleFeedVideoMute = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const video = videoRef.current;
    const nextMuted = !videoMuted;
    setVideoMuted(nextMuted);
    if (video) {
      video.muted = nextMuted;
      if (!nextMuted) {
        pauseAllOtherVideos(video);
        video.volume = 1;
        if (video.paused && isVideoVisibleInLayout(video)) {
          video.play().catch(() => {});
        }
      }
    }
  };

  const openVideoPlayerPage = (e: React.MouseEvent<HTMLElement>) => {
    if (!canOpenVideoPlayer) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button")) return;
    router.push(postPermalinkPath);
  };

  const handleDownloadPost = async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      await downloadBrandedPostImage(post, { imageIndex: carouselIdx });
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2200);
    } catch (error: unknown) {
      setDownloadError(
        error instanceof Error
          ? error.message
          : "Unable to download branded image."
      );
    } finally {
      setDownloading(false);
    }
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentInput.trim();
    const stickerPart = pendingCommentStickerUrl
      ? `[sticker:${pendingCommentStickerUrl}]`
      : "";
    const composed = [trimmed, stickerPart].filter(Boolean).join("\n");
    if (!composed) return;
    onAddComment(post.id, composed);
    trackSponsoredEvent("engagement");
    setCommentInput("");
    setPendingCommentStickerUrl(null);
    setCommentStickerOpen(false);
  };

  const isOpportunityPost = useMemo(() => {
    const detected = detectPostCategory(post);
    return (
      detected.id === "opportunity" ||
      /scholarship|grant|fellowship|internship|deadline|apply:/i.test(
        displayedCaption
      )
    );
  }, [post, displayedCaption]);

  const { leadLine, bodyRest } = useMemo(() => {
    const trimmed = displayedCaption.trim();
    if (!trimmed) return { leadLine: "", bodyRest: "" };
    const newlineIdx = trimmed.indexOf("\n");
    if (newlineIdx !== -1) {
      const first = trimmed.slice(0, newlineIdx).trim();
      const rest = trimmed.slice(newlineIdx + 1).trim();
      if (first.length > 0 && first.length <= 120 && rest.length > 0) {
        return { leadLine: first, bodyRest: rest };
      }
    }
    return { leadLine: "", bodyRest: trimmed };
  }, [displayedCaption]);

  return (
    <article
      ref={cardRef}
      className={`group relative flex h-full flex-col overflow-hidden rounded-3xl border bg-white transition duration-200 ${
        post.isSponsored
          ? "jomvera-sponsored-post border-amber-300/80 shadow-[0_6px_22px_-16px_rgba(229,160,13,0.28)]"
          : isOpportunityPost
            ? "border-neutral-200/95 shadow-[0_4px_18px_-14px_rgba(10,10,13,0.14)] hover:border-[#FCBC0C]/70"
            : "border-neutral-200/85 shadow-[0_3px_14px_-12px_rgba(10,10,13,0.12)] hover:border-neutral-300"
      }`}
    >
      {/* Clean subtle gold top accent line on Opportunity & Sponsored board cards */}
      {(post.isSponsored || isOpportunityPost) && (
        <span
          aria-hidden="true"
          className="pointer-events-none block h-1 w-full bg-[#FCBC0C]"
        />
      )}

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        {post.isSponsored && (
          <div className="jomvera-sponsored-banner mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/75 px-3 py-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
              <span className="rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                Sponsored
              </span>
              <Megaphone className="h-3.5 w-3.5 text-[#E5A00D]" />
            </span>
            {post.sponsorMeta && post.sponsorMeta.targetCampuses.length > 0 && (
              <span className="max-w-full truncate font-semibold text-amber-800">
                {post.sponsorMeta.targetCampuses.join(", ")}
              </span>
            )}
          </div>
        )}

        {/* Single Clean Header Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={`/${encodeURIComponent(post.authorHandle)}/profile`}
              className="shrink-0 rounded-full ring-2 ring-[#FCBC0C]/35 transition hover:ring-[#FCBC0C]"
            >
              <UserAvatar
                src={post.authorAvatar}
                name={post.authorName}
                handle={post.authorHandle}
                shape={post.authorBadge === "Business" ? "business" : "circle"}
                className="h-10 w-10"
              />
            </Link>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1">
                <Link
                  href={`/${encodeURIComponent(post.authorHandle)}/profile`}
                  className="truncate text-[13.5px] font-black tracking-[-0.01em] text-neutral-950 hover:underline"
                >
                  {post.authorName}
                </Link>

                {post.authorBadge && (
                  <VerifiedTick
                    variant={
                      post.authorBadge === "Business" ? "business" : "creator"
                    }
                    className="h-[17px] w-[17px]"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[11px] font-semibold text-neutral-500">
                <span className="truncate">@{post.authorHandle}</span>
                {post.authorCampus && (
                  <>
                    <span>·</span>
                    <span className="truncate">{post.authorCampus}</span>
                  </>
                )}
                <span>·</span>
                <Link
                  href={postPermalinkPath}
                  className="hover:text-neutral-900 hover:underline"
                >
                  {post.timestampLabel}
                </Link>
                {post.audience === "followers" && (
                  <span className="ml-1 inline-flex items-center rounded-full border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 text-[9.5px] font-bold text-neutral-600">
                    Followers
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!post.isSponsored && !isOwner && (
              <button
                type="button"
                onClick={() => onToggleFollow(post.authorHandle)}
                className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[11px] font-extrabold transition ${
                  isFollowing
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border border-neutral-200 bg-[#FAFAF8] text-neutral-900 hover:border-[#FCBC0C] hover:bg-amber-50"
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="h-3 w-3" />
                    <span className="hidden sm:inline">Connected</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3 w-3" />
                    <span>Connect</span>
                  </>
                )}
              </button>
            )}
            {/* More-Options Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="More options"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200/70 bg-[#FAFAF8] text-neutral-500 transition hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-900"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 z-20 mt-1 w-48 rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-xl">
                  {!isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        onToggleFollow(post.authorHandle);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                    >
                      {isFollowing ? (
                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {isFollowing ? "Unfollow" : "Follow"} @{post.authorHandle}
                      </span>
                    </button>
                  )}

                  <Link
                    href={postPermalinkPath}
                    onClick={() => setMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Open post page</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void handleDownloadPost();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>
                      {isImagePost ? "Download image" : "Download post card"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onHidePost(post.id);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                  >
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>Hide this post</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onReportPost(post);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Report content</span>
                  </button>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditPostDraft(displayedCaption);
                        setEditPostError("");
                        setEditingPost(true);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-neutral-800 hover:bg-neutral-100"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit post</span>
                    </button>
                  )}

                  {isOwner && onDeletePost && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePost(post.id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>
                        {post.contentType === "short_video" ||
                        post.contentType === "long_video"
                          ? "Delete video now"
                          : "Delete post"}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

          {/* Full-Width Caption with inline edit for post owner */}
          {editingPost ? (
            <div className="mt-2.5 space-y-2 rounded-2xl border border-amber-300/80 bg-[#FAFAF8] p-3">
              <textarea
                rows={3}
                value={editPostDraft}
                onChange={(e) => setEditPostDraft(e.target.value)}
                maxLength={2000}
                placeholder="Update your post..."
                className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-950 outline-none focus:border-neutral-950"
              />
              {editPostError && (
                <p role="alert" className="text-[11px] font-bold text-rose-600">
                  {editPostError}
                </p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingPostEdit}
                  onClick={() => {
                    setEditingPost(false);
                    setEditPostDraft(displayedCaption);
                    setEditPostError("");
                  }}
                  className="cursor-pointer rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingPostEdit}
                  onClick={() => void handleSavePostEdit()}
                  className="cursor-pointer rounded-full bg-[#FCBC0C] px-4 py-1.5 text-xs font-black text-neutral-950 hover:bg-[#e5aa06] disabled:opacity-60"
                >
                  {savingPostEdit ? "Saving..." : "Save"}
                </button>
              </div>
            </div>
          ) : (
            displayedCaption && (
              <div
                onClick={canOpenVideoPlayer ? openVideoPlayerPage : undefined}
                className={`mt-3 space-y-1.5 ${
                  canOpenVideoPlayer ? "cursor-pointer" : ""
                }`}
              >
                {leadLine && (
                  <p className="text-[15.5px] font-extrabold leading-snug tracking-[-0.015em] text-neutral-950 sm:text-[16px]">
                    {renderRichCaption(leadLine)}
                  </p>
                )}
                <p
                  className={`whitespace-pre-line leading-[1.58] ${
                    leadLine
                      ? "text-[13.5px] text-neutral-600 sm:text-[14px]"
                      : "text-[14.5px] text-neutral-800"
                  }`}
                >
                  {renderRichCaption(bodyRest)}
                </p>
              </div>
            )
          )}

          {/* Media: Image / Photo Carousel / Short Video / Long Video */}
          {post.media.length > 0 && (
            <div className="mt-2 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950">
              {post.contentType === "image" && (
                <Link
                  href={`${postPermalinkPath}/image?i=0`}
                  aria-label={`View image by ${post.authorName}`}
                  className="block cursor-pointer"
                >
                  <PostMediaImage
                    src={post.media[0].url}
                    alt={post.media[0].alt || "Post media"}
                    className="max-h-96 w-full object-cover"
                  />
                </Link>
              )}

              {post.contentType === "carousel" && (
                <div className="relative">
                  <Link
                    href={`${postPermalinkPath}/image?i=${carouselIdx}`}
                    aria-label={`View image ${carouselIdx + 1} of ${post.media.length} by ${post.authorName}`}
                    className="block cursor-pointer"
                  >
                    <PostMediaImage
                      src={post.media[carouselIdx]?.url || post.media[0].url}
                      alt={post.media[carouselIdx]?.alt || "Carousel slide"}
                      className="max-h-96 w-full object-cover"
                    />
                  </Link>
                  <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-neutral-950/75 px-2.5 py-1 text-[11px] font-bold tabular-nums text-white">
                    {carouselIdx + 1} / {post.media.length}
                  </span>

                  {post.media.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCarouselIdx((prev) =>
                            prev === 0 ? post.media.length - 1 : prev - 1
                          );
                        }}
                        aria-label="Previous image"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-neutral-950/70 p-1.5 text-white hover:bg-neutral-950"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCarouselIdx((prev) =>
                            prev === post.media.length - 1 ? 0 : prev + 1
                          );
                        }}
                        aria-label="Next image"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-neutral-950/70 p-1.5 text-white hover:bg-neutral-950"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              )}

              {(post.contentType === "short_video" ||
                post.contentType === "long_video") && (
                <div
                  role={canOpenVideoPlayer ? "button" : undefined}
                  tabIndex={canOpenVideoPlayer ? 0 : undefined}
                  aria-label={
                    canOpenVideoPlayer
                      ? `Open video player for ${post.authorName}'s post`
                      : undefined
                  }
                  onClick={canOpenVideoPlayer ? openVideoPlayerPage : undefined}
                  onKeyDown={
                    canOpenVideoPlayer
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(postPermalinkPath);
                          }
                        }
                      : undefined
                  }
                  className={`relative ${canOpenVideoPlayer ? "cursor-pointer" : ""}`}
                >
                  <video
                    ref={videoRef}
                    src={post.media[0].url}
                    poster={post.media[0].thumbnailUrl}
                    muted={videoMuted}
                    loop
                    playsInline
                    preload={feedVideoPreload}
                    aria-label={`Video post by ${post.authorName}`}
                    onPlay={(e) => {
                      pauseAllOtherVideos(e.currentTarget);
                      setVideoPlaybackError("");
                    }}
                    onLoadedMetadata={(e) => {
                      const dur = e.currentTarget.duration;
                      if (Number.isFinite(dur) && dur > 0) {
                        setVideoDuration(dur);
                      }
                    }}
                    onTimeUpdate={(e) =>
                      setVideoCurrentTime(e.currentTarget.currentTime)
                    }
                    onError={() =>
                      setVideoPlaybackError(
                        "This video could not load. Check your connection or try again."
                      )
                    }
                    className="max-h-[28rem] w-full bg-black object-contain"
                  />

                  {/* Sound / Mute button at the upper-left hand side (X-style autoplay control) */}
                  <button
                    type="button"
                    onClick={toggleFeedVideoMute}
                    aria-label={videoMuted ? "Unmute video" : "Mute video"}
                    title={videoMuted ? "Unmute" : "Mute"}
                    className="absolute left-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-950/75 text-[#FCBC0C] shadow-md backdrop-blur-xs transition hover:scale-105 hover:bg-neutral-950"
                  >
                    {videoMuted ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>

                  {videoPlaybackError && (
                    <p
                      role="alert"
                      className="absolute bottom-12 left-3 right-3 z-10 rounded-lg bg-neutral-950/90 px-3 py-2 text-center text-xs text-white"
                    >
                      {videoPlaybackError}
                    </p>
                  )}

                  {showVideoDuration &&
                    isOwner &&
                    (videoDuration > 0 || videoCurrentTime > 0) && (
                    <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-neutral-950/80 px-2.5 py-1 text-[10px] font-extrabold tabular-nums text-[#FCBC0C] backdrop-blur-xs">
                      <Play className="h-3 w-3 fill-[#FCBC0C]" />
                      <span>
                        {videoDuration > 0
                          ? `${formatVideoTime(videoCurrentTime)} / ${formatVideoTime(videoDuration)}`
                          : formatVideoTime(videoCurrentTime)}
                      </span>
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Owner-only Video Availability & Delete Bar (shown on the creator's post/profile page, never on Home feed) */}
          {showVideoExpiry &&
            isOwner &&
            (post.contentType === "short_video" ||
              post.contentType === "long_video") &&
            remainingAvailability && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-900/15 bg-white px-3 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-1 text-[10px] font-extrabold text-neutral-950">
                  <Clock className="h-3 w-3 text-neutral-950" />
                  <span>{remainingAvailability.hoursRemainingLabel}</span>
                </span>
                {onDeletePost && (
                  <button
                    type="button"
                    onClick={() => onDeletePost(post.id)}
                    className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1 text-[10px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
                  >
                    <Trash2 className="h-3 w-3 text-[#FCBC0C]" />
                    <span>Delete video</span>
                  </button>
                )}
              </div>
            )}

          {/* Sponsored Campaign Call-to-Action (Website, WhatsApp, or Contact Link) */}
          {post.isSponsored && post.sponsorMeta && (
            /^(https?:\/\/|mailto:|tel:)/i.test(post.sponsorMeta.ctaHref) ? (
              <a
                href={post.sponsorMeta.ctaHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackSponsoredEvent("click")}
                className="mt-3 flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:border-[#E5A00D]"
              >
                <span>{post.sponsorMeta.ctaLabel}</span>
                <ArrowUpRight className="h-4 w-4 text-[#E5A00D]" />
              </a>
            ) : (
              <Link
                href={post.sponsorMeta.ctaHref}
                onClick={() => trackSponsoredEvent("click")}
                className="mt-3 flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:border-[#E5A00D]"
              >
                <span>{post.sponsorMeta.ctaLabel}</span>
                <ArrowUpRight className="h-4 w-4 text-[#E5A00D]" />
              </Link>
            )
          )}

          {/* Clean Opportunity Board Action Bar (calm, readable, purpose-first) */}
          <div className="mt-auto pt-3.5 border-t border-neutral-100 flex w-full items-center justify-between gap-2 text-xs font-bold text-neutral-600">
            <div className="flex flex-1 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              aria-pressed={effectiveSaved}
              onClick={handleToggleSaveClick}
              aria-label={effectiveSaved ? "Remove from saved" : "Save post"}
              title={effectiveSaved ? "Saved to profile" : "Save"}
              className={`jomvera-action-btn jomvera-btn-save inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
                effectiveSaved
                  ? "is-active border-amber-300 bg-amber-50 text-[#A36D00]"
                  : "border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-[#FCBC0C] hover:bg-amber-50/60"
              }`}
            >
              <Bookmark className="h-3.5 w-3.5 shrink-0" />
              <span>{effectiveSaved ? "Saved" : "Save"}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleCommentsDrawer}
              aria-expanded={commentsOpen}
              aria-label={`Comments, ${Math.max(post.commentsCount || 0, displayedComments.length)} comments`}
              title={commentsOpen ? "Hide comments" : "View comments"}
              className={`jomvera-action-btn jomvera-btn-comment inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1.5 text-[11px] font-bold text-neutral-700 transition hover:border-neutral-300 ${
                commentsOpen ? "is-active" : ""
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">
                {Math.max(post.commentsCount || 0, displayedComments.length)}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={isLiked}
              aria-label={`Like post, ${post.likesCount} likes`}
              title={isLiked ? "Unlike" : "Like"}
              onClick={() => {
                onToggleLike(post.id);
                if (!isLiked) trackSponsoredEvent("engagement");
              }}
              className={`jomvera-action-btn jomvera-btn-like inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition hover:bg-neutral-100 ${
                isLiked ? "is-active" : ""
              }`}
            >
              <Heart className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">{post.likesCount}</span>
            </button>

            <button
              type="button"
              aria-pressed={isReposted}
              onClick={() => {
                onToggleRepost(post.id);
                if (!isReposted) trackSponsoredEvent("engagement");
              }}
              aria-label={`Repost, ${post.repostsCount} reposts`}
              title={isReposted ? "Undo repost" : "Repost"}
              className={`jomvera-action-btn jomvera-btn-repost hidden cursor-pointer items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition hover:bg-neutral-100 sm:inline-flex ${
                isReposted ? "is-active" : ""
              }`}
            >
              <Repeat2 className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">{post.repostsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share post"
              title="Share"
              className="jomvera-action-btn jomvera-btn-share inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-bold transition hover:bg-neutral-100"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden tabular-nums sm:inline">
                {post.sharesCount + localSharesDelta}
              </span>
            </button>

            <button
              type="button"
              onClick={() => router.push(postPermalinkPath)}
              aria-label={`${viewsCount} ${viewsCount === 1 ? "view" : "views"}`}
              title={`${viewsCount.toLocaleString()} ${viewsCount === 1 ? "view" : "views"}`}
              className="hidden cursor-pointer items-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold text-neutral-400 transition hover:text-neutral-700 md:inline-flex"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span className="tabular-nums">
                {viewsCount >= 1000
                  ? `${(viewsCount / 1000).toFixed(viewsCount >= 10000 ? 0 : 1)}K`
                  : viewsCount}
              </span>
            </button>
            </div>
            {!post.isSponsored && !isOwner && (
              <Link
                href={`/messages?to=${encodeURIComponent(post.authorHandle)}`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
              >
                <Send className="h-3 w-3" />
                <span>Message</span>
              </Link>
            )}
          </div>

          {downloadError && (
            <p
              role="alert"
              className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-800"
            >
              {downloadError}
            </p>
          )}

      {/* Redesigned Inline Comments Drawer — full-width inside the Jomvera card */}
      {commentsOpen && (
        <div className="jomvera-comments-panel mt-3 overflow-hidden rounded-2xl border border-neutral-200/90 bg-[#FAFAF8] shadow-[0_8px_24px_-16px_rgba(0,0,0,0.14)]">
          {/* Comment Section Header */}
          <div className="flex items-center justify-between gap-2 border-b border-neutral-200/75 px-3.5 py-2.5 sm:px-4">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-sky-500/12 text-sky-600">
                <MessageCircle className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-extrabold tracking-tight text-neutral-900">
                Comments
              </span>
              <span className="rounded-full bg-neutral-200/80 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-neutral-700">
                {Math.max(post.commentsCount || 0, displayedComments.length)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCommentsOpen(false)}
              aria-label="Close comments"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-200/70 hover:text-neutral-900 active:scale-95"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Comment Thread List */}
          <div className="max-h-[360px] space-y-2.5 overflow-y-auto p-3 sm:p-3.5">
            {loadingComments && displayedComments.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs font-medium text-neutral-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C98E00]" />
                <span>Loading comments...</span>
              </div>
            ) : displayedComments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-neutral-200 bg-white/70 px-4 py-5 text-center">
                <MessageCircle className="mx-auto h-5 w-5 text-neutral-300" />
                <p className="mt-1.5 text-xs font-bold text-neutral-700">
                  No comments yet
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Be the first to share your thoughts on this post.
                </p>
              </div>
            ) : (
              displayedComments.map((c) => (
                <CommentThreadItem
                  key={c.id}
                  comment={c}
                  postId={post.id}
                  onReply={async (replyContent) => {
                    await onAddComment(post.id, replyContent);
                    void fetchLatestComments();
                  }}
                />
              ))
            )}
          </div>

          {/* Comment Composer */}
          <form
            onSubmit={(e) => {
              handleSubmitComment(e);
              window.setTimeout(() => {
                void fetchLatestComments();
              }, 600);
            }}
            className="border-t border-neutral-200/75 px-3 py-2.5 sm:px-3.5"
          >
            <CommentStickerPicker
              compact
              isOpen={commentStickerOpen}
              onClose={() => setCommentStickerOpen(false)}
              onPickEmoji={(emoji) => {
                setCommentInput((prev) => `${prev}${emoji}`);
              }}
              onStickerUploaded={(url) => {
                setPendingCommentStickerUrl(url);
              }}
            />

            {pendingCommentStickerUrl && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-2">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={pendingCommentStickerUrl}
                    alt="Sticker preview"
                    className="h-12 w-12 rounded-xl bg-white object-contain p-0.5"
                  />
                  <span className="text-[11px] font-bold text-neutral-700">
                    Sticker attached
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingCommentStickerUrl(null)}
                  aria-label="Remove attached sticker"
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-white text-neutral-500 hover:text-rose-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {mentionPickerOpen && filteredMentionProfiles.length > 0 && (
              <div className="mb-2 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-lg">
                <div className="flex items-center justify-between border-b border-neutral-100 px-3 py-1.5">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                    Tag someone in comment
                  </span>
                  <button
                    type="button"
                    onClick={() => setMentionPickerOpen(false)}
                    aria-label="Close mention list"
                    className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="max-h-44 divide-y divide-neutral-100 overflow-y-auto">
                  {filteredMentionProfiles.map((person) => (
                    <button
                      key={person.handle}
                      type="button"
                      onClick={() => handleInsertMention(person.handle)}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left transition hover:bg-amber-50/80"
                    >
                      <UserAvatar
                        src={person.avatarUrl || ""}
                        name={person.fullName}
                        handle={person.handle}
                        className="h-7 w-7 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-extrabold text-neutral-950">
                          {person.fullName}
                        </p>
                        <p className="truncate text-[10.5px] font-semibold text-neutral-500">
                          @{person.handle}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="jomvera-comment-composer flex items-center gap-1 rounded-full border border-neutral-200 bg-white py-1 pl-2 pr-1 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setMentionPickerOpen(false);
                  setCommentStickerOpen((prev) => !prev);
                }}
                aria-label="Add sticker"
                title="Jomvera Stickers & Create Sticker"
                className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
                  commentStickerOpen || pendingCommentStickerUrl
                    ? "bg-amber-100 text-[#A36D00]"
                    : "text-neutral-500 hover:bg-amber-50 hover:text-[#C98E00]"
                }`}
              >
                <SmilePlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCommentStickerOpen(false);
                  setMentionPickerOpen((prev) => !prev);
                  void loadMentionProfiles();
                }}
                aria-label="Tag someone"
                title="Tag / @mention a user"
                className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-xs font-black transition ${
                  mentionPickerOpen
                    ? "bg-amber-100 text-[#A36D00]"
                    : "text-neutral-500 hover:bg-amber-50 hover:text-[#C98E00]"
                }`}
              >
                @
              </button>
              <input
                type="text"
                value={commentInput}
                onChange={(e) => {
                  const val = e.target.value;
                  setCommentInput(val);
                  const match = val.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
                  if (match) {
                    setMentionQuery(match[1] || "");
                    setMentionPickerOpen(true);
                    void loadMentionProfiles();
                  } else if (mentionPickerOpen && !val.includes("@")) {
                    setMentionPickerOpen(false);
                    setMentionQuery("");
                  }
                }}
                placeholder="Add a comment, @tag, or sticker..."
                className="min-w-0 flex-1 bg-transparent py-1 text-xs text-neutral-900 placeholder:text-neutral-400 outline-none"
              />
              <button
                type="submit"
                disabled={!commentInput.trim() && !pendingCommentStickerUrl}
                aria-label="Send comment"
                className="jomvera-comment-send inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
      </div>

      <SharePostModal
        post={post}
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        imageIndex={carouselIdx}
        onShared={() => {
          setLocalSharesDelta((prev) => prev + 1);
          trackSponsoredEvent("engagement");
        }}
      />
    </article>
  );
}
