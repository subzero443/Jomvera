"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, SmilePlus, X } from "lucide-react";

const QUICK_STICKERS = [
  "😭",
  "😂",
  "❤️",
  "🔥",
  "🤣",
  "😍",
  "🥰",
  "👏",
  "🙌",
  "💯",
  "🥺",
  "😎",
  "🎉",
  "✨",
  "💀",
  "🤯",
  "🤩",
  "🙏",
  "👑",
  "💛",
  "😅",
  "🤝",
  "🚀",
  "💪",
];

export const STICKER_MARKER_REGEX = /\[sticker:(https?:\/\/[^\s\]]+)\]/gi;

export function parseCommentStickers(rawContent: string): {
  text: string;
  stickerUrls: string[];
} {
  const stickerUrls: string[] = [];
  const text = rawContent
    .replace(STICKER_MARKER_REGEX, (_match, url: string) => {
      stickerUrls.push(url);
      return "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { text, stickerUrls };
}

interface CommentStickerPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onPickEmoji: (emoji: string) => void;
  onStickerUploaded: (url: string) => void;
  compact?: boolean;
}

export default function CommentStickerPicker({
  isOpen,
  onClose,
  onPickEmoji,
  onStickerUploaded,
  compact = false,
}: CommentStickerPickerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setErrorMsg("");
    const allowedTypes = [
      "image/png",
      "image/webp",
      "image/gif",
      "image/jpeg",
    ];
    if (!allowedTypes.includes(file.type)) {
      setErrorMsg("Use PNG, WEBP, GIF, or JPG for stickers.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Sticker must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mediaKind", "image");

      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Sign in to upload a sticker.");
      }

      onStickerUploaded(String(data.url));
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to upload sticker."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className={`mb-2 rounded-2xl border border-neutral-200 bg-white p-3 shadow-lg ${
        compact ? "text-xs" : ""
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-neutral-800">
          <SmilePlus className="h-3.5 w-3.5 text-[#C98E00]" />
          <span>Stickers &amp; Reactions</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sticker picker"
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Expressive Emoji Stickers Grid */}
      <div className="grid grid-cols-8 gap-1">
        {QUICK_STICKERS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onPickEmoji(emoji)}
            className="flex h-8 w-full cursor-pointer items-center justify-center rounded-lg text-lg transition hover:scale-115 hover:bg-amber-50 active:scale-95"
            aria-label={`Insert ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* Upload Custom Sticker Button */}
      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/webp,image/gif,image/jpeg"
          onChange={(e) => void handleFileSelected(e)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-extrabold text-neutral-950 transition hover:bg-[#FEF08A] disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A36D00]" />
              <span>Uploading sticker...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-3.5 w-3.5 text-[#C98E00]" />
              <span>Upload Sticker (PNG / GIF / WEBP)</span>
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <p className="mt-1.5 text-[11px] font-semibold text-rose-600">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
