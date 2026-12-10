"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { SocialPost } from "@/lib/jomvera-social";
import { PublicPostViewerContext } from "@/lib/posts/public-post";
import { RemainingAvailabilityInfo } from "@/lib/media/video-expiry-helpers";
import {
  isVideoVisibleInLayout,
  pauseAllOtherVideos,
  pauseHiddenVideos,
} from "@/lib/media/active-video-manager";
import {
  ArrowLeft,
  Captions,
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

function formatVideoClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const rounded = Math.floor(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function renderCaption(caption: string, onDarkOverlay = false) {
  const parts = caption.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (/^#[a-zA-Z0-9_]+$/.test(part)) {
      return (
        <Link
          key={idx}
          href={`/explore?q=${encodeURIComponent(part)}&tab=hashtags`}
          className={`font-bold hover:underline ${
            onDarkOverlay ? "text-[#FCBC0C]" : "text-[#C68400]"
          }`}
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
          className={`font-bold hover:underline ${
            onDarkOverlay ? "text-sky-300" : "text-sky-600"
          }`}
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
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
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    post.media[0]?.durationSeconds || 0
  );
  const [playbackError, setPlaybackError] = useState("");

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

    const startPlayback = async () => {
      if (!isVideoVisibleInLayout(video)) return;
      pauseAllOtherVideos(video);
      try {
        video.muted = false;
        await video.play();
        if (!cancelled) {
          setIsMuted(false);
          setIsPlaying(true);
        }
      } catch {
        try {
          video.muted = true;
          await video.play();
          if (!cancelled) {
            setIsMuted(true);
            setIsPlaying(true);
          }
        } catch {
          if (!cancelled) {
            setIsPlaying(false);
          }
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
  }, [post.media]);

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

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    if (!nextMuted) {
      video.volume = 1;
    }
    setIsMuted(nextMuted);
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

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const media = post.media[0];
  if (!media) return null;

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#FAFAF8] text-neutral-950">
      {/* Top White Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-900 shadow-2xs transition hover:bg-neutral-100"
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

      {/* Responsive Light Theme Video Player Layout */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-0 pb-8 pt-0 sm:px-4 sm:py-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.85fr)] lg:gap-6 lg:px-6 lg:py-6">
        {/* Left: White-Framed Video Player Card with Yellow Controls */}
        <section className="flex flex-col space-y-3">
          <div className="overflow-hidden border-b border-neutral-200 bg-white shadow-xs sm:rounded-3xl sm:border">
            {/* Video Frame */}
            <div
              ref={stageRef}
              className="relative flex h-[62svh] min-h-[340px] max-h-[620px] w-full items-center justify-center overflow-hidden bg-neutral-950 lg:h-[68vh] lg:max-h-[680px]"
            >
              <video
                ref={videoRef}
                src={media.url}
                poster={media.thumbnailUrl}
                muted={isMuted}
                loop
                playsInline
                preload="auto"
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
                aria-label={`Video by @${post.authorHandle}`}
                className="h-full w-full cursor-pointer object-contain"
              />

              {/* Upper-Left Sound Toggle (Yellow Icon) */}
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute video" : "Mute video"}
                title={isMuted ? "Unmute" : "Mute"}
                className="absolute left-3.5 top-3.5 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#D99B00] shadow-md ring-1 ring-neutral-200 transition hover:scale-105 hover:bg-white"
              >
                {isMuted ? (
                  <VolumeX className="h-5 w-5" />
                ) : (
                  <Volume2 className="h-5 w-5" />
                )}
              </button>

              {/* Center Play Button Overlay when Paused (Yellow Icon) */}
              {!isPlaying && (
                <button
                  type="button"
                  onClick={() => void togglePlayPause()}
                  aria-label="Play video"
                  className="absolute left-1/2 top-1/2 z-20 inline-flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-[#E5A00D] shadow-xl ring-2 ring-[#FCBC0C] transition hover:scale-105 hover:bg-white"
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

              {/* Creator Identity (Pic, Name, @username) + Toggleable Captions Overlay inside Video Player */}
              {showCaptions && (
                <div className="absolute inset-x-3 bottom-3 z-20 max-h-36 overflow-y-auto rounded-2xl border border-white/15 bg-neutral-950/75 px-3.5 py-2.5 backdrop-blur-xs sm:inset-x-4 sm:max-h-40">
                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/${encodeURIComponent(post.authorHandle)}/profile`}
                      onClick={(e) => e.stopPropagation()}
                      className="shrink-0"
                    >
                      <UserAvatar
                        src={post.authorAvatar}
                        name={post.authorName}
                        handle={post.authorHandle}
                        shape={
                          post.authorBadge === "Business"
                            ? "business"
                            : "circle"
                        }
                        className="h-8 w-8 ring-white/30"
                        textClassName="text-[10px]"
                      />
                    </Link>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/${encodeURIComponent(post.authorHandle)}/profile`}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate text-xs font-extrabold text-white hover:underline"
                        >
                          {post.authorName}
                        </Link>
                        {post.authorBadge && (
                          <VerifiedTick
                            variant={
                              post.authorBadge === "Business"
                                ? "business"
                                : "creator"
                            }
                            className="h-3.5 w-3.5"
                          />
                        )}
                      </div>
                      <p className="truncate text-[10px] font-semibold text-neutral-300">
                        @{post.authorHandle}
                      </p>
                    </div>
                  </div>
                  {post.caption && (
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-white sm:text-sm">
                      {renderCaption(post.caption, true)}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* White Player Controls Deck with Yellow Icons */}
            <div className="border-t border-neutral-200 bg-white px-3.5 py-3 sm:px-5 sm:py-3.5">
              {/* Yellow Progress Scrubber */}
              <div className="mb-3 flex items-center gap-2.5">
                <span className="w-9 shrink-0 text-[11px] font-bold tabular-nums text-neutral-500">
                  {formatVideoClock(currentTime)}
                </span>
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
                <span className="w-9 shrink-0 text-right text-[11px] font-bold tabular-nums text-neutral-500">
                  {formatVideoClock(duration)}
                </span>
              </div>

              {/* Control Buttons (Yellow Icons on Clean White Surface) */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void togglePlayPause()}
                    aria-label={isPlaying ? "Pause video" : "Play video"}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-[#D99B00] transition hover:bg-amber-100"
                  >
                    {isPlaying ? (
                      <Pause className="h-5 w-5 fill-[#FCBC0C] text-[#D99B00]" />
                    ) : (
                      <Play className="ml-0.5 h-5 w-5 fill-[#FCBC0C] text-[#D99B00]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={toggleMute}
                    aria-label={isMuted ? "Unmute video" : "Mute video"}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-[#D99B00] transition hover:border-amber-300 hover:bg-amber-50"
                  >
                    {isMuted ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>

                  <span className="ml-1 hidden text-xs font-bold text-neutral-500 sm:inline">
                    {isPlaying ? "Playing" : "Paused"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCaptions((prev) => !prev)}
                    aria-pressed={showCaptions}
                    aria-label={
                      showCaptions ? "Hide captions" : "Show captions"
                    }
                    title={showCaptions ? "Hide captions" : "Show captions"}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-extrabold transition ${
                      showCaptions
                        ? "border-[#FCBC0C] bg-amber-50 text-[#A36D00]"
                        : "border-neutral-200 bg-[#FAFAF8] text-neutral-600 hover:border-amber-300 hover:bg-amber-50"
                    }`}
                  >
                    <Captions className="h-4 w-4 text-[#E5A00D]" />
                    <span>Captions</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleFullscreen}
                    aria-label="Fullscreen"
                    title="Fullscreen"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-[#D99B00] transition hover:border-amber-300 hover:bg-amber-50"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Owner-only Remaining Hours & Delete Bar (Yellow & Black Jomvera Theme) */}
          {viewer.isOwner && (
            <div className="mx-3 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-neutral-900/15 bg-white px-4 py-3 text-xs shadow-2xs sm:mx-0">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-950">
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
                onClick={() => void onDeleteOwnPost()}
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800 disabled:opacity-50"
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
        </section>

        {/* Right / Below: Clean White Creator Info, Captions, Actions & Replies */}
        <aside className="mx-3 flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs sm:mx-0 lg:max-h-[82vh]">
          {/* Creator Header */}
          <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-4 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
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
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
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
                      className="h-[17px] w-[17px]"
                    />
                  )}
                </div>
                <p className="truncate text-[11px] font-medium text-neutral-500">
                  @{post.authorHandle}
                  {post.authorCampus ? ` · ${post.authorCampus}` : ""} ·{" "}
                  {post.timestampLabel}
                </p>
              </div>
            </div>

            {!viewer.isOwner && (
              <button
                type="button"
                onClick={() => void onToggleFollow()}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                  isFollowing
                    ? "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50"
                    : "bg-neutral-950 text-white hover:bg-neutral-800"
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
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

          {/* Full Caption & Engagement Action Row */}
          <div className="border-b border-neutral-100 px-4 py-3.5 sm:px-5">
            {post.caption && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-neutral-900">
                {renderCaption(post.caption, false)}
              </p>
            )}

            {authPrompt && !viewer.isAuthenticated && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-bold text-amber-950">
                  <Lock className="h-3.5 w-3.5 text-[#A36D00]" />
                  <span>{authPrompt}</span>
                </span>
                <Link
                  href={loginHref}
                  className="rounded-full bg-neutral-950 px-3 py-1 text-[11px] font-extrabold text-white"
                >
                  Sign in
                </Link>
              </div>
            )}

            {actionError && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
              >
                {actionError}
              </p>
            )}

            <div className="mt-3 flex items-center justify-between gap-2 pt-1 text-xs font-bold text-neutral-600">
              <button
                type="button"
                onClick={() => void onToggleLike()}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 transition ${
                  isLiked
                    ? "bg-rose-50 text-rose-600"
                    : "hover:bg-neutral-100 hover:text-neutral-950"
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${
                    isLiked ? "fill-rose-600 text-rose-600" : ""
                  }`}
                />
                <span>{post.likesCount}</span>
              </button>

              <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-neutral-600">
                <MessageCircle className="h-4 w-4" />
                <span>{post.comments.length}</span>
              </span>

              <button
                type="button"
                onClick={() => void onToggleRepost()}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 transition ${
                  isReposted
                    ? "bg-emerald-50 text-emerald-700"
                    : "hover:bg-neutral-100 hover:text-neutral-950"
                }`}
              >
                <Repeat2 className="h-4 w-4" />
                <span>{post.repostsCount}</span>
              </button>

              <button
                type="button"
                onClick={onOpenShare}
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800"
              >
                <Share2 className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>{post.sharesCount}</span>
              </button>
            </div>
          </div>

          {/* Replies Thread */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAFAF8] px-4 py-4 sm:px-5">
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
              Replies ({post.comments.length})
            </h2>

            {post.comments.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No replies yet. Be the first to respond to this video.
              </p>
            ) : (
              post.comments.map((comment) => (
                <CommentThreadItem
                  key={comment.id}
                  comment={comment}
                  postId={post.id}
                  onReply={onReplyComment}
                  requireAuth={requireAuthForAction}
                />
              ))
            )}
          </div>

          {/* Reply Input */}
          <div className="border-t border-neutral-200 bg-white px-4 py-3 sm:px-5">
            {viewer.isAuthenticated ? (
              <form
                onSubmit={(e) => void onAddComment(e)}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => onCommentInputChange(e.target.value)}
                  placeholder="Write a reply..."
                  maxLength={1000}
                  className="flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-4 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                />
                <button
                  type="submit"
                  disabled={!commentInput.trim() || commentSubmitting}
                  aria-label="Send reply"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-40"
                >
                  {commentSubmitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-neutral-600">
                  Sign in to reply to @{post.authorHandle}.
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
        </aside>
      </main>
    </div>
  );
}
