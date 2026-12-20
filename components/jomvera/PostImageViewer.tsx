"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import type { PostCommentItem } from "@/lib/jomvera-social";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageCircle,
  Send,
  X,
} from "lucide-react";

interface ViewerImageItem {
  url: string;
  alt?: string;
}

interface PostImageViewerProps {
  postId: string;
  authorName: string;
  authorHandle: string;
  caption?: string;
  images: ViewerImageItem[];
  initialIndex?: number;
  initialComments?: PostCommentItem[];
  initialCommentsCount?: number;
  isAuthenticated?: boolean;
}

export default function PostImageViewer({
  postId,
  authorName,
  authorHandle,
  caption,
  images,
  initialIndex = 0,
  initialComments = [],
  initialCommentsCount = 0,
  isAuthenticated = false,
}: PostImageViewerProps) {
  const router = useRouter();
  const safeInitial =
    initialIndex >= 0 && initialIndex < images.length ? initialIndex : 0;
  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<PostCommentItem[]>(initialComments);
  const [commentsCount, setCommentsCount] = useState(
    Math.max(initialCommentsCount, initialComments.length)
  );
  const [commentInput, setCommentInput] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentError, setCommentError] = useState("");
  const touchStartXRef = useRef<number | null>(null);

  const postPath = `/post/${encodeURIComponent(postId)}`;
  const loginHref = `/login?redirect=${encodeURIComponent(`${postPath}/image`)}`;
  const total = images.length;
  const currentImage = images[currentIndex] || images[0];

  const handleBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(postPath);
    }
  }, [postPath, router]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev === 0 ? total - 1 : prev - 1));
  }, [total]);

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setCurrentIndex((prev) => (prev === total - 1 ? 0 : prev + 1));
  }, [total]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (commentsOpen) setCommentsOpen(false);
        else handleBack();
      } else if (!commentsOpen && e.key === "ArrowLeft") {
        goPrev();
      } else if (!commentsOpen && e.key === "ArrowRight") {
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commentsOpen, goNext, goPrev, handleBack]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || total <= 1) return;
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX !== "number") return;
    const delta = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 40) return;
    if (delta > 0) goPrev();
    else goNext();
  };

  const submitCommentText = async (rawText: string) => {
    const content = rawText.trim();
    if (!content || commentSubmitting) return;
    if (!isAuthenticated) {
      router.push(loginHref);
      return;
    }

    setCommentError("");
    setCommentSubmitting(true);
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(postId)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        comment?: {
          id?: string;
          content?: string;
          created_at?: string;
          likes_count?: number;
          author?: {
            full_name?: string | null;
            handle?: string | null;
            avatar_url?: string | null;
          } | null;
        };
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || "Unable to post reply.");
      }

      const nextComment: PostCommentItem = {
        id: data.comment?.id || `local-${Date.now()}`,
        authorName:
          data.comment?.author?.full_name ||
          data.comment?.author?.handle ||
          "You",
        authorHandle: data.comment?.author?.handle || "member",
        authorAvatar: data.comment?.author?.avatar_url || "",
        content: data.comment?.content || content,
        createdAt: "Just now",
        likesCount: Number(data.comment?.likes_count || 0),
      };

      setComments((prev) => [...prev, nextComment]);
      setCommentsCount((prev) => prev + 1);
      setCommentInput("");
    } catch (err: unknown) {
      setCommentError(
        err instanceof Error ? err.message : "Unable to post reply."
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  if (!currentImage) {
    return null;
  }

  const displayCount = Math.max(commentsCount, comments.length);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-[#0C0C10] via-[#16161D] to-[#09090C] text-white select-none">
      {/* Transparent Glass Navigation Header (matches VideoPlayerView) */}
      <header className="jomvera-vp-header-dark z-30 shrink-0 border-b border-white/14 bg-neutral-900/72 backdrop-blur-2xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              title="Back"
              className="jomvera-vp-back-ios inline-flex h-9 shrink-0 cursor-pointer items-center gap-0.5 rounded-full pl-2 pr-3 text-xs font-bold text-white shadow-[0_6px_18px_rgba(0,0,0,0.28)] backdrop-blur-2xl transition active:scale-95"
            >
              <ChevronLeft className="-ml-0.5 h-5 w-5 stroke-[2.6]" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <Link
              href={`/${encodeURIComponent(authorHandle)}/profile`}
              className="min-w-0 truncate"
            >
              <p className="truncate text-xs font-extrabold leading-tight text-white sm:text-sm">
                {authorName}
              </p>
              <p className="truncate text-[11px] font-semibold text-white/60">
                @{authorHandle}
              </p>
            </Link>
          </div>

          {/* Upper-Right Image Count Badge */}
          <div
            aria-live="polite"
            aria-label={`Image ${currentIndex + 1} of ${total}`}
            className="shrink-0 rounded-full border border-white/20 bg-white/12 px-3.5 py-1.5 text-xs font-black tracking-wide tabular-nums text-white backdrop-blur-md"
          >
            {currentIndex + 1} / {total}
          </div>
        </div>
      </header>

      {/* Center Full-Screen Image Stage */}
      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex min-h-0 flex-1 items-center justify-center px-2 py-3 sm:px-14"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentImage.url}
          alt={currentImage.alt || `Photo ${currentIndex + 1} of ${total}`}
          draggable={false}
          className="max-h-[76vh] w-auto max-w-full rounded-2xl object-contain shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
        />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-neutral-900/60 text-white backdrop-blur-xl transition hover:bg-white/25 active:scale-95 sm:left-5"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-neutral-900/60 text-white backdrop-blur-xl transition hover:bg-white/25 active:scale-95 sm:right-5"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </main>

      {/* Bottom Transparent Glass Bar: Thumbnails · Caption · Replies Trigger */}
      <footer className="border-t border-white/12 bg-neutral-900/65 px-4 pb-4 pt-3 backdrop-blur-2xl sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-2.5">
          {total > 1 && (
            <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`View image ${idx + 1} of ${total}`}
                  className={`relative h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-lg transition ${
                    idx === currentIndex
                      ? "ring-2 ring-[#FCBC0C] opacity-100 scale-105"
                      : "opacity-55 hover:opacity-85"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt || `Thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {caption && (
            <p className="line-clamp-2 max-w-xl text-center text-xs leading-relaxed text-white/85 sm:text-sm">
              {caption}
            </p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-extrabold text-white backdrop-blur-xl transition hover:border-white/35 hover:bg-white/20 active:scale-95"
            >
              <MessageCircle className="h-4 w-4 text-sky-300" />
              <span>Replies</span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-black tabular-nums">
                {displayCount}
              </span>
            </button>

            <Link
              href={postPath}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-neutral-800/75 px-4 py-2 text-xs font-bold text-white/85 backdrop-blur-xl transition hover:bg-white hover:text-neutral-950"
            >
              <span>Open Post</span>
            </Link>
          </div>
        </div>
      </footer>

      {/* Transparent Glass Comments / Replies Drawer (matches VideoPlayerView) */}
      {commentsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image replies"
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/65 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCommentsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/14 bg-neutral-900/95 shadow-[0_24px_70px_rgba(0,0,0,0.68)] backdrop-blur-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-black text-white">Replies</h2>
                    <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-white/90">
                      {displayCount}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-neutral-400">
                    @{authorHandle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCommentsOpen(false)}
                aria-label="Close comments"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition-all duration-200 hover:rotate-90 hover:bg-white hover:text-neutral-950 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-transparent px-4 py-4 sm:px-5">
              {comments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-5 py-8 text-center">
                  <MessageCircle className="mx-auto h-6 w-6 text-white/25" />
                  <p className="mt-2 text-xs font-extrabold text-white/85">
                    No replies yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Be the first to drop a reply on this photo.
                  </p>
                </div>
              ) : (
                comments.map((comment) => (
                  <CommentThreadItem
                    key={comment.id}
                    comment={comment}
                    postId={postId}
                    variant="dark"
                    onReply={(replyText) => submitCommentText(replyText)}
                    requireAuth={() => {
                      if (!isAuthenticated) {
                        router.push(loginHref);
                        return false;
                      }
                      return true;
                    }}
                  />
                ))
              )}
            </div>

            <div className="border-t border-white/10 bg-neutral-950/35 px-4 py-3 sm:px-5">
              {commentError && (
                <p
                  role="alert"
                  className="mb-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-200"
                >
                  {commentError}
                </p>
              )}

              {isAuthenticated ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submitCommentText(commentInput);
                  }}
                >
                  <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-1 pl-4 pr-1 transition hover:border-[#FCBC0C]/45 focus-within:border-[#FCBC0C] focus-within:bg-white/[0.09] focus-within:ring-2 focus-within:ring-[#FCBC0C]/20">
                    <input
                      type="text"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder="Write a reply..."
                      maxLength={1000}
                      className="min-w-0 flex-1 bg-transparent py-1 text-xs text-white placeholder:text-neutral-400 outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!commentInput.trim() || commentSubmitting}
                      aria-label="Send reply"
                      className="jomvera-comment-send inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      {commentSubmitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-neutral-400">
                    Sign in to reply to @{authorHandle}.
                  </p>
                  <Link
                    href={loginHref}
                    className="rounded-full bg-[#FCBC0C] px-4 py-1.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#ffd23f]"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
