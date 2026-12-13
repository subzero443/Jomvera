"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import SharePostModal from "@/components/jomvera/SharePostModal";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { PostCommentItem, SocialPost } from "@/lib/jomvera-social";
import { socialStore } from "@/lib/jomvera-store";
import { PublicPostViewerContext } from "@/lib/posts/public-post";
import {
  formatRemainingAvailability,
  isPostExpired,
  RemainingAvailabilityInfo,
} from "@/lib/media/video-expiry-helpers";
import {
  isVideoVisibleInLayout,
  pauseAllOtherVideos,
  pauseHiddenVideos,
} from "@/lib/media/active-video-manager";
import {
  ArrowLeft,
  Bookmark,
  Captions,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  EyeOff,
  Gauge,
  Heart,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  Pause,
  PictureInPicture2,
  Play,
  Repeat2,
  RotateCcw,
  RotateCw,
  Send,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const PLAYBACK_RATES = [1, 1.25, 1.5, 2, 0.75] as const;

interface VideoPlayerViewProps {
  post: SocialPost;
  viewer: PublicPostViewerContext;
  homeHref: string;
  loginHref: string;
  isLiked: boolean;
  isReposted: boolean;
  isFollowing: boolean;
  authPrompt: string;
  actionError: string;
  commentInput: string;
  commentSubmitting: boolean;
  deletingPost: boolean;
  remainingAvailability: RemainingAvailabilityInfo | null;
  onCommentInputChange: (val: string) => void;
  onToggleLike: () => Promise<void>;
  onToggleRepost: () => Promise<void>;
  onToggleFollow: () => Promise<void>;
  onAddComment: (e: React.FormEvent) => Promise<void>;
  onReplyComment: (replyText: string) => Promise<void>;
  requireAuthForAction: (actionLabel: string) => boolean;
  onOpenShare: () => void;
  onDeleteOwnPost: () => Promise<void>;
}

interface RawVideoFeedRow {
  id: string;
  author_id: string;
  pillar?: SocialPost["pillar"];
  content_type: SocialPost["contentType"];
  content: string;
  media_items?: SocialPost["media"];
  media_url?: string | null;
  hashtags?: string[];
  mentions?: string[];
  likes_count?: number;
  comments_count?: number;
  reposts_count?: number;
  shares_count?: number;
  is_sponsored?: boolean;
  created_at: string;
  deleted_at?: string | null;
  expires_at?: string | null;
  expired_at?: string | null;
  storage_provider?: SocialPost["storageProvider"];
  storage_path?: string | null;
  deletion_status?: SocialPost["deletionStatus"];
  author?: {
    full_name?: string | null;
    handle?: string | null;
    avatar_url?: string | null;
    is_verified?: boolean | null;
    subscription_tier?: string | null;
    campus?: string | null;
    is_private?: boolean | null;
  } | null;
}

function mapVideoFeedRow(row: RawVideoFeedRow): SocialPost | null {
  const mediaList =
    Array.isArray(row.media_items) && row.media_items.length > 0
      ? row.media_items
      : row.media_url
        ? [{ id: `vid-${row.id}`, type: "video" as const, url: row.media_url }]
        : [];
  if (mediaList.length === 0) return null;

  const ageMinutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.created_at).getTime()) / 60000)
  );
  const timestampLabel =
    ageMinutes < 1
      ? "Just now"
      : ageMinutes < 60
        ? `${ageMinutes}m`
        : ageMinutes < 1440
          ? `${Math.floor(ageMinutes / 60)}h`
          : `${Math.floor(ageMinutes / 1440)}d`;

  const authorHandle = row.author?.handle || "member";
  return {
    id: row.id,
    authorId: row.author_id,
    authorName: row.author?.full_name || authorHandle,
    authorHandle,
    authorAvatar: row.author?.avatar_url || "",
    authorBadge: row.author?.is_verified
      ? row.author.subscription_tier === "BUSINESS"
        ? "Business"
        : "Verified"
      : null,
    authorCampus: row.author?.campus || undefined,
    isPrivateAuthor: Boolean(row.author?.is_private),
    isSponsored: Boolean(row.is_sponsored),
    pillar: row.pillar || "entertainment",
    contentType: row.content_type,
    caption: row.content || "",
    hashtags: row.hashtags || [],
    mentions: row.mentions || [],
    media: mediaList,
    likesCount: row.likes_count || 0,
    commentsCount: row.comments_count || 0,
    repostsCount: row.reposts_count || 0,
    sharesCount: row.shares_count || 0,
    createdAtIso: row.created_at,
    timestampLabel,
    deletedAt: row.deleted_at ?? null,
    expiresAt: row.expires_at ?? null,
    expiredAt: row.expired_at ?? null,
    storageProvider: row.storage_provider ?? null,
    storagePath: row.storage_path ?? null,
    deletionStatus: row.deletion_status ?? "active",
    comments: [],
  };
}

function renderCaption(caption: string) {
  const parts = caption.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (/^#[a-zA-Z0-9_]+$/.test(part)) {
      return (
        <Link
          key={idx}
          href={`/home?q=${encodeURIComponent(part)}`}
          onClick={(e) => e.stopPropagation()}
          className="font-bold text-[#FEF08A] hover:underline"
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
          onClick={(e) => e.stopPropagation()}
          className="font-bold text-sky-300 hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface VideoSlideProps {
  slidePost: SocialPost;
  isPrimary: boolean;
  isActive: boolean;
  isMuted: boolean;
  showCaptions: boolean;
  playbackRate: number;
  cleanMode: boolean;
  isOwner: boolean;
  isLiked: boolean;
  isReposted: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  deletingPost: boolean;
  remainingAvailability: RemainingAvailabilityInfo | null;
  onToggleMute: () => void;
  onToggleCaptions: () => void;
  onCyclePlaybackRate: () => void;
  onToggleCleanMode: () => void;
  onToggleLike: () => void;
  onToggleRepost: () => void;
  onToggleSave: () => void;
  onToggleFollow: () => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onDeleteOwnPost?: () => void;
}

function VideoSlideCard({
  slidePost,
  isActive,
  isMuted,
  showCaptions,
  playbackRate,
  cleanMode,
  isOwner,
  isLiked,
  isReposted,
  isSaved,
  isFollowing,
  deletingPost,
  remainingAvailability,
  onToggleMute,
  onToggleCaptions,
  onCyclePlaybackRate,
  onToggleCleanMode,
  onToggleLike,
  onToggleRepost,
  onToggleSave,
  onToggleFollow,
  onOpenComments,
  onOpenShare,
  onDeleteOwnPost,
}: VideoSlideProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const tapTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [duration, setDuration] = useState(
    slidePost.media[0]?.durationSeconds || 0
  );
  const [playbackError, setPlaybackError] = useState("");
  const [heartBurst, setHeartBurst] = useState(false);
  const [seekHint, setSeekHint] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
    if (!isMuted) {
      video.volume = 1;
    }
  }, [isMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;

    const handleViewportChange = () => {
      pauseHiddenVideos();
      if (document.hidden && !video.paused) {
        video.pause();
      }
    };

    if (!isActive) {
      if (!video.paused) {
        video.pause();
      }
      return;
    }

    const startPlayback = async () => {
      if (!isVideoVisibleInLayout(video)) return;
      pauseAllOtherVideos(video);
      try {
        video.muted = isMuted;
        video.playbackRate = playbackRate;
        await video.play();
        if (!cancelled) setIsPlaying(true);
      } catch {
        try {
          video.muted = true;
          await video.play();
          if (!cancelled) setIsPlaying(true);
        } catch {
          if (!cancelled) setIsPlaying(false);
        }
      }
    };

    void startPlayback();
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("visibilitychange", handleViewportChange);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("visibilitychange", handleViewportChange);
      if (!video.paused) {
        video.pause();
      }
    };
  }, [isActive, isMuted, playbackRate, slidePost.id]);

  const showTransientHint = useCallback((label: string) => {
    setSeekHint(label);
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSeekHint(null);
    }, 680);
  }, []);

  const togglePlayPause = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    setPlaybackError("");
    if (video.paused || video.ended) {
      pauseAllOtherVideos(video);
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        setPlaybackError("Unable to play video. Tap again to retry.");
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, []);

  const skipBySeconds = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      const maxDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
      const next = Math.max(0, Math.min(maxDur || 0, video.currentTime + delta));
      video.currentTime = next;
      setCurrentTime(next);
      showTransientHint(delta > 0 ? `+${delta}s` : `${delta}s`);
    },
    [duration, showTransientHint]
  );

  // Keyboard shortcuts when this slide is active
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        void togglePlayPause();
      } else if (event.key.toLowerCase() === "m") {
        onToggleMute();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        skipBySeconds(5);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        skipBySeconds(-5);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActive, onToggleMute, skipBySeconds, togglePlayPause]);

  const handleVideoTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 270) {
      // Double tap -> Heart burst + Like!
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 680);
      if (!isLiked) {
        onToggleLike();
      }
      lastTapRef.current = 0;
      return;
    }

    lastTapRef.current = now;
    tapTimerRef.current = window.setTimeout(() => {
      void togglePlayPause();
      tapTimerRef.current = null;
    }, 240);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    const nextTime = Number(e.target.value);
    if (video && Number.isFinite(nextTime)) {
      video.currentTime = nextTime;
      setCurrentTime(nextTime);
    }
  };

  const handleFullscreen = () => {
    const target = stageRef.current || videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    if (typeof target.requestFullscreen === "function") {
      void target.requestFullscreen().catch(() => {});
    }
  };

  const handlePictureInPicture = async () => {
    const video = videoRef.current;
    if (!video || typeof document === "undefined") return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (
        document.pictureInPictureEnabled &&
        typeof video.requestPictureInPicture === "function"
      ) {
        await video.requestPictureInPicture();
      }
    } catch {
      // Browser may block PiP if unsupported
    }
  };

  const updateBuffered = (video: HTMLVideoElement) => {
    if (!video.duration || !Number.isFinite(video.duration)) return;
    try {
      if (video.buffered.length > 0) {
        const end = video.buffered.end(video.buffered.length - 1);
        setBufferedPercent(Math.min(100, Math.max(0, (end / video.duration) * 100)));
      }
    } catch {
      // Ignore range errors
    }
  };

  const media = slidePost.media[0];
  if (!media) return null;

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const commentsDisplayCount = Math.max(
    slidePost.commentsCount || 0,
    slidePost.comments.length
  );

  return (
    <div className="mx-auto flex h-full w-full max-w-[680px] flex-col justify-center px-0 py-0 sm:px-4 sm:py-3">
      <div className="flex h-full max-h-[880px] flex-col overflow-hidden bg-white shadow-[0_24px_70px_-24px_rgba(10,10,15,0.28)] sm:rounded-[30px] sm:border sm:border-neutral-200/90">
        {/* Cinema Video Stage */}
        <div
          ref={stageRef}
          className="relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden bg-[#07070A]"
        >
          {/* Subtle Ambient Radial Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_15%,rgba(252,188,12,0.14),transparent_55%),radial-gradient(circle_at_50%_100%,rgba(0,0,0,0.65),transparent_55%)]"
          />

          <video
            ref={videoRef}
            src={media.url}
            poster={media.thumbnailUrl}
            muted={isMuted}
            loop
            playsInline
            preload={isActive ? "auto" : "metadata"}
            onClick={handleVideoTap}
            onPlay={(e) => {
              pauseAllOtherVideos(e.currentTarget);
              setIsPlaying(true);
              setIsBuffering(false);
            }}
            onPause={() => setIsPlaying(false)}
            onWaiting={() => setIsBuffering(true)}
            onPlaying={() => setIsBuffering(false)}
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur) && dur > 0) setDuration(dur);
              updateBuffered(e.currentTarget);
            }}
            onProgress={(e) => updateBuffered(e.currentTarget)}
            onTimeUpdate={(e) => {
              setCurrentTime(e.currentTarget.currentTime);
              updateBuffered(e.currentTarget);
            }}
            onError={() =>
              setPlaybackError(
                "This video could not load. Check your connection or try again."
              )
            }
            aria-label={`Video by @${slidePost.authorHandle}`}
            className="relative z-10 h-full w-full cursor-pointer object-contain"
          />

          {/* Top & Bottom Cinema Vignettes for effortless HUD contrast */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-black/55 via-black/20 to-transparent"
          />
          {!cleanMode && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-56 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
            />
          )}

          {/* Upper-Left Sound Pill + Live Audio Wave Indicator */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={isMuted ? "Unmute video" : "Mute video"}
            title={isMuted ? "Unmute (M)" : "Mute (M)"}
            className="absolute left-3.5 top-3.5 z-20 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-neutral-950/65 px-3 text-[#FEF08A] shadow-lg backdrop-blur-xl transition hover:scale-105 hover:bg-neutral-950/85 active:scale-95"
          >
            {isMuted ? (
              <VolumeX className="h-4.5 w-4.5 text-[#FCBC0C]" />
            ) : (
              <Volume2 className="h-4.5 w-4.5 text-[#FEF08A]" />
            )}
            {!isMuted && isPlaying ? (
              <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                <span className="w-0.5 h-2 animate-pulse rounded-full bg-[#FEF08A]" />
                <span className="w-0.5 h-3 animate-pulse rounded-full bg-[#FCBC0C]" />
                <span className="w-0.5 h-1.5 animate-pulse rounded-full bg-[#FEF08A]" />
              </span>
            ) : (
              <span className="text-[10px] font-extrabold tracking-wide text-white/90">
                {isMuted ? "Muted" : "Sound"}
              </span>
            )}
          </button>

          {/* Upper-Right Floating Glass Cinema Control Island */}
          <div className="absolute right-3.5 top-3.5 z-20 flex items-center gap-1 rounded-full border border-white/20 bg-neutral-950/60 p-1 shadow-lg backdrop-blur-xl">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCyclePlaybackRate();
              }}
              aria-label={`Playback speed ${playbackRate}x`}
              title="Change playback speed"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-black text-[#FEF08A] transition hover:bg-white/15"
            >
              <Gauge className="h-3.5 w-3.5" />
              <span className="tabular-nums">{playbackRate}×</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCaptions();
              }}
              aria-pressed={showCaptions}
              aria-label={showCaptions ? "Hide captions" : "Show captions"}
              title={showCaptions ? "Hide captions" : "Show captions"}
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                showCaptions
                  ? "bg-[#FEF08A] text-neutral-950 shadow-xs"
                  : "text-white/85 hover:bg-white/15 hover:text-[#FEF08A]"
              }`}
            >
              <Captions className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCleanMode();
              }}
              aria-pressed={cleanMode}
              aria-label={cleanMode ? "Show player overlay" : "Cinema clean view"}
              title={cleanMode ? "Show details" : "Cinema clean view"}
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                cleanMode
                  ? "bg-[#FCBC0C] text-neutral-950"
                  : "text-white/85 hover:bg-white/15 hover:text-[#FEF08A]"
              }`}
            >
              {cleanMode ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handlePictureInPicture();
              }}
              aria-label="Picture in Picture"
              title="Picture-in-Picture"
              className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-[#FEF08A] sm:inline-flex"
            >
              <PictureInPicture2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleFullscreen();
              }}
              aria-label="Fullscreen"
              title="Fullscreen"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:bg-white/15 hover:text-[#FEF08A]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          {/* Buffering Spinner */}
          {isBuffering && isPlaying && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-950/75 p-3.5 backdrop-blur-md">
              <Loader2 className="h-7 w-7 animate-spin text-[#FCBC0C]" />
            </div>
          )}

          {/* Double-Tap Heart Burst */}
          {heartBurst && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 animate-ping"
            >
              <Heart className="h-20 w-20 fill-rose-500 text-rose-400 drop-shadow-[0_8px_24px_rgba(244,63,94,0.65)]" />
            </div>
          )}

          {/* ±5s Seek Indicator Toast */}
          {seekHint && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#FCBC0C]/50 bg-neutral-950/85 px-4 py-1.5 text-sm font-black text-[#FEF08A] shadow-xl backdrop-blur-md">
              {seekHint}
            </div>
          )}

          {/* Center Tactile Play Orb when Paused */}
          {!isPlaying && !seekHint && (
            <button
              type="button"
              onClick={() => void togglePlayPause()}
              aria-label="Play video"
              className="absolute left-1/2 top-1/2 z-20 inline-flex h-[70px] w-[70px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#FEF08A]/80 bg-neutral-950/75 text-[#FEF08A] shadow-[0_14px_45px_rgba(0,0,0,0.55)] backdrop-blur-xl transition hover:scale-108 hover:bg-neutral-950 active:scale-95"
            >
              <Play className="ml-1 h-8 w-8 fill-[#FCBC0C] text-[#FEF08A]" />
            </button>
          )}

          {playbackError && (
            <p
              role="alert"
              className="absolute left-4 right-4 top-16 z-20 rounded-2xl border border-rose-300 bg-rose-50/95 px-4 py-2.5 text-center text-xs font-bold text-rose-800 shadow-lg backdrop-blur-md"
            >
              {playbackError}
            </p>
          )}

          {/* FROSTED APPLE-GLASS CREATOR PROFILE + INTEGRATED 5-ACTION BAR */}
          {!cleanMode && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-3 bottom-3 z-20 rounded-[26px] border border-white/20 bg-neutral-950/58 p-3.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.55)] ring-1 ring-white/10 backdrop-blur-2xl sm:inset-x-4 sm:bottom-4 sm:p-4"
            >
              {/* Creator Profile Row */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Link
                    href={`/${encodeURIComponent(slidePost.authorHandle)}/profile`}
                    className="shrink-0"
                  >
                    <UserAvatar
                      src={slidePost.authorAvatar}
                      name={slidePost.authorName}
                      handle={slidePost.authorHandle}
                      shape={
                        slidePost.authorBadge === "Business"
                          ? "business"
                          : "circle"
                      }
                      className="h-10 w-10 ring-2 ring-[#FEF08A]/60"
                      textClassName="text-xs"
                    />
                  </Link>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/${encodeURIComponent(slidePost.authorHandle)}/profile`}
                        className="truncate text-sm font-black tracking-tight text-white hover:underline"
                      >
                        {slidePost.authorName}
                      </Link>
                      {slidePost.authorBadge && (
                        <VerifiedTick
                          variant={
                            slidePost.authorBadge === "Business"
                              ? "business"
                              : "creator"
                          }
                          className="h-4 w-4 shrink-0"
                        />
                      )}
                    </div>
                    <p className="truncate text-[11px] font-bold text-white/75">
                      @{slidePost.authorHandle}
                      {slidePost.authorCampus
                        ? ` · ${slidePost.authorCampus}`
                        : ""}
                    </p>
                  </div>
                </div>

                {!isOwner && (
                  <button
                    type="button"
                    onClick={onToggleFollow}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-black transition active:scale-95 ${
                      isFollowing
                        ? "border border-white/30 bg-white/12 text-white hover:bg-white/22"
                        : "bg-[#FEF08A] text-neutral-950 shadow-xs hover:bg-[#FDE047]"
                    }`}
                  >
                    {isFollowing ? (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Toggleable Caption */}
              {showCaptions && slidePost.caption && (
                <p className="mt-2.5 max-h-20 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-white/95 sm:text-[13px]">
                  {renderCaption(slidePost.caption)}
                </p>
              )}

              {/* Integrated 5-Button Action Dock: Like · Comment · Repost · Save · Share */}
              <div className="mt-3 grid grid-cols-5 gap-1.5 border-t border-white/15 pt-2.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={onToggleLike}
                  aria-label="Like video"
                  className={`flex cursor-pointer items-center justify-center gap-1 rounded-2xl py-2 transition active:scale-95 ${
                    isLiked
                      ? "bg-rose-500/25 text-rose-300 ring-1 ring-rose-400/35"
                      : "bg-white/8 text-white/90 hover:bg-white/16"
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 shrink-0 ${
                      isLiked ? "fill-rose-400 text-rose-400" : ""
                    }`}
                  />
                  <span className="tabular-nums">{slidePost.likesCount}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenComments}
                  aria-label="Open comments"
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-2xl bg-white/8 py-2 text-white/90 transition hover:bg-white/16 active:scale-95"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span className="tabular-nums">{commentsDisplayCount}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRepost}
                  aria-label="Repost video"
                  className={`flex cursor-pointer items-center justify-center gap-1 rounded-2xl py-2 transition active:scale-95 ${
                    isReposted
                      ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/35"
                      : "bg-white/8 text-white/90 hover:bg-white/16"
                  }`}
                >
                  <Repeat2 className="h-4 w-4 shrink-0" />
                  <span className="tabular-nums">{slidePost.repostsCount}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSave}
                  aria-label={isSaved ? "Remove saved video" : "Save video"}
                  className={`flex cursor-pointer items-center justify-center gap-1 rounded-2xl py-2 transition active:scale-95 ${
                    isSaved
                      ? "bg-[#FCBC0C]/25 text-[#FEF08A] ring-1 ring-[#FCBC0C]/45"
                      : "bg-white/8 text-white/90 hover:bg-white/16"
                  }`}
                >
                  <Bookmark
                    className={`h-4 w-4 shrink-0 ${
                      isSaved ? "fill-[#FEF08A] text-[#FEF08A]" : ""
                    }`}
                  />
                  <span className="hidden sm:inline">
                    {isSaved ? "Saved" : "Save"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenShare}
                  aria-label="Share video"
                  className="flex cursor-pointer items-center justify-center gap-1 rounded-2xl bg-white/8 py-2 text-[#FEF08A] transition hover:bg-white/16 active:scale-95"
                >
                  <Share2 className="h-4 w-4 shrink-0" />
                  <span className="tabular-nums text-white/95">
                    {slidePost.sharesCount}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modern Precision Playback Deck (No public clock — glowing progress rail + −5s / Play / +5s) */}
        <div className="border-t border-neutral-200 bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => skipBySeconds(-5)}
              aria-label="Rewind 5 seconds"
              title="Back 5s"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-100 active:scale-95"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => void togglePlayPause()}
              aria-label={isPlaying ? "Pause video" : "Play video"}
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FEF08A] text-neutral-950 shadow-xs ring-1 ring-[#EAB308]/60 transition hover:bg-[#FDE047] active:scale-95"
            >
              {isPlaying ? (
                <Pause className="h-4.5 w-4.5 fill-neutral-950 text-neutral-950" />
              ) : (
                <Play className="ml-0.5 h-4.5 w-4.5 fill-neutral-950 text-neutral-950" />
              )}
            </button>

            <button
              type="button"
              onClick={() => skipBySeconds(5)}
              aria-label="Forward 5 seconds"
              title="Forward 5s"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-100 active:scale-95"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            {/* Precision Multi-Layer Glowing Scrubber */}
            <div className="group/scrub relative flex h-7 flex-1 items-center">
              <div className="relative h-2 w-full overflow-hidden rounded-full bg-neutral-200 transition-all group-hover/scrub:h-2.5">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-neutral-300/80 transition-all"
                  style={{ width: `${bufferedPercent}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#FCBC0C] via-[#FDE047] to-[#E5A00D] shadow-[0_0_10px_rgba(252,188,12,0.55)]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-neutral-950 bg-[#FEF08A] shadow-md transition-transform group-hover/scrub:scale-125"
                style={{ left: `${progressPercent}%` }}
              />
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={handleSeek}
                aria-label="Seek video"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
          </div>
        </div>

        {/* Owner-only Remaining Hours & Delete Bar (Yellow & Black Theme) */}
        {isOwner && onDeleteOwnPost && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-[#FAFAF8] px-4 py-2.5 text-xs sm:px-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black text-neutral-950">
              <Clock className="h-3.5 w-3.5 text-neutral-950" />
              <span>
                {remainingAvailability
                  ? remainingAvailability.hoursRemainingLabel
                  : "Your video post"}
              </span>
            </span>
            <button
              type="button"
              disabled={deletingPost}
              onClick={onDeleteOwnPost}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FEF08A] transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {deletingPost ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FEF08A]" />
              ) : (
                <Trash2 className="h-3.5 w-3.5 text-[#FEF08A]" />
              )}
              <span>{deletingPost ? "Deleting..." : "Delete video"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VideoPlayerView({
  post,
  viewer,
  homeHref,
  loginHref,
  isLiked,
  isReposted,
  isFollowing,
  authPrompt,
  actionError,
  commentInput,
  commentSubmitting,
  deletingPost,
  remainingAvailability,
  onCommentInputChange,
  onToggleLike,
  onToggleRepost,
  onToggleFollow,
  onAddComment,
  onReplyComment,
  requireAuthForAction,
  onOpenShare,
  onDeleteOwnPost,
}: VideoPlayerViewProps) {
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Global cinema preferences across swiped videos
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [rateIndex, setRateIndex] = useState(0);
  const [cleanMode, setCleanMode] = useState(false);

  // Additional videos fetched for TikTok-style vertical swiping
  const [extraVideos, setExtraVideos] = useState<SocialPost[]>([]);
  const [likedExtraIds, setLikedExtraIds] = useState<string[]>([]);
  const [repostedExtraIds, setRepostedExtraIds] = useState<string[]>([]);
  const [followingExtraHandles, setFollowingExtraHandles] = useState<string[]>(
    []
  );
  const [savedPostIds, setSavedPostIds] = useState<string[]>(() =>
    socialStore.getSavedPostIds()
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [commentsDrawerPostId, setCommentsDrawerPostId] = useState<
    string | null
  >(null);
  const [extraCommentDraft, setExtraCommentDraft] = useState("");
  const [extraCommentBusy, setExtraCommentBusy] = useState(false);
  const [shareExtraPost, setShareExtraPost] = useState<SocialPost | null>(null);
  const [localAlert, setLocalAlert] = useState("");
  const [renderTimeMs] = useState(() => Date.now());

  // Load other creators' active videos so scrolling/swiping shows more videos like TikTok
  useEffect(() => {
    let active = true;
    const loadMoreVideos = async () => {
      try {
        const res = await fetch("/api/posts?mediaType=video&limit=20", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json: {
          posts?: RawVideoFeedRow[];
          likedPostIds?: string[];
          repostedPostIds?: string[];
          followingHandles?: string[];
        } = await res.json();

        if (!active) return;

        const viewerHandleLower = (viewer.username || "").toLowerCase();
        const followSet = new Set(
          (json.followingHandles || []).map((h) => h.toLowerCase())
        );

        const mapped = (json.posts || [])
          .map(mapVideoFeedRow)
          .filter((item): item is SocialPost => {
            if (!item) return false;
            if (item.id === post.id) return false;
            if (item.deletedAt || isPostExpired(item)) return false;
            if (
              item.isPrivateAuthor &&
              item.authorHandle.toLowerCase() !== viewerHandleLower &&
              !followSet.has(item.authorHandle.toLowerCase())
            ) {
              return false;
            }
            return true;
          });

        setExtraVideos(mapped);
        if (Array.isArray(json.likedPostIds)) {
          setLikedExtraIds(json.likedPostIds);
        }
        if (Array.isArray(json.repostedPostIds)) {
          setRepostedExtraIds(json.repostedPostIds);
        }
        if (Array.isArray(json.followingHandles)) {
          setFollowingExtraHandles(json.followingHandles);
        }
      } catch {
        // Keep primary video smoothly even if offline
      }
    };

    void loadMoreVideos();
    return () => {
      active = false;
    };
  }, [post.id, viewer.username]);

  const videoFeed = useMemo<SocialPost[]>(
    () => [post, ...extraVideos],
    [post, extraVideos]
  );

  // Observe which video slide is snapped into view (TikTok auto-switch)
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute("data-slide-index");
            const idx = idxAttr ? Number(idxAttr) : NaN;
            if (Number.isFinite(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      { root, threshold: [0.6, 0.85] }
    );

    for (const el of slideRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [videoFeed.length]);

  const scrollToSlide = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(videoFeed.length - 1, targetIdx));
      const el = slideRefs.current[clamped];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [videoFeed.length]
  );

  // Up/Down arrow keys to switch videos on desktop
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowDown" && activeIndex < videoFeed.length - 1) {
        event.preventDefault();
        scrollToSlide(activeIndex + 1);
      } else if (event.key === "ArrowUp" && activeIndex > 0) {
        event.preventDefault();
        scrollToSlide(activeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, scrollToSlide, videoFeed.length]);

  const toggleSavePost = (targetPostId: string) => {
    setSavedPostIds((prev) => {
      const next = prev.includes(targetPostId)
        ? prev.filter((id) => id !== targetPostId)
        : [...prev, targetPostId];
      socialStore.saveSavedPostIds(next);
      return next;
    });
  };

  const toggleExtraLike = async (target: SocialPost) => {
    if (!requireAuthForAction("like this video")) return;
    const currentlyLiked = likedExtraIds.includes(target.id);
    const nextEnabled = !currentlyLiked;

    setLikedExtraIds((prev) =>
      nextEnabled ? [...prev, target.id] : prev.filter((id) => id !== target.id)
    );
    setExtraVideos((prev) =>
      prev.map((p) =>
        p.id === target.id
          ? { ...p, likesCount: Math.max(0, p.likesCount + (nextEnabled ? 1 : -1)) }
          : p
      )
    );

    try {
      await fetch(`/api/posts/${encodeURIComponent(target.id)}/interactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like", enabled: nextEnabled }),
      });
    } catch {
      // Optimistic fallback
    }
  };

  const toggleExtraRepost = async (target: SocialPost) => {
    if (!requireAuthForAction("repost this video")) return;
    const currentlyReposted = repostedExtraIds.includes(target.id);
    const nextEnabled = !currentlyReposted;

    setRepostedExtraIds((prev) =>
      nextEnabled ? [...prev, target.id] : prev.filter((id) => id !== target.id)
    );
    setExtraVideos((prev) =>
      prev.map((p) =>
        p.id === target.id
          ? {
              ...p,
              repostsCount: Math.max(
                0,
                p.repostsCount + (nextEnabled ? 1 : -1)
              ),
            }
          : p
      )
    );

    try {
      await fetch(`/api/posts/${encodeURIComponent(target.id)}/interactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "repost", enabled: nextEnabled }),
      });
    } catch {
      // Optimistic fallback
    }
  };

  const toggleExtraFollow = async (authorHandle: string) => {
    if (!requireAuthForAction(`follow @${authorHandle}`)) return;
    const lower = authorHandle.toLowerCase();
    const currentlyFollowing = followingExtraHandles.some(
      (h) => h.toLowerCase() === lower
    );
    const nextEnabled = !currentlyFollowing;

    setFollowingExtraHandles((prev) => {
      const filtered = prev.filter((h) => h.toLowerCase() !== lower);
      return nextEnabled ? [...filtered, authorHandle] : filtered;
    });

    try {
      await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: lower, enabled: nextEnabled }),
      });
    } catch {
      // Optimistic fallback
    }
  };

  const handleSubmitExtraComment = async (
    targetPost: SocialPost,
    content: string
  ) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    if (!requireAuthForAction("reply to this video")) return;

    setExtraCommentBusy(true);
    setLocalAlert("");
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(targetPost.id)}/interactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "comment", content: trimmed }),
        }
      );
      const data: {
        comment?: {
          id: string;
          content: string;
          author?: {
            full_name?: string | null;
            handle?: string | null;
            avatar_url?: string | null;
          } | null;
        };
        error?: string;
      } = await res.json();

      if (!res.ok || !data.comment) {
        throw new Error(data.error || "Unable to post reply.");
      }

      const added: PostCommentItem = {
        id: data.comment.id,
        authorName:
          data.comment.author?.full_name || viewer.username || "Jomvera Member",
        authorHandle:
          data.comment.author?.handle || viewer.username || "member",
        authorAvatar: data.comment.author?.avatar_url || "",
        content: data.comment.content,
        createdAt: "Just now",
      };

      setExtraVideos((prev) =>
        prev.map((p) =>
          p.id === targetPost.id
            ? {
                ...p,
                commentsCount: (p.commentsCount || p.comments.length) + 1,
                comments: [...p.comments, added],
              }
            : p
        )
      );
      setExtraCommentDraft("");
    } catch (err: unknown) {
      setLocalAlert(
        err instanceof Error ? err.message : "Unable to post reply."
      );
    } finally {
      setExtraCommentBusy(false);
    }
  };

  const drawerPost = useMemo(() => {
    if (!commentsDrawerPostId) return null;
    return videoFeed.find((item) => item.id === commentsDrawerPostId) || null;
  }, [commentsDrawerPostId, videoFeed]);

  const isDrawerPrimary = drawerPost?.id === post.id;
  const playbackRate = PLAYBACK_RATES[rateIndex];

  if (!post.media[0]) return null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAFAF8] text-neutral-950">
      {/* Sleek Adaptive Navigation Header */}
      <header className="z-30 shrink-0 border-b border-neutral-200 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  router.back();
                } else {
                  router.push(homeHref);
                }
              }}
              aria-label="Go back"
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-2xs transition hover:bg-neutral-100"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <JomveraLogo
              size="xs"
              whiteBg={false}
              href={viewer.isAuthenticated ? homeHref : "/"}
            />
          </div>

          <div className="flex items-center gap-2">
            {videoFeed.length > 1 && (
              <span className="rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1 text-[11px] font-extrabold tabular-nums text-neutral-700">
                {activeIndex + 1} / {videoFeed.length}
              </span>
            )}
            <ThemeToggle variant="compact" />
            {viewer.isAuthenticated ? (
              <Link
                href={homeHref}
                className="rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800"
              >
                Open Feed
              </Link>
            ) : (
              <>
                <Link
                  href={loginHref}
                  className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-950 transition hover:bg-neutral-50"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-[#FEF08A] px-4 py-2 text-xs font-extrabold text-neutral-950 transition hover:bg-[#FDE047]"
                >
                  Join Jomvera
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Inline Auth Prompt or Action Error */}
      {(authPrompt && !viewer.isAuthenticated) || actionError || localAlert ? (
        <div className="z-20 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-bold text-amber-950">
          {authPrompt && !viewer.isAuthenticated ? (
            <span className="inline-flex flex-wrap items-center justify-center gap-2">
              <Lock className="h-3.5 w-3.5 text-[#A36D00]" />
              <span>{authPrompt}</span>
              <Link
                href={loginHref}
                className="rounded-full bg-neutral-950 px-3 py-0.5 text-[11px] font-extrabold text-white"
              >
                Sign in
              </Link>
            </span>
          ) : (
            <span className="text-rose-800">{actionError || localAlert}</span>
          )}
        </div>
      ) : null}

      {/* TikTok-Style Vertical Scroll-Snap Cinema Video Feed */}
      <div className="relative flex-1 overflow-hidden">
        <div
          ref={scrollContainerRef}
          className="h-full w-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
        >
          {videoFeed.map((slidePost, idx) => {
            const isPrimary = slidePost.id === post.id;
            const slideIsOwner = isPrimary
              ? viewer.isOwner
              : Boolean(
                  viewer.username &&
                    slidePost.authorHandle.toLowerCase() ===
                      viewer.username.toLowerCase()
                );
            const slideRemaining = isPrimary
              ? remainingAvailability
              : slideIsOwner
                ? formatRemainingAvailability(slidePost.expiresAt, renderTimeMs)
                : null;
            const slideIsLiked = isPrimary
              ? isLiked
              : likedExtraIds.includes(slidePost.id);
            const slideIsReposted = isPrimary
              ? isReposted
              : repostedExtraIds.includes(slidePost.id);
            const slideIsSaved = savedPostIds.includes(slidePost.id);
            const slideIsFollowing = isPrimary
              ? isFollowing
              : followingExtraHandles.some(
                  (h) =>
                    h.toLowerCase() === slidePost.authorHandle.toLowerCase()
                );

            return (
              <div
                key={slidePost.id}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                data-slide-index={idx}
                className="h-full w-full snap-start snap-always"
              >
                <VideoSlideCard
                  slidePost={slidePost}
                  isPrimary={isPrimary}
                  isActive={activeIndex === idx}
                  isMuted={isMuted}
                  showCaptions={showCaptions}
                  playbackRate={playbackRate}
                  cleanMode={cleanMode}
                  isOwner={slideIsOwner}
                  isLiked={slideIsLiked}
                  isReposted={slideIsReposted}
                  isSaved={slideIsSaved}
                  isFollowing={slideIsFollowing}
                  deletingPost={isPrimary ? deletingPost : false}
                  remainingAvailability={slideRemaining}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                  onToggleCaptions={() => setShowCaptions((prev) => !prev)}
                  onCyclePlaybackRate={() =>
                    setRateIndex((prev) => (prev + 1) % PLAYBACK_RATES.length)
                  }
                  onToggleCleanMode={() => setCleanMode((prev) => !prev)}
                  onToggleLike={() => {
                    if (isPrimary) {
                      void onToggleLike();
                    } else {
                      void toggleExtraLike(slidePost);
                    }
                  }}
                  onToggleRepost={() => {
                    if (isPrimary) {
                      void onToggleRepost();
                    } else {
                      void toggleExtraRepost(slidePost);
                    }
                  }}
                  onToggleSave={() => toggleSavePost(slidePost.id)}
                  onToggleFollow={() => {
                    if (isPrimary) {
                      void onToggleFollow();
                    } else {
                      void toggleExtraFollow(slidePost.authorHandle);
                    }
                  }}
                  onOpenComments={() => setCommentsDrawerPostId(slidePost.id)}
                  onOpenShare={() => {
                    if (isPrimary) {
                      onOpenShare();
                    } else {
                      setShareExtraPost(slidePost);
                    }
                  }}
                  onDeleteOwnPost={
                    isPrimary ? () => void onDeleteOwnPost() : undefined
                  }
                />
              </div>
            );
          })}
        </div>

        {/* Desktop Up / Down Quick Swipe Navigation Controls */}
        {videoFeed.length > 1 && (
          <div className="pointer-events-none fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 md:flex">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => scrollToSlide(activeIndex - 1)}
              aria-label="Previous video"
              className="pointer-events-auto inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-lg transition hover:border-neutral-950 hover:bg-[#FEF08A] disabled:opacity-35"
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={activeIndex >= videoFeed.length - 1}
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label="Next video"
              className="pointer-events-auto inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-lg transition hover:border-neutral-950 hover:bg-[#FEF08A] disabled:opacity-35"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Comments Slide-Up Drawer */}
      {drawerPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Video replies"
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCommentsDrawerPostId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-neutral-200 bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-black text-neutral-950">
                  Replies (
                  {Math.max(
                    drawerPost.commentsCount || 0,
                    drawerPost.comments.length
                  )}
                  )
                </h2>
                <p className="text-[11px] font-semibold text-neutral-500">
                  @{drawerPost.authorHandle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCommentsDrawerPostId(null)}
                aria-label="Close comments"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-950 hover:text-[#FEF08A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAFAF8] px-4 py-4 sm:px-5">
              {drawerPost.comments.length === 0 ? (
                <p className="py-8 text-center text-xs text-neutral-500">
                  No replies yet. Be the first to respond to this video.
                </p>
              ) : (
                drawerPost.comments.map((comment) => (
                  <CommentThreadItem
                    key={comment.id}
                    comment={comment}
                    postId={drawerPost.id}
                    onReply={(replyText) =>
                      isDrawerPrimary
                        ? onReplyComment(replyText)
                        : handleSubmitExtraComment(drawerPost, replyText)
                    }
                    requireAuth={requireAuthForAction}
                  />
                ))
              )}
            </div>

            <div className="border-t border-neutral-200 bg-white px-4 py-3 sm:px-5">
              {viewer.isAuthenticated ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isDrawerPrimary) {
                      void onAddComment(e);
                    } else {
                      void handleSubmitExtraComment(
                        drawerPost,
                        extraCommentDraft
                      );
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={isDrawerPrimary ? commentInput : extraCommentDraft}
                    onChange={(e) =>
                      isDrawerPrimary
                        ? onCommentInputChange(e.target.value)
                        : setExtraCommentDraft(e.target.value)
                    }
                    placeholder="Write a reply..."
                    maxLength={1000}
                    className="flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-4 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    disabled={
                      isDrawerPrimary
                        ? !commentInput.trim() || commentSubmitting
                        : !extraCommentDraft.trim() || extraCommentBusy
                    }
                    aria-label="Send reply"
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-[#FEF08A] transition hover:bg-neutral-800 disabled:opacity-40"
                  >
                    {(isDrawerPrimary ? commentSubmitting : extraCommentBusy) ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-neutral-600">
                    Sign in to reply to @{drawerPost.authorHandle}.
                  </p>
                  <Link
                    href={loginHref}
                    className="rounded-full bg-[#FEF08A] px-3.5 py-1.5 text-xs font-extrabold text-neutral-950"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Modal for Swiped Videos */}
      {shareExtraPost && (
        <SharePostModal
          post={shareExtraPost}
          isOpen={Boolean(shareExtraPost)}
          onClose={() => setShareExtraPost(null)}
          onShared={() =>
            setExtraVideos((prev) =>
              prev.map((item) =>
                item.id === shareExtraPost.id
                  ? { ...item, sharesCount: item.sharesCount + 1 }
                  : item
              )
            )
          }
        />
      )}
    </div>
  );
}
