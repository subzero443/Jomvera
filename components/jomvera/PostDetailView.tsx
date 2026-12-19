"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import SharePostModal from "@/components/jomvera/SharePostModal";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import CommentStickerPicker from "@/components/jomvera/CommentStickerPicker";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import UserAvatar from "@/components/jomvera/UserAvatar";
import CinemaVideoPlayer from "@/components/jomvera/CinemaVideoPlayer";
import { PostCommentItem, SocialPost } from "@/lib/jomvera-social";
import { socialStore } from "@/lib/jomvera-store";
import { PublicPostViewerContext } from "@/lib/posts/public-post";
import { downloadBrandedPostImage } from "@/lib/posts/download-post-image";
import { getPostPermalinkPath } from "@/lib/posts/share-utils";
import { formatRemainingAvailability } from "@/lib/media/video-expiry-helpers";
import {
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Heart,
  Loader2,
  Lock,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
  SmilePlus,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";

const subscribePublicHydration = () => () => {};
const getPublicClientHydrated = () => true;
const getPublicServerHydrated = () => false;

interface PublicPostViewProps {
  initialPost: SocialPost;
  source: "database" | "sample";
  viewer: PublicPostViewerContext;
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

export default function PublicPostView({
  initialPost,
  source,
  viewer,
}: PublicPostViewProps) {
  const router = useRouter();
  const [post, setPost] = useState<SocialPost>(initialPost);
  const [deletingPost, setDeletingPost] = useState(false);
  const [isLiked, setIsLiked] = useState(viewer.isLiked);
  const [isReposted, setIsReposted] = useState(viewer.isReposted);
  const [isSaved, setIsSaved] = useState(false);
  const [isFollowing, setIsFollowing] = useState(viewer.isFollowing);
  const [carouselIdx, setCarouselIdx] = useState(0);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setIsSaved(socialStore.getSavedPostIds().includes(post.id));
  }, [post.id]);

  const handleToggleSave = () => {
    const current = socialStore.getSavedPostIds();
    const nextSaved = !isSaved;
    const updated = nextSaved
      ? Array.from(new Set([...current, post.id]))
      : current.filter((id) => id !== post.id);
    socialStore.saveSavedPostIds(updated);
    setIsSaved(nextSaved);
  };

  const [shareOpen, setShareOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const [commentInput, setCommentInput] = useState("");
  const [commentStickerOpen, setCommentStickerOpen] = useState(false);
  const [pendingCommentStickerUrl, setPendingCommentStickerUrl] = useState<string | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [authPrompt, setAuthPrompt] = useState("");
  const [actionError, setActionError] = useState("");

  const postPath = getPostPermalinkPath(post.id);
  const loginHref = `/login?redirect=${encodeURIComponent(postPath)}`;
  const homeHref = viewer.username
    ? `/${encodeURIComponent(viewer.username)}/home`
    : "/home";

  const hasImageMedia =
    (post.contentType === "image" || post.contentType === "carousel") &&
    post.media.some((item) => item.type === "image");
  const hasVideoMedia = post.media.some((item) => item.type === "video");
  const isHydrated = useSyncExternalStore(
    subscribePublicHydration,
    getPublicClientHydrated,
    getPublicServerHydrated
  );
  const [viewNowMs] = useState<number>(() => Date.now());
  const remainingAvailability =
    isHydrated && viewer.isOwner && hasVideoMedia
      ? formatRemainingAvailability(post.expiresAt, viewNowMs)
      : null;

  const handleDeleteOwnPost = async () => {
    if (!viewer.isOwner || deletingPost) return;
    setDeletingPost(true);
    setActionError("");
    try {
      const response = await fetch(
        `/api/posts?id=${encodeURIComponent(post.id)}`,
        { method: "DELETE" }
      );
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Unable to delete this video post.");
      }
      const destination = viewer.username
        ? `/${encodeURIComponent(viewer.username)}/profile`
        : homeHref;
      router.replace(destination);
      router.refresh();
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "Unable to delete this post."
      );
      setDeletingPost(false);
    }
  };

  const requireAuthForAction = (actionLabel: string): boolean => {
    if (viewer.isAuthenticated) return true;
    setAuthPrompt(`Sign in to ${actionLabel} this post on Jomvera.`);
    return false;
  };

  const handleToggleLike = async () => {
    if (!requireAuthForAction("like")) return;
    setActionError("");
    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    setPost((prev) => ({
      ...prev,
      likesCount: Math.max(0, prev.likesCount + (nextLiked ? 1 : -1)),
    }));

    if (source !== "database") return;

    try {
      const response = await fetch(
        `/api/posts/${encodeURIComponent(post.id)}/interactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "like", enabled: nextLiked }),
        }
      );
      if (!response.ok) {
        throw new Error("Unable to update like.");
      }
    } catch {
      setIsLiked(!nextLiked);
      setPost((prev) => ({
        ...prev,
        likesCount: Math.max(0, prev.likesCount + (nextLiked ? -1 : 1)),
      }));
      setActionError("Could not update like right now. Please try again.");
    }
  };

  const handleToggleRepost = async () => {
    if (!requireAuthForAction("repost")) return;
    setActionError("");
    const nextReposted = !isReposted;
    setIsReposted(nextReposted);
    setPost((prev) => ({
      ...prev,
      repostsCount: Math.max(0, prev.repostsCount + (nextReposted ? 1 : -1)),
    }));

    if (source !== "database") return;

    try {
      const response = await fetch(
        `/api/posts/${encodeURIComponent(post.id)}/interactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "repost", enabled: nextReposted }),
        }
      );
      if (!response.ok) {
        throw new Error("Unable to update repost.");
      }
    } catch {
      setIsReposted(!nextReposted);
      setPost((prev) => ({
        ...prev,
        repostsCount: Math.max(0, prev.repostsCount + (nextReposted ? -1 : 1)),
      }));
      setActionError("Could not update repost right now. Please try again.");
    }
  };

  const handleToggleFollow = async () => {
    if (!requireAuthForAction(`follow @${post.authorHandle}`)) return;
    setActionError("");
    const nextFollowing = !isFollowing;
    setIsFollowing(nextFollowing);

    if (source !== "database") return;

    try {
      const response = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: post.authorHandle,
          enabled: nextFollowing,
        }),
      });
      if (!response.ok) {
        throw new Error("Unable to update follow status.");
      }
    } catch {
      setIsFollowing(!nextFollowing);
      setActionError("Could not update follow status right now.");
    }
  };

  const submitCommentText = async (rawText: string) => {
    if (!requireAuthForAction("comment on")) return;
    const trimmed = rawText.trim();
    if (!trimmed || commentSubmitting) return;

    setActionError("");
    setCommentSubmitting(true);

    try {
      if (source === "database") {
        const response = await fetch(
          `/api/posts/${encodeURIComponent(post.id)}/interactions`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "comment", content: trimmed }),
          }
        );
        const result: {
          comment?: {
            id: string;
            content: string;
            created_at: string;
            author?: {
              full_name: string | null;
              handle: string | null;
              avatar_url: string | null;
            } | null;
          };
          error?: string;
        } = await response.json();

        if (!response.ok || !result.comment) {
          throw new Error(result.error || "Unable to post comment.");
        }

        const newComment: PostCommentItem = {
          id: result.comment.id,
          authorName:
            result.comment.author?.full_name ||
            result.comment.author?.handle ||
            viewer.username ||
            "Jomvera member",
          authorHandle:
            result.comment.author?.handle || viewer.username || "member",
          authorAvatar: result.comment.author?.avatar_url || "",
          content: result.comment.content,
          createdAt: "Just now",
        };
        setPost((prev) => ({
          ...prev,
          commentsCount: prev.commentsCount + 1,
          comments: [...prev.comments, newComment],
        }));
      } else {
        const newComment: PostCommentItem = {
          id: `c-${Date.now()}`,
          authorName: viewer.username || "Jomvera member",
          authorHandle: viewer.username || "member",
          authorAvatar: "",
          content: trimmed,
          createdAt: "Just now",
        };
        setPost((prev) => ({
          ...prev,
          commentsCount: prev.commentsCount + 1,
          comments: [...prev.comments, newComment],
        }));
      }
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "Unable to add comment."
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentInput.trim();
    const stickerPart = pendingCommentStickerUrl
      ? `[sticker:${pendingCommentStickerUrl}]`
      : "";
    const composed = [trimmed, stickerPart].filter(Boolean).join("\n");
    if (!composed) return;
    await submitCommentText(composed);
    setCommentInput("");
    setPendingCommentStickerUrl(null);
    setCommentStickerOpen(false);
  };

  const handleDownload = async () => {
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
          : "Unable to generate downloadable image."
      );
    } finally {
      setDownloading(false);
    }
  };

  if (hasVideoMedia || hasImageMedia) {
    return (
      <>
        <CinemaVideoPlayer
          post={post}
          viewer={viewer}
          homeHref={homeHref}
          loginHref={loginHref}
          isLiked={isLiked}
          isReposted={isReposted}
          isFollowing={isFollowing}
          authPrompt={authPrompt}
          actionError={actionError}
          commentInput={commentInput}
          commentSubmitting={commentSubmitting}
          deletingPost={deletingPost}
          remainingAvailability={remainingAvailability}
          onCommentInputChange={setCommentInput}
          onToggleLike={handleToggleLike}
          onToggleRepost={handleToggleRepost}
          onToggleFollow={handleToggleFollow}
          onAddComment={handleAddComment}
          onReplyComment={(replyContent) => submitCommentText(replyContent)}
          requireAuthForAction={requireAuthForAction}
          onOpenShare={() => setShareOpen(true)}
          onDeleteOwnPost={handleDeleteOwnPost}
        />
        <SharePostModal
          post={post}
          isOpen={shareOpen}
          onClose={() => setShareOpen(false)}
          imageIndex={carouselIdx}
          onShared={() =>
            setPost((prev) => ({
              ...prev,
              sharesCount: prev.sharesCount + 1,
            }))
          }
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      {/* Top Jomvera Brand Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {viewer.isAuthenticated && (
              <Link
                href={homeHref}
                aria-label="Back to Home"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 transition hover:bg-neutral-100"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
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

      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Main Post Card */}
        <article className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs">
          {/* Creator Header */}
          <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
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
                  className="h-12 w-12"
                />
              </Link>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    href={`/${encodeURIComponent(post.authorHandle)}/profile`}
                    className="truncate text-base font-extrabold text-neutral-950 hover:underline"
                  >
                    {post.authorName}
                  </Link>
                  {post.authorBadge && (
                    <VerifiedTick
                      variant={
                        post.authorBadge === "Business" ? "business" : "creator"
                      }
                      className="h-[19px] w-[19px]"
                    />
                  )}
                </div>
                <p className="truncate text-xs font-medium text-neutral-500">
                  @{post.authorHandle}
                  {post.authorCampus ? ` · ${post.authorCampus}` : ""} ·{" "}
                  {post.timestampLabel}
                </p>
              </div>
            </div>

            {!viewer.isOwner && (
              <button
                type="button"
                onClick={() => void handleToggleFollow()}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition ${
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

          {/* Caption & Media */}
          <div className="px-5 py-5 sm:px-6">
            <p className="whitespace-pre-line text-base leading-relaxed text-neutral-900 sm:text-[17px]">
              {renderRichCaption(post.caption)}
            </p>

            {hasImageMedia && (
              <div className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950">
                {post.contentType === "image" && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.media[0].url}
                    alt={post.media[0].alt || `Post by @${post.authorHandle}`}
                    className="max-h-[34rem] w-full object-contain bg-neutral-950"
                  />
                )}

                {post.contentType === "carousel" && (
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.media[carouselIdx]?.url || post.media[0].url}
                      alt={
                        post.media[carouselIdx]?.alt ||
                        `Slide ${carouselIdx + 1} by @${post.authorHandle}`
                      }
                      className="max-h-[34rem] w-full object-contain bg-neutral-950"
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
                          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-neutral-950/75 p-2 text-white hover:bg-neutral-950"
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
                          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-neutral-950/75 p-2 text-white hover:bg-neutral-950"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {hasVideoMedia && post.media[0] && (
              <div className="mt-4 space-y-2.5">
                <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950">
                  <video
                    src={post.media[0].url}
                    poster={post.media[0].thumbnailUrl}
                    controls
                    playsInline
                    preload="none"
                    aria-label={`Video post by @${post.authorHandle}`}
                    className="max-h-[34rem] w-full bg-black object-contain"
                  />
                </div>

                {viewer.isOwner && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-4 py-2.5 text-xs ${
                      remainingAvailability?.isUrgent
                        ? "border-amber-200 bg-amber-50 text-amber-950"
                        : "border-neutral-200 bg-[#FAFAF8] text-neutral-700"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <Clock className="h-4 w-4 text-[#A36D00]" />
                      <span>
                        {remainingAvailability
                          ? remainingAvailability.hoursRemainingLabel
                          : "Your video post"}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={deletingPost}
                      onClick={() => void handleDeleteOwnPost()}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      {deletingPost ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {deletingPost ? "Deleting..." : "Delete video"}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Auth prompt banner for logged-out interactions */}
            {authPrompt && !viewer.isAuthenticated && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                  <Lock className="h-4 w-4 text-[#A36D00]" />
                  <span>{authPrompt}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={loginHref}
                    className="rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-extrabold text-white"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-extrabold text-neutral-900"
                  >
                    Sign up
                  </Link>
                </div>
              </div>
            )}

            {(actionError || downloadError) && (
              <p
                role="alert"
                className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800"
              >
                {actionError || downloadError}
              </p>
            )}

            {/* Action Bar */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-neutral-100 pt-4 text-xs font-bold text-neutral-600">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  aria-pressed={isLiked}
                  title={isLiked ? "Unlike" : "Like"}
                  onClick={() => void handleToggleLike()}
                  className={`jomvera-action-btn jomvera-btn-like inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 ${
                    isLiked ? "is-active" : ""
                  }`}
                >
                  <Heart className="h-4 w-4" />
                  <span className="tabular-nums">{post.likesCount}</span>
                </button>

                <button
                  type="button"
                  title="Jump to comments"
                  onClick={() => {
                    commentInputRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "center",
                    });
                    commentInputRef.current?.focus();
                  }}
                  className="jomvera-action-btn jomvera-btn-comment inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span className="tabular-nums">{post.comments.length}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={isReposted}
                  title={isReposted ? "Undo repost" : "Repost"}
                  onClick={() => void handleToggleRepost()}
                  className={`jomvera-action-btn jomvera-btn-repost inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 ${
                    isReposted ? "is-active" : ""
                  }`}
                >
                  <Repeat2 className="h-4 w-4" />
                  <span className="tabular-nums">{post.repostsCount}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={isSaved}
                  title={isSaved ? "Saved to profile" : "Save post"}
                  onClick={handleToggleSave}
                  className={`jomvera-action-btn jomvera-btn-save inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 ${
                    isSaved ? "is-active" : ""
                  }`}
                >
                  <Bookmark className="h-4 w-4" />
                  <span>{isSaved ? "Saved" : "Save"}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  disabled={downloading}
                  className={`jomvera-action-btn jomvera-btn-download inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-extrabold text-neutral-900 disabled:opacity-60 ${
                    downloaded ? "is-active" : ""
                  }`}
                >
                  {downloading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : downloaded ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {downloading
                      ? "Saving..."
                      : downloaded
                        ? "Downloaded"
                        : hasImageMedia
                          ? "Download"
                          : "Save Card"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="jomvera-comment-send inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#F5B800]" />
                  <span>Share ({post.sharesCount})</span>
                </button>
              </div>
            </div>
          </div>

          {/* Redesigned Comments Section */}
          <section className="jomvera-comments-panel border-t border-neutral-200 bg-[#FAFAF8] px-5 py-5 sm:px-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-sky-500/12 text-sky-600">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <h2 className="text-sm font-extrabold tracking-tight text-neutral-950">
                  Replies
                </h2>
                <span className="rounded-full bg-neutral-200/80 px-2.5 py-0.5 text-[11px] font-extrabold tabular-nums text-neutral-700">
                  {post.comments.length}
                </span>
              </div>
              <span className="text-[11px] font-medium text-neutral-400">
                Join the thread
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {post.comments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-200 bg-white/75 px-5 py-7 text-center">
                  <MessageCircle className="mx-auto h-6 w-6 text-neutral-300" />
                  <p className="mt-2 text-xs font-extrabold text-neutral-800">
                    No replies yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Be the first to respond to @{post.authorHandle} on Jomvera.
                  </p>
                </div>
              ) : (
                post.comments.map((comment) => (
                  <CommentThreadItem
                    key={comment.id}
                    comment={comment}
                    postId={post.id}
                    onReply={(replyContent) => submitCommentText(replyContent)}
                    requireAuth={requireAuthForAction}
                  />
                ))
              )}
            </div>

            {viewer.isAuthenticated ? (
              <form
                onSubmit={(e) => void handleAddComment(e)}
                className="mt-4"
              >
                <CommentStickerPicker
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

                <div className="jomvera-comment-composer flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white py-1.5 pl-2 pr-1.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setCommentStickerOpen((prev) => !prev)}
                    aria-label="Add sticker or emoji"
                    title="Stickers & upload sticker"
                    className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
                      commentStickerOpen || pendingCommentStickerUrl
                        ? "bg-amber-100 text-[#A36D00]"
                        : "text-neutral-500 hover:bg-amber-50 hover:text-[#C98E00]"
                    }`}
                  >
                    <SmilePlus className="h-4 w-4" />
                  </button>
                  <input
                    ref={commentInputRef}
                    type="text"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Write a reply or add a sticker..."
                    maxLength={1000}
                    className="min-w-0 flex-1 bg-transparent py-1 text-xs text-neutral-950 placeholder:text-neutral-400 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={
                      (!commentInput.trim() && !pendingCommentStickerUrl) ||
                      commentSubmitting
                    }
                    aria-label="Send reply"
                    className="jomvera-comment-send inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {commentSubmitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3">
                <p className="text-xs font-semibold text-neutral-600">
                  Sign in to like, reply, repost, or follow @{post.authorHandle}.
                </p>
                <Link
                  href={loginHref}
                  className="rounded-full bg-[#FCBC0C] px-4 py-1.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#e5a800]"
                >
                  Sign in to reply
                </Link>
              </div>
            )}
          </section>
        </article>

        {/* Subtle Brand Footer */}
        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-neutral-200 bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <JomveraLogo size="xs" whiteBg={false} href="/" />
            <p className="text-xs font-medium text-neutral-500">
              Campus content, creators, businesses &amp; opportunities.
            </p>
          </div>
          {!viewer.isAuthenticated && (
            <Link
              href="/register"
              className="text-xs font-extrabold text-[#A36D00] hover:underline"
            >
              Create free account →
            </Link>
          )}
        </footer>
      </main>

      <SharePostModal
        post={post}
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        imageIndex={carouselIdx}
        onShared={() =>
          setPost((prev) => ({
            ...prev,
            sharesCount: prev.sharesCount + 1,
          }))
        }
      />
    </div>
  );
}
