"use client";

import React, { useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { PostCommentItem } from "@/lib/jomvera-social";
import { Heart, MessageCircle, Send } from "lucide-react";

const COMMENT_LIKES_KEY = "jomvera_comment_likes_v1";
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readIdSet(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function toggleStoredId(key: string, id: string, enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readIdSet(key);
    const next = enabled
      ? Array.from(new Set([...existing, id]))
      : existing.filter((item) => item !== id);
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function renderCommentContent(content: string) {
  return content.split(/(\s+)/).map((part, idx) => {
    if (/^@[a-zA-Z0-9_]+$/.test(part)) {
      const handle = part.slice(1).toLowerCase();
      return (
        <Link
          key={idx}
          href={`/${encodeURIComponent(handle)}/profile`}
          className="font-bold text-[#C98E00] hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface CommentThreadItemProps {
  comment: PostCommentItem;
  postId: string;
  onReply?: (replyContent: string) => void | Promise<void>;
  requireAuth?: (actionLabel: string) => boolean;
  variant?: "light" | "dark";
}

export default function CommentThreadItem({
  comment,
  postId,
  onReply,
  requireAuth,
  variant = "light",
}: CommentThreadItemProps) {
  const [liked, setLiked] = useState(() =>
    readIdSet(COMMENT_LIKES_KEY).includes(comment.id)
  );
  const [likesCount, setLikesCount] = useState<number>(() =>
    Math.max(0, comment.likesCount ?? 0)
  );
  const [repliesDelta, setRepliesDelta] = useState(0);

  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const displayReplies = (comment.repliesCount ?? 0) + repliesDelta;

  const handleToggleLike = () => {
    if (requireAuth && !requireAuth("like this comment")) return;
    const next = !liked;
    setLiked(next);
    setLikesCount((prev) => Math.max(0, prev + (next ? 1 : -1)));
    toggleStoredId(COMMENT_LIKES_KEY, comment.id, next);

    if (UUID_REGEX.test(postId) && UUID_REGEX.test(comment.id)) {
      void fetch(`/api/posts/${encodeURIComponent(postId)}/interactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "comment_like",
          commentId: comment.id,
          enabled: next,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { likesCount?: number } | null) => {
          if (data && typeof data.likesCount === "number") {
            setLikesCount(data.likesCount);
          }
        })
        .catch(() => {
          // Optimistic state already updated
        });
    }
  };

  const handleOpenReply = () => {
    if (requireAuth && !requireAuth("reply to this comment")) return;
    setReplyOpen((prev) => !prev);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requireAuth && !requireAuth("reply to this comment")) return;
    const trimmed = replyText.trim();
    if (!trimmed || replySubmitting) return;

    setReplySubmitting(true);
    try {
      const formatted = trimmed.startsWith(`@${comment.authorHandle}`)
        ? trimmed
        : `@${comment.authorHandle} ${trimmed}`;
      await onReply?.(formatted);
      setRepliesDelta((prev) => prev + 1);
      setReplyText("");
      setReplyOpen(false);
    } finally {
      setReplySubmitting(false);
    }
  };

  const profileHref = `/${encodeURIComponent(
    comment.authorHandle.toLowerCase()
  )}/profile`;

  return (
    <div id={`comment-${comment.id}`} className="flex items-start gap-2 sm:gap-2.5">
      <Link href={profileHref} className="shrink-0">
        <UserAvatar
          src={comment.authorAvatar}
          name={comment.authorName}
          handle={comment.authorHandle}
          className="h-7 w-7 sm:h-8 sm:w-8"
          textClassName="text-[10px]"
        />
      </Link>

      <div
        className={`min-w-0 flex-1 rounded-2xl border px-3 py-2 sm:px-3.5 sm:py-2.5 transition-colors ${
          variant === "dark"
            ? "border-white/10 bg-neutral-800/40"
            : "border-neutral-200/80 bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          {/* Left Column: Author, Comment Text, and Reply Button Only Underneath */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs">
              <Link
                href={profileHref}
                className={`truncate font-bold hover:underline ${
                  variant === "dark" ? "text-white" : "text-neutral-950"
                }`}
              >
                {comment.authorName}
              </Link>
              <span
                className={`truncate font-normal ${
                  variant === "dark" ? "text-neutral-400" : "text-neutral-400"
                }`}
              >
                @{comment.authorHandle} · {comment.createdAt}
              </span>
            </div>

            <p
              className={`mt-1 whitespace-pre-line break-words text-xs leading-relaxed ${
                variant === "dark" ? "text-neutral-200" : "text-neutral-800"
              }`}
            >
              {renderCommentContent(comment.content)}
            </p>

            {/* Reply Button Only Under the Comment */}
            <div className="mt-1.5 flex items-center">
              <button
                type="button"
                onClick={handleOpenReply}
                aria-expanded={replyOpen}
                aria-label={`Reply to @${comment.authorHandle}`}
                className={`jomvera-action-btn -ml-1.5 inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition ${
                  replyOpen
                    ? "bg-[#F5B800]/20 text-[#C98E00]"
                    : `text-neutral-500 hover:bg-[#F5B800]/18 hover:text-[#C98E00] ${
                        variant === "dark" ? "text-neutral-400" : ""
                      }`
                }`}
              >
                <MessageCircle className="h-3 w-3 shrink-0" />
                <span>
                  {displayReplies > 0 ? `Reply (${displayReplies})` : "Reply"}
                </span>
              </button>
            </div>
          </div>

          {/* Right-Hand-Side Straight Like Button (Horizontal & Mobile Responsive) */}
          <button
            type="button"
            onClick={handleToggleLike}
            aria-pressed={liked}
            aria-label={`Like @${comment.authorHandle}'s comment`}
            title={liked ? "Unlike comment" : "Like comment"}
            className={`jomvera-action-btn mt-0.5 flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold transition active:scale-95 ${
              liked
                ? "bg-[#F5B800]/18 text-[#C98E00]"
                : variant === "dark"
                  ? "text-neutral-400 hover:bg-white/10 hover:text-white"
                  : "text-neutral-400 hover:bg-[#F5B800]/18 hover:text-[#C98E00]"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${
                liked ? "fill-[#F5B800] text-[#C98E00] scale-110" : "scale-100"
              }`}
            />
            {likesCount > 0 && (
              <span className="tabular-nums leading-none min-w-[10px]">
                {likesCount}
              </span>
            )}
          </button>
        </div>

        {/* Inline Reply Input */}
        {replyOpen && (
          <form
            onSubmit={(e) => void handleSubmitReply(e)}
            className={`mt-2 flex items-center gap-1.5 border-t pt-2 ${
              variant === "dark" ? "border-white/10" : "border-neutral-100"
            }`}
          >
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to @${comment.authorHandle}...`}
              maxLength={1000}
              autoFocus
              className={`min-w-0 flex-1 rounded-full border px-3 py-1.5 text-xs outline-none transition-colors ${
                variant === "dark"
                  ? "border-white/10 bg-neutral-900/50 text-white focus:border-white/30"
                  : "border-neutral-200 bg-[#FAFAF8] text-neutral-900 focus:border-[#F5B800] focus:bg-white"
              }`}
            />
            <button
              type="submit"
              disabled={!replyText.trim() || replySubmitting}
              aria-label="Send reply"
              className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all ${
                variant === "dark"
                  ? "bg-white text-neutral-950 hover:bg-neutral-200"
                  : "bg-[#F5B800] text-neutral-950 hover:bg-[#FFD23F]"
              } disabled:opacity-40`}
            >
              <Send className="h-3 w-3" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
