"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { SocialPost } from "@/lib/jomvera-social";
import {
  buildPlatformShareLinks,
  buildPostShareText,
  getPostPermalinkPath,
  getPostPermalinkUrl,
} from "@/lib/posts/share-utils";
import { downloadBrandedPostImage } from "@/lib/posts/download-post-image";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Send,
  Share2,
  Smartphone,
  X,
} from "lucide-react";

interface SharePostModalProps {
  post: SocialPost;
  isOpen: boolean;
  onClose: () => void;
  imageIndex?: number;
  onShared?: () => void;
}

export default function SharePostModal({
  post,
  isOpen,
  onClose,
  imageIndex = 0,
  onShared,
}: SharePostModalProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");

  const permalinkPath = useMemo(() => getPostPermalinkPath(post.id), [post.id]);
  const permalinkUrl = useMemo(() => getPostPermalinkUrl(post.id), [post.id]);
  const shareLinks = useMemo(
    () => buildPlatformShareLinks(post, permalinkUrl),
    [post, permalinkUrl]
  );

  const supportsNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  if (!isOpen) return null;

  const trackShare = () => {
    onShared?.();
    void fetch(`/api/posts/${encodeURIComponent(post.id)}/share`, {
      method: "POST",
    }).catch(() => {
      // Non-blocking share analytics
    });
  };

  const handleCopyLink = async () => {
    setFeedbackError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(permalinkUrl);
      } else {
        const input = document.createElement("textarea");
        input.value = permalinkUrl;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      setCopied(true);
      trackShare();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedbackError("Unable to copy link. Please copy it manually below.");
    }
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    setFeedbackError("");
    try {
      await navigator.share({
        title: `${post.authorName} (@${post.authorHandle}) on Jomvera`,
        text: buildPostShareText(post),
        url: permalinkUrl,
      });
      trackShare();
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setFeedbackError("Native share was cancelled or unavailable.");
    }
  };

  const handleDownload = async () => {
    if (downloading) return;
    setDownloading(true);
    setFeedbackError("");
    try {
      await downloadBrandedPostImage(post, { imageIndex });
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 2200);
    } catch (error: unknown) {
      setFeedbackError(
        error instanceof Error
          ? error.message
          : "Unable to generate downloadable image."
      );
    } finally {
      setDownloading(false);
    }
  };

  const hasImage =
    (post.contentType === "image" || post.contentType === "carousel") &&
    post.media.some((item) => item.type === "image");

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-post-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-[#A36D00]">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="share-post-modal-title"
                className="text-sm font-extrabold text-neutral-950"
              >
                Share Post
              </h2>
              <p className="text-[11px] font-medium text-neutral-500">
                By @{post.authorHandle} on Jomvera
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 transition hover:bg-neutral-200 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Permanent Post URL + Copy Link */}
        <div className="mt-4">
          <label
            htmlFor="post-permalink-input"
            className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500"
          >
            Permanent Post Link
          </label>
          <div className="mt-1.5 flex items-center gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-1.5 pl-3">
            <input
              id="post-permalink-input"
              type="text"
              readOnly
              value={permalinkUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 bg-transparent text-xs font-medium text-neutral-700 outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                copied
                  ? "bg-emerald-600 text-white"
                  : "bg-neutral-950 text-white hover:bg-neutral-800"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Native Web Share API (mobile / compatible browsers) */}
        {supportsNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#FCBC0C] px-4 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#eab00a]"
          >
            <Smartphone className="h-4 w-4" />
            <span>Share via Device</span>
          </button>
        )}

        {/* Platform Share Grid: WhatsApp, X, Telegram */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <a
            href={shareLinks.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackShare}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-center transition hover:border-emerald-300 hover:bg-emerald-50/50"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
              <MessageCircle className="h-4 w-4" />
            </span>
            <span className="text-xs font-bold text-neutral-900">WhatsApp</span>
          </a>

          <a
            href={shareLinks.x}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackShare}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-center transition hover:border-neutral-400 hover:bg-neutral-100/70"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-950 text-xs font-black text-white">
              𝕏
            </span>
            <span className="text-xs font-bold text-neutral-900">X</span>
          </a>

          <a
            href={shareLinks.telegram}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackShare}
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-center transition hover:border-sky-300 hover:bg-sky-50/50"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 text-white">
              <Send className="h-4 w-4" />
            </span>
            <span className="text-xs font-bold text-neutral-900">Telegram</span>
          </a>
        </div>

        {/* Download Branded Image + Open Public Page */}
        <div className="mt-4 grid grid-cols-1 gap-2 border-t border-neutral-100 pt-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={downloading}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-300 hover:bg-neutral-100 disabled:opacity-60"
          >
            {downloading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Preparing...</span>
              </>
            ) : downloaded ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Image Saved</span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>{hasImage ? "Download Image" : "Save Post Card"}</span>
              </>
            )}
          </button>

          <Link
            href={permalinkPath}
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-300 hover:bg-neutral-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open Post Page</span>
          </Link>
        </div>

        {feedbackError && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
          >
            {feedbackError}
          </p>
        )}
      </section>
    </div>
  );
}
