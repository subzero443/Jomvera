"use client";

import React, { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { SocialPost } from "@/lib/jomvera-social";
import SharePostModal from "@/components/jomvera/SharePostModal";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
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
  ChevronRight,
  Flag,
  EyeOff,
  UserPlus,
  UserCheck,
  Trash2,
  Send,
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
  isFollowing,
  isOwner = false,
  showVideoExpiry = false,
  showVideoDuration = false,
  onToggleLike,
  onToggleRepost,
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
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const cardRef = React.useRef<HTMLElement>(null);
  const impressionTrackedRef = React.useRef(false);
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
    if (!commentInput.trim()) return;
    onAddComment(post.id, commentInput.trim());
    trackSponsoredEvent("engagement");
    setCommentInput("");
  };

  return (
    <article
      ref={cardRef}
      className={`border-b border-neutral-200/80 px-4 py-4 transition sm:px-6 ${
        post.isSponsored
          ? "jomvera-sponsored-post bg-amber-50/30 hover:bg-amber-50/50"
          : "bg-white hover:bg-neutral-50/40"
      }`}
    >
      {post.isSponsored && (
        <div className="jomvera-sponsored-banner mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
            <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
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
      <div className="flex gap-3">
        <Link
          href={`/${encodeURIComponent(post.authorHandle)}/profile`}
          className="shrink-0"
        >
          <UserAvatar
            src={post.authorAvatar}
            name={post.authorName}
            handle={post.authorHandle}
            shape={post.authorBadge === "Business" ? "business" : "circle"}
            className="h-11 w-11"
          />
        </Link>

        <div className="min-w-0 flex-1">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={`/${encodeURIComponent(post.authorHandle)}/profile`}
                  className="truncate text-sm font-extrabold text-neutral-950 hover:underline"
                >
                  {post.authorName}
                </Link>

                {post.authorBadge && (
                  <VerifiedTick
                    variant={
                      post.authorBadge === "Business" ? "business" : "creator"
                    }
                    className="h-[18px] w-[18px]"
                  />
                )}

                <span className="text-xs text-neutral-400">
                  @{post.authorHandle} ·{" "}
                  <Link
                    href={postPermalinkPath}
                    className="hover:text-neutral-700 hover:underline"
                  >
                    {post.timestampLabel}
                  </Link>
                </span>
              </div>

              {post.authorCampus && (
                <p className="text-[11px] font-medium text-neutral-500">
                  {post.authorCampus} ·{" "}
                  <span className="capitalize">{post.pillar}</span>
                </p>
              )}
            </div>

            {/* More-Options Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="More options"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900"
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

          {/* Caption with clickable hashtags & mentions (clicking opens Video Player for video posts) */}
          {post.caption && (
            <p
              onClick={canOpenVideoPlayer ? openVideoPlayerPage : undefined}
              className={`mt-2 whitespace-pre-line text-sm leading-relaxed text-neutral-900 ${
                canOpenVideoPlayer ? "cursor-pointer" : ""
              }`}
            >
              {renderRichCaption(post.caption)}
            </p>
          )}

          {/* Media: Image / Photo Carousel / Short Video / Long Video */}
          {post.media.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950">
              {post.contentType === "image" && (
                <PostMediaImage
                  src={post.media[0].url}
                  alt={post.media[0].alt || "Post media"}
                  className="max-h-96 w-full object-cover"
                />
              )}

              {post.contentType === "carousel" && (
                <div className="relative">
                  <PostMediaImage
                    src={post.media[carouselIdx]?.url || post.media[0].url}
                    alt={post.media[carouselIdx]?.alt || "Carousel slide"}
                    className="max-h-96 w-full object-cover"
                  />
                  <span className="absolute right-3 top-3 rounded-full bg-neutral-950/75 px-2.5 py-1 text-[11px] font-bold text-white">
                    {carouselIdx + 1} / {post.media.length}
                  </span>

                  {post.media.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setCarouselIdx((prev) =>
                            prev === 0 ? post.media.length - 1 : prev - 1
                          )
                        }
                        aria-label="Previous image"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-neutral-950/70 p-1.5 text-white hover:bg-neutral-950"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCarouselIdx((prev) =>
                            prev === post.media.length - 1 ? 0 : prev + 1
                          )
                        }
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

          {/* Action Bar: Like, Comment, Repost, Download, Share */}
          <div className="mt-3 flex max-w-xl items-center justify-between text-xs font-semibold text-neutral-500">
            <button
              type="button"
              aria-label={`Like post, ${post.likesCount} likes`}
              onClick={() => {
                onToggleLike(post.id);
                if (!isLiked) trackSponsoredEvent("engagement");
              }}
              className={`jomvera-action-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-0.5 py-1 transition sm:flex-initial sm:gap-1.5 sm:px-2 ${
                isLiked
                  ? "bg-[#F5B800]/18 text-[#C98E00] hover:bg-[#F5B800]/28"
                  : "hover:bg-[#F5B800]/18 hover:text-[#C98E00]"
              }`}
            >
              <Heart
                className={`h-4 w-4 ${
                  isLiked ? "fill-[#F5B800] text-[#C98E00]" : ""
                }`}
              />
              <span>{post.likesCount}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleCommentsDrawer}
              aria-expanded={commentsOpen}
              className="jomvera-action-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-0.5 py-1 transition hover:bg-[#F5B800]/18 hover:text-[#C98E00] sm:flex-initial sm:gap-1.5 sm:px-2"
            >
              <MessageCircle className="h-4 w-4" />
              <span>
                {Math.max(post.commentsCount || 0, displayedComments.length)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onToggleRepost(post.id);
                if (!isReposted) trackSponsoredEvent("engagement");
              }}
              aria-label={`Repost, ${post.repostsCount} reposts`}
              className={`jomvera-action-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-0.5 py-1 transition sm:flex-initial sm:gap-1.5 sm:px-2 ${
                isReposted
                  ? "bg-[#F5B800]/18 text-[#C98E00] hover:bg-[#F5B800]/28"
                  : "hover:bg-[#F5B800]/18 hover:text-[#C98E00]"
              }`}
            >
              <Repeat2 className="h-4 w-4" />
              <span>{post.repostsCount}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadPost()}
              disabled={downloading}
              aria-label={
                isImagePost
                  ? "Download branded image"
                  : "Download branded post card"
              }
              title={
                isImagePost
                  ? "Download with Jomvera watermark"
                  : "Download as branded Jomvera card"
              }
              className={`jomvera-action-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-0.5 py-1 transition sm:flex-initial sm:gap-1.5 sm:px-2 ${
                downloaded
                  ? "bg-[#F5B800]/22 text-[#C98E00]"
                  : "hover:bg-[#F5B800]/18 hover:text-[#C98E00]"
              } disabled:opacity-50`}
            >
              {downloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : downloaded ? (
                <Check className="h-4 w-4 text-[#C98E00]" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">
                {downloading ? "Saving" : downloaded ? "Saved" : "Download"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShareOpen(true)}
              aria-label="Share post"
              className="jomvera-action-btn inline-flex min-w-0 flex-1 cursor-pointer items-center justify-center gap-1 rounded-full px-0.5 py-1 transition hover:bg-[#F5B800]/18 hover:text-[#C98E00] sm:flex-initial sm:gap-1.5 sm:px-2"
            >
              <Share2 className="h-4 w-4" />
              <span>{post.sharesCount + localSharesDelta}</span>
            </button>
          </div>

          {downloadError && (
            <p
              role="alert"
              className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-800"
            >
              {downloadError}
            </p>
          )}
        </div>
      </div>

      {/* Inline Comments Drawer — full-width on mobile, aligned with post column on desktop */}
      {commentsOpen && (
        <div className="mt-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-2.5 sm:ml-14 sm:p-3.5">
          <div className="space-y-2.5">
            {loadingComments && displayedComments.length === 0 ? (
              <p className="text-xs text-neutral-500">Loading comments...</p>
            ) : displayedComments.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No comments yet. Start the conversation!
              </p>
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

          <form
            onSubmit={(e) => {
              handleSubmitComment(e);
              window.setTimeout(() => {
                void fetchLatestComments();
              }, 600);
            }}
            className="mt-3 flex items-center gap-2"
          >
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Write a comment..."
              className="min-w-0 flex-1 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs text-neutral-900 outline-none focus:border-neutral-950"
            />
            <button
              type="submit"
              aria-label="Send comment"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C]"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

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
