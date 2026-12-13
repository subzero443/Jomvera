"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import SharePostModal from "@/components/jomvera/SharePostModal";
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
  Heart,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  Pause,
  Play,
  Repeat2,
  Send,
  Share2,
  Trash2,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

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
          className="font-bold text-[#FCBC0C] hover:underline"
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
  isOwner: boolean;
  isLiked: boolean;
  isReposted: boolean;
  isSaved: boolean;
  isFollowing: boolean;
  deletingPost: boolean;
  remainingAvailability: RemainingAvailabilityInfo | null;
  onToggleMute: () => void;
  onToggleCaptions: () => void;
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
  isOwner,
  isLiked,
  isReposted,
  isSaved,
  isFollowing,
  deletingPost,
  remainingAvailability,
  onToggleMute,
  onToggleCaptions,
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
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    slidePost.media[0]?.durationSeconds || 0
  );
  const [playbackError, setPlaybackError] = useState("");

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
  }, [isActive, isMuted, slidePost.id]);

  const togglePlayPause = async () => {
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

  const media = slidePost.media[0];
  if (!media) return null;

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const commentsDisplayCount = Math.max(
    slidePost.commentsCount || 0,
    slidePost.comments.length
  );

  return (
    <div className="mx-auto flex h-full w-full max-w-2xl flex-col justify-center px-0 py-0 sm:px-4 sm:py-3">
      <div className="flex h-full max-h-[860px] flex-col overflow-hidden bg-white shadow-sm sm:rounded-3xl sm:border sm:border-neutral-200">
        {/* Video Stage */}
        <div
          ref={stageRef}
          className="relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden bg-neutral-950"
        >
          <video
            ref={videoRef}
            src={media.url}
            poster={media.thumbnailUrl}
            muted={isMuted}
            loop
            playsInline
            preload={isActive ? "auto" : "metadata"}
            onClick={() => void togglePlayPause()}
            onPlay={(e) => {
              pauseAllOtherVideos(e.currentTarget);
              setIsPlaying(true);
            }}
            onPause={() => setIsPlaying(false)}
            onLoadedMetadata={(e) => {
              const dur = e.currentTarget.duration;
              if (Number.isFinite(dur) && dur > 0) setDuration(dur);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onError={() =>
              setPlaybackError(
                "This video could not load. Check your connection or try again."
              )
            }
            aria-label={`Video by @${slidePost.authorHandle}`}
            className="h-full w-full cursor-pointer object-contain"
          />

          {/* Upper-Left Sound Toggle (Yellow Icon) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={isMuted ? "Unmute video" : "Mute video"}
            title={isMuted ? "Unmute" : "Mute"}
            className="absolute left-3.5 top-3.5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#D99B00] shadow-md ring-1 ring-white/40 backdrop-blur-md transition hover:scale-105 hover:bg-white cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="h-5 w-5" />
            ) : (
              <Volume2 className="h-5 w-5" />
            )}
          </button>

          {/* Upper-Right Compact Captions & Fullscreen Buttons */}
          <div className="absolute right-3.5 top-3.5 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCaptions();
              }}
              aria-pressed={showCaptions}
              aria-label={showCaptions ? "Hide captions" : "Show captions"}
              title={showCaptions ? "Hide captions" : "Show captions"}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-full shadow-md backdrop-blur-md transition cursor-pointer ${
                showCaptions
                  ? "bg-[#FCBC0C] text-neutral-950"
                  : "bg-white/90 text-[#D99B00] hover:bg-white"
              }`}
            >
              <Captions className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleFullscreen();
              }}
              aria-label="Fullscreen"
              title="Fullscreen"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#D99B00] shadow-md backdrop-blur-md transition hover:bg-white cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          {/* Center Yellow Play Button Overlay when Paused */}
          {!isPlaying && (
            <button
              type="button"
              onClick={() => void togglePlayPause()}
              aria-label="Play video"
              className="absolute left-1/2 top-1/2 z-20 inline-flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#E5A00D] shadow-xl ring-2 ring-[#FCBC0C] transition hover:scale-105 hover:bg-white cursor-pointer"
            >
              <Play className="ml-1 h-8 w-8 fill-[#FCBC0C] text-[#E5A00D]" />
            </button>
          )}

          {playbackError && (
            <p
              role="alert"
              className="absolute left-4 right-4 top-16 z-20 rounded-xl bg-rose-50 px-3.5 py-2 text-center text-xs font-semibold text-rose-800 shadow-sm"
            >
              {playbackError}
            </p>
          )}

          {/* BEAUTIFUL FROSTED-GLASS CREATOR PROFILE CARD + INTEGRATED LIKE, COMMENT, REPOST, SAVE & SHARE BAR */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-3 bottom-3 z-20 rounded-3xl border border-white/25 bg-neutral-950/60 p-3.5 text-white shadow-[0_18px_48px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:inset-x-4 sm:bottom-4 sm:p-4"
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
                    className="h-10 w-10 ring-2 ring-white/35"
                    textClassName="text-xs"
                  />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <Link
                      href={`/${encodeURIComponent(slidePost.authorHandle)}/profile`}
                      className="truncate text-sm font-extrabold text-white hover:underline"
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
                  <p className="truncate text-[11px] font-semibold text-neutral-200/85">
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
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                    isFollowing
                      ? "border border-white/35 bg-white/15 text-white hover:bg-white/25"
                      : "bg-[#FCBC0C] text-neutral-950 hover:bg-[#eab008]"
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
              <p className="mt-2 max-h-20 overflow-y-auto whitespace-pre-line text-xs leading-relaxed text-white/95 sm:text-[13px]">
                {renderCaption(slidePost.caption)}
              </p>
            )}

            {/* Integrated 5-Button Action Bar: Like · Comment · Repost · Save · Share */}
            <div className="mt-3 grid grid-cols-5 gap-1 border-t border-white/15 pt-2.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={onToggleLike}
                aria-label="Like video"
                className={`flex items-center justify-center gap-1 rounded-xl py-1.5 transition cursor-pointer ${
                  isLiked
                    ? "bg-rose-500/25 text-rose-300"
                    : "text-white/90 hover:bg-white/15"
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
                className="flex items-center justify-center gap-1 rounded-xl py-1.5 text-white/90 transition hover:bg-white/15 cursor-pointer"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">{commentsDisplayCount}</span>
              </button>

              <button
                type="button"
                onClick={onToggleRepost}
                aria-label="Repost video"
                className={`flex items-center justify-center gap-1 rounded-xl py-1.5 transition cursor-pointer ${
                  isReposted
                    ? "bg-emerald-500/25 text-emerald-300"
                    : "text-white/90 hover:bg-white/15"
                }`}
              >
                <Repeat2 className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">{slidePost.repostsCount}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSave}
                aria-label={isSaved ? "Remove saved video" : "Save video"}
                className={`flex items-center justify-center gap-1 rounded-xl py-1.5 transition cursor-pointer ${
                  isSaved
                    ? "bg-[#FCBC0C]/25 text-[#FCBC0C]"
                    : "text-white/90 hover:bg-white/15"
                }`}
              >
                <Bookmark
                  className={`h-4 w-4 shrink-0 ${
                    isSaved ? "fill-[#FCBC0C] text-[#FCBC0C]" : ""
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
                className="flex items-center justify-center gap-1 rounded-xl py-1.5 text-[#FCBC0C] transition hover:bg-white/15 cursor-pointer"
              >
                <Share2 className="h-4 w-4 shrink-0" />
                <span className="tabular-nums text-white/95">
                  {slidePost.sharesCount}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Minimal White Controls Strip (Yellow Play/Pause + Seek Scrubber, no public clock) */}
        <div className="flex items-center gap-3 border-t border-neutral-200 bg-white px-3.5 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={() => void togglePlayPause()}
            aria-label={isPlaying ? "Pause video" : "Play video"}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-[#D99B00] transition hover:bg-amber-100 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4 fill-[#FCBC0C] text-[#D99B00]" />
            ) : (
              <Play className="ml-0.5 h-4 w-4 fill-[#FCBC0C] text-[#D99B00]" />
            )}
          </button>

          <div className="relative flex h-6 flex-1 items-center">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
              <div
                className="h-full rounded-full bg-[#FCBC0C]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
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

        {/* Owner-only Remaining Hours & Delete Bar (Yellow & Black Theme) */}
        {isOwner && onDeleteOwnPost && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs sm:px-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-1 text-[11px] font-extrabold text-neutral-950">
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
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {deletingPost ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FCBC0C]" />
              ) : (
                <Trash2 className="h-3.5 w-3.5 text-[#FCBC0C]" />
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

  // Global sound & captions preferences across swiped videos
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);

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

  if (!post.media[0]) return null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#FAFAF8] text-neutral-950">
      {/* Top White Navigation Bar */}
      <header className="z-30 shrink-0 border-b border-neutral-200 bg-white/95 backdrop-blur-md">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-2xs transition hover:bg-neutral-100 cursor-pointer"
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
                  className="rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 transition hover:bg-[#eab00a]"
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

      {/* TikTok-Style Vertical Scroll-Snap Video Feed */}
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
                  isOwner={slideIsOwner}
                  isLiked={slideIsLiked}
                  isReposted={slideIsReposted}
                  isSaved={slideIsSaved}
                  isFollowing={slideIsFollowing}
                  deletingPost={isPrimary ? deletingPost : false}
                  remainingAvailability={slideRemaining}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                  onToggleCaptions={() => setShowCaptions((prev) => !prev)}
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
              className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-lg transition hover:border-neutral-950 hover:bg-[#FCBC0C] disabled:opacity-35 cursor-pointer"
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={activeIndex >= videoFeed.length - 1}
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label="Next video"
              className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-lg transition hover:border-neutral-950 hover:bg-[#FCBC0C] disabled:opacity-35 cursor-pointer"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Comments Slide-Up Drawer (Opened from the Comment Button inside the Glass Card) */}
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 hover:bg-neutral-950 hover:text-[#FCBC0C] cursor-pointer"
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
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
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
                    className="rounded-full bg-[#FCBC0C] px-3.5 py-1.5 text-xs font-extrabold text-neutral-950"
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
