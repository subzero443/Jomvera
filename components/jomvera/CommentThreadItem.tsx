"use client";

import React, { useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { PostCommentItem } from "@/lib/jomvera-social";
import { parseCommentStickers } from "@/components/jomvera/CommentStickerPicker";
import { socialStore } from "@/lib/jomvera-store";
import { Heart, MessageCircle, Pencil, Send } from "lucide-react";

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
  const { text, stickerUrls } = parseCommentStickers(content);
  return (
    <div className="space-y-1.5">
      {text && (
        <div>
          {text.split(/(\s+)/).map((part, idx) => {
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
          })}
        </div>
      )}
      {stickerUrls.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {stickerUrls.map((url, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${url}-${idx}`}
              src={url}
              alt="Comment sticker"
              loading="lazy"
              className="max-h-28 w-auto rounded-2xl object-contain"
            />
          ))}
        </div>
      )}
    </div>
  );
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
  const [displayedContent, setDisplayedContent] = useState(comment.content);
  const [editing, setEditing] = useState(false);
  const [editDraft, setEditDraft] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const currentHandle =
    typeof window !== "undefined"
      ? (socialStore.getSettings().currentUsername || "").trim().toLowerCase()
      : "";
  const isOwnComment =
    Boolean(currentHandle) &&
    currentHandle === (comment.authorHandle || "").trim().toLowerCase();

  const handleOpenEdit = () => {
    const parsed = parseCommentStickers(displayedContent);
    setEditDraft(parsed.text);
    setEditError("");
    setEditing(true);
    setReplyOpen(false);
  };

  const handleSaveEdit = async () => {
    if (editSaving) return;
    const parsed = parseCommentStickers(displayedContent);
    const trimmed = editDraft.trim();
    const stickerSuffix = parsed.stickerUrls
      .map((u) => `[sticker:${u}]`)
      .join("\n");
    const nextContent = [trimmed, stickerSuffix].filter(Boolean).join("\n");
    if (!nextContent) {
      setEditError("Comment text cannot be empty.");
      return;
    }

    setEditSaving(true);
    setEditError("");
    try {
      if (UUID_REGEX.test(postId) && UUID_REGEX.test(comment.id)) {
        const res = await fetch(
          `/api/posts/${encodeURIComponent(postId)}/interactions`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              commentId: comment.id,
              content: nextContent,
            }),
          }
        );
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setEditError(data.error || "Unable to edit comment.");
          return;
        }
      }
      setDisplayedContent(nextContent);
      setEditing(false);
    } catch {
      setEditError("Unable to edit comment. Please try again.");
    } finally {
      setEditSaving(false);
    }
  };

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
    <div
      id={`comment-${comment.id}`}
      className="group/comment flex items-start gap-2.5"
    >
      <Link
        href={profileHref}
        className="mt-0.5 shrink-0 rounded-full transition-transform duration-200 group-hover/comment:scale-105"
      >
        <UserAvatar
          src={comment.authorAvatar}
          name={comment.authorName}
          handle={comment.authorHandle}
          className="h-8 w-8 ring-2 ring-transparent transition group-hover/comment:ring-[#F5B800]/50"
          textClassName="text-[10px]"
        />
      </Link>

      <div
        className={`min-w-0 flex-1 rounded-2xl border px-3.5 py-2.5 ${
          variant === "dark"
            ? "jomvera-comment-card-dark border-white/12 bg-white/[0.05]"
            : "jomvera-comment-card border-neutral-200/85 bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          {/* Left Column: Author, Comment Text, and Reply Button */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs">
              <Link
                href={profileHref}
                className={`truncate font-extrabold tracking-tight hover:underline ${
                  variant === "dark" ? "text-white" : "text-neutral-950"
                }`}
              >
                {comment.authorName}
              </Link>
              <span
                className={`truncate text-[11px] font-medium ${
                  variant === "dark" ? "text-neutral-400" : "text-neutral-400"
                }`}
              >
                @{comment.authorHandle} · {comment.createdAt}
              </span>
            </div>

            {editing ? (
              <div className="mt-1.5 space-y-1.5">
                <input
                  type="text"
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  maxLength={1000}
                  className={`w-full rounded-xl border px-3 py-1.5 text-xs outline-none ${
                    variant === "dark"
                      ? "border-white/20 bg-white/10 text-white focus:border-[#FCBC0C]"
                      : "border-neutral-300 bg-[#FAFAF8] text-neutral-950 focus:border-neutral-950"
                  }`}
                />
                {editError && (
                  <p role="alert" className="text-[10.5px] font-bold text-rose-500">
                    {editError}
                  </p>
                )}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={editSaving}
                    onClick={() => void handleSaveEdit()}
                    className="cursor-pointer rounded-full bg-[#FCBC0C] px-3 py-1 text-[10.5px] font-black text-neutral-950 disabled:opacity-60"
                  >
                    {editSaving ? "Saving..." : "Save"}
                  </button>
                  <button
                    type="button"
                    disabled={editSaving}
                    onClick={() => {
                      setEditing(false);
                      setEditError("");
                    }}
                    className="cursor-pointer rounded-full border border-neutral-300 px-3 py-1 text-[10.5px] font-bold text-neutral-500 hover:text-neutral-900"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p
                className={`mt-1 whitespace-pre-line break-words text-[13px] leading-relaxed ${
                  variant === "dark" ? "text-neutral-100" : "text-neutral-800"
                }`}
              >
                {renderCommentContent(displayedContent)}
              </p>
            )}

            {/* Reply & Edit Buttons Under Comment */}
            <div className="mt-1.5 flex items-center gap-1">
              <button
                type="button"
                onClick={handleOpenReply}
                aria-expanded={replyOpen}
                aria-label={`Reply to @${comment.authorHandle}`}
                className={`jomvera-action-btn jomvera-btn-comment -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  replyOpen
                    ? "is-active"
                    : variant === "dark"
                      ? "text-neutral-300"
                      : "text-neutral-500"
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {displayReplies > 0 ? `Reply (${displayReplies})` : "Reply"}
                </span>
              </button>

              {isOwnComment && !editing && (
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  aria-label="Edit comment"
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold transition ${
                    variant === "dark"
                      ? "text-neutral-300 hover:text-[#FCBC0C]"
                      : "text-neutral-500 hover:text-[#A36D00]"
                  }`}
                >
                  <Pencil className="h-3 w-3 shrink-0" />
                  <span>Edit</span>
                </button>
              )}
            </div>
          </div>

          {/* Right-Hand-Side Like Pill (Rose Pop Hover) */}
          <button
            type="button"
            onClick={handleToggleLike}
            aria-pressed={liked}
            aria-label={`Like @${comment.authorHandle}'s comment`}
            title={liked ? "Unlike comment" : "Like comment"}
            className={`jomvera-action-btn jomvera-btn-like mt-0.5 flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold ${
              liked
                ? "is-active"
                : variant === "dark"
                  ? "text-neutral-300"
                  : "text-neutral-400"
            }`}
          >
            <Heart className="h-3.5 w-3.5 shrink-0" />
            {likesCount > 0 && (
              <span className="min-w-[10px] tabular-nums leading-none">
                {likesCount}
              </span>
            )}
          </button>
        </div>

        {/* Inline Reply Input */}
        {replyOpen && (
          <form
            onSubmit={(e) => void handleSubmitReply(e)}
            className={`mt-2.5 border-t pt-2.5 ${
              variant === "dark" ? "border-white/10" : "border-neutral-100"
            }`}
          >
            <div
              className={`flex items-center gap-1.5 rounded-full border py-1 pl-3 pr-1 transition ${
                variant === "dark"
                  ? "border-white/15 bg-neutral-950/60 focus-within:border-[#FCBC0C]/70 focus-within:ring-2 focus-within:ring-[#FCBC0C]/20"
                  : "jomvera-comment-composer border-neutral-200 bg-[#FAFAF8]"
              }`}
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Reply to @${comment.authorHandle}...`}
                maxLength={1000}
                autoFocus
                className={`min-w-0 flex-1 bg-transparent py-0.5 text-xs outline-none ${
                  variant === "dark"
                    ? "text-white placeholder:text-neutral-400"
                    : "text-neutral-900 placeholder:text-neutral-400"
                }`}
              />
              <button
                type="submit"
                disabled={!replyText.trim() || replySubmitting}
                aria-label="Send reply"
                className={`jomvera-comment-send inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-35 ${
                  variant === "dark"
                    ? "bg-[#FCBC0C] text-neutral-950"
                    : "bg-neutral-950 text-[#FCBC0C]"
                }`}
              >
                <Send className="h-3 w-3" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
