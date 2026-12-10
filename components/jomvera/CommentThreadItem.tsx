"use client";

import React, { useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { PostCommentItem } from "@/lib/jomvera-social";
import { getPostPermalinkUrl } from "@/lib/posts/share-utils";
import {
  Check,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Share2,
} from "lucide-react";

const COMMENT_LIKES_KEY = "jomvera_comment_likes_v1";
const COMMENT_REPOSTS_KEY = "jomvera_comment_reposts_v1";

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

interface CommentThreadItemProps {
  comment: PostCommentItem;
  postId: string;
  onReply?: (replyContent: string) => void | Promise<void>;
  requireAuth?: (actionLabel: string) => boolean;
}

export default function CommentThreadItem({
  comment,
  postId,
  onReply,
  requireAuth,
}: CommentThreadItemProps) {
  const [liked, setLiked] = useState(() =>
    readIdSet(COMMENT_LIKES_KEY).includes(comment.id)
  );
  const [reposted, setReposted] = useState(() =>
    readIdSet(COMMENT_REPOSTS_KEY).includes(comment.id)
  );
  const [repliesDelta, setRepliesDelta] = useState(0);
  const [sharesDelta, setSharesDelta] = useState(0);
  const [shareCopied, setShareCopied] = useState(false);

  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);

  const baseLikes = comment.likesCount ?? 0;
  const baseReposts = comment.repostsCount ?? 0;
  const baseReplies = comment.repliesCount ?? 0;
  const baseShares = comment.sharesCount ?? 0;

  const displayLikes = baseLikes + (liked ? 1 : 0);
  const displayReposts = baseReposts + (reposted ? 1 : 0);
  const displayReplies = baseReplies + repliesDelta;
  const displayShares = baseShares + sharesDelta;

  const handleToggleLike = () => {
    if (requireAuth && !requireAuth("like this comment")) return;
    const next = !liked;
    setLiked(next);
    toggleStoredId(COMMENT_LIKES_KEY, comment.id, next);
  };

  const handleToggleRepost = () => {
    if (requireAuth && !requireAuth("repost this comment")) return;
    const next = !reposted;
    setReposted(next);
    toggleStoredId(COMMENT_REPOSTS_KEY, comment.id, next);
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

  const handleShareComment = async () => {
    const shareUrl = `${getPostPermalinkUrl(postId)}#comment-${encodeURIComponent(
      comment.id
    )}`;
    const shareText = `"${comment.content.slice(0, 140)}" — @${
      comment.authorHandle
    } on Jomvera`;

    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({
          title: `Reply by @${comment.authorHandle} on Jomvera`,
          text: shareText,
          url: shareUrl,
        });
        setSharesDelta((prev) => prev + 1);
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else if (typeof document !== "undefined") {
        const input = document.createElement("textarea");
        input.value = shareUrl;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }

      setSharesDelta((prev) => prev + 1);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      // Ignore cancelled share sheet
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

      <div className="min-w-0 flex-1 rounded-2xl border border-neutral-200/80 bg-white px-2.5 py-2 sm:px-3.5 sm:py-2.5">
        <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs">
          <Link
            href={profileHref}
            className="truncate font-bold text-neutral-950 hover:underline"
          >
            {comment.authorName}
          </Link>
          <span className="truncate font-normal text-neutral-400">
            @{comment.authorHandle} · {comment.createdAt}
          </span>
        </div>

        <p className="mt-1 whitespace-pre-line break-words text-xs leading-relaxed text-neutral-800">
          {comment.content}
        </p>

        {/* Action bar beneath every comment: Comment, Repost, Like, Share */}
        <div className="mt-2 -mx-1 flex items-center justify-between gap-0.5 border-t border-neutral-100 pt-1.5 text-[10.5px] font-semibold text-neutral-500 sm:-mx-1.5 sm:gap-1 sm:text-[11px]">
          <button
            type="button"
            onClick={handleOpenReply}
            aria-expanded={replyOpen}
            aria-label={`Comment on @${comment.authorHandle}'s reply`}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1 py-1 transition sm:px-2 ${
              replyOpen
                ? "bg-amber-50 text-[#A36D00]"
                : "hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5 shrink-0" />
            <span>{displayReplies > 0 ? displayReplies : "Comment"}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleRepost}
            aria-pressed={reposted}
            aria-label={`Repost @${comment.authorHandle}'s comment`}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1 py-1 transition sm:px-2 ${
              reposted
                ? "bg-emerald-50 text-emerald-700"
                : "hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <Repeat2 className="h-3.5 w-3.5 shrink-0" />
            <span>{displayReposts > 0 ? displayReposts : "Repost"}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleLike}
            aria-pressed={liked}
            aria-label={`Like @${comment.authorHandle}'s comment`}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1 py-1 transition sm:px-2 ${
              liked
                ? "bg-rose-50 text-rose-600"
                : "hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 shrink-0 ${
                liked ? "fill-rose-600 text-rose-600" : ""
              }`}
            />
            <span>{displayLikes > 0 ? displayLikes : "Like"}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShareComment()}
            aria-label={`Share @${comment.authorHandle}'s comment`}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1 py-1 transition sm:px-2 ${
              shareCopied
                ? "bg-emerald-50 text-emerald-700"
                : "hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            {shareCopied ? (
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Share2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>
              {shareCopied
                ? "Copied"
                : displayShares > 0
                ? displayShares
                : "Share"}
            </span>
          </button>
        </div>

        {/* Inline Reply Input */}
        {replyOpen && (
          <form
            onSubmit={(e) => void handleSubmitReply(e)}
            className="mt-2 flex items-center gap-1.5"
          >
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to @${comment.authorHandle}...`}
              maxLength={1000}
              autoFocus
              className="min-w-0 flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1.5 text-xs text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!replyText.trim() || replySubmitting}
              aria-label="Send reply"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-40"
            >
              <Send className="h-3 w-3" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
