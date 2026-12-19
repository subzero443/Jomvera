"use client";

import React, { useMemo, useState } from "react";
import { getSiteOrigin } from "@/lib/posts/share-utils";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import {
  Check,
  Copy,
  Globe,
  MessageCircle,
  Send,
  Share2,
  Smartphone,
  X,
} from "lucide-react";

interface ShareProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  username: string;
  displayName: string;
  avatarUrl?: string;
  campus?: string;
  isVerified?: boolean;
  isBusinessVerified?: boolean;
}

export default function ShareProfileModal({
  isOpen,
  onClose,
  username,
  displayName,
  avatarUrl,
  campus,
  isVerified = false,
  isBusinessVerified = false,
}: ShareProfileModalProps) {
  const [copied, setCopied] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");

  const cleanUsername = username.trim().replace(/^@+/, "");

  const profileUrl = useMemo(() => {
    const origin = getSiteOrigin();
    return `${origin}/${encodeURIComponent(cleanUsername.toLowerCase())}/profile`;
  }, [cleanUsername]);

  const shareMessage = useMemo(() => {
    const campusPart = campus ? ` (${campus})` : "";
    return `Check out ${displayName} (@${cleanUsername})${campusPart} on Jomvera!`;
  }, [campus, cleanUsername, displayName]);

  const shareLinks = useMemo(() => {
    const combined = `${shareMessage}\n${profileUrl}`;
    return {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(combined)}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        shareMessage
      )}&url=${encodeURIComponent(profileUrl)}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(
        profileUrl
      )}&text=${encodeURIComponent(shareMessage)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        profileUrl
      )}`,
    };
  }, [profileUrl, shareMessage]);

  const supportsNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  if (!isOpen) return null;

  const handleCopyLink = async () => {
    setFeedbackError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profileUrl);
      } else {
        const input = document.createElement("textarea");
        input.value = profileUrl;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedbackError("Unable to copy link. Please copy it manually below.");
    }
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    setFeedbackError("");
    try {
      await navigator.share({
        title: `${displayName} (@${cleanUsername}) on Jomvera`,
        text: shareMessage,
        url: profileUrl,
      });
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setFeedbackError("Share sheet was cancelled or unavailable.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-[#A36D00]">
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="share-profile-modal-title"
                className="text-sm font-extrabold text-neutral-950"
              >
                Share Profile
              </h2>
              <p className="text-[11px] font-medium text-neutral-500">
                Share your Jomvera profile link anywhere
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share profile dialog"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Profile Preview Pill */}
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3">
          <UserAvatar
            src={avatarUrl}
            name={displayName}
            handle={cleanUsername}
            className="h-11 w-11 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <p className="truncate text-sm font-extrabold text-neutral-950">
                {displayName}
              </p>
              {isVerified && (
                <VerifiedTick
                  variant={isBusinessVerified ? "business" : "creator"}
                  className="h-4 w-4 shrink-0"
                />
              )}
            </div>
            <p className="truncate text-xs font-semibold text-neutral-500">
              @{cleanUsername}
              {campus ? ` · ${campus}` : ""}
            </p>
          </div>
        </div>

        {/* Copy Link Bar */}
        <div className="mt-4">
          <label
            htmlFor="share-profile-url-input"
            className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-neutral-500"
          >
            Profile Link
          </label>
          <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-1.5 pl-3">
            <input
              id="share-profile-url-input"
              type="text"
              readOnly
              value={profileUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-neutral-800 outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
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
                  <Copy className="h-3.5 w-3.5 text-[#FCBC0C]" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Social Media Share Targets */}
        <div className="mt-4 grid grid-cols-4 gap-2">
          <a
            href={shareLinks.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-emerald-300 hover:bg-emerald-50/60"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
              <MessageCircle className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-bold text-neutral-900">
              WhatsApp
            </span>
          </a>

          <a
            href={shareLinks.x}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-neutral-400 hover:bg-neutral-100"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-950 text-xs font-black text-white">
              𝕏
            </span>
            <span className="text-[11px] font-bold text-neutral-900">X</span>
          </a>

          <a
            href={shareLinks.telegram}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-sky-300 hover:bg-sky-50/60"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 text-white">
              <Send className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-bold text-neutral-900">
              Telegram
            </span>
          </a>

          <a
            href={shareLinks.facebook}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-blue-300 hover:bg-blue-50/60"
          >
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white">
              <Globe className="h-4 w-4" />
            </span>
            <span className="text-[11px] font-bold text-neutral-900">
              Facebook
            </span>
          </a>
        </div>

        {/* Native Share Sheet (Mobile & Supported Browsers) */}
        {supportsNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FCBC0C] px-4 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#e5aa0a]"
          >
            <Smartphone className="h-4 w-4" />
            <span>More Apps (Instagram, Snapchat, SMS...)</span>
          </button>
        )}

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
