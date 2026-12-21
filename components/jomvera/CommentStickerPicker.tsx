"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Sparkles, Trash2, X } from "lucide-react";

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

interface SavedStickerItem {
  id: string;
  url: string;
  label?: string | null;
  created_at: string;
}

interface CommentStickerPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onPickEmoji?: (emoji: string) => void;
  onStickerUploaded: (url: string) => void;
  compact?: boolean;
}

export default function CommentStickerPicker({
  isOpen,
  onClose,
  onStickerUploaded,
  compact = false,
}: CommentStickerPickerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loadingPack, setLoadingPack] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savedStickers, setSavedStickers] = useState<SavedStickerItem[]>([]);
  const [errorMsg, setErrorMsg] = useState("");

  const loadSavedStickers = useCallback(async () => {
    setLoadingPack(true);
    try {
      const res = await fetch("/api/stickers", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        stickers?: SavedStickerItem[];
      };
      if (Array.isArray(data.stickers)) {
        setSavedStickers(data.stickers);
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoadingPack(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      void loadSavedStickers();
    }
  }, [isOpen, loadSavedStickers]);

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
    const lowerName = (file.name || "").toLowerCase();
    const hasAllowedExt = /\.(webp|png|gif|jpe?g)$/.test(lowerName);
    if (!allowedTypes.includes(file.type) && !hasAllowedExt) {
      setErrorMsg("Use a WEBP (WhatsApp sticker), PNG, GIF, or JPG file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Sticker must be 5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      let uploadFile = file;
      if (!file.type && lowerName.endsWith(".webp")) {
        uploadFile = new File([file], file.name || "sticker.webp", {
          type: "image/webp",
        });
      }
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("mediaKind", "image");

      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data?.url) {
        throw new Error(data?.error || "Sign in to create or upload a sticker.");
      }

      const stickerUrl = String(data.url);

      // Save permanently into the user's Jomvera Sticker Pack across all devices
      try {
        const saveRes = await fetch("/api/stickers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: stickerUrl,
            label: (file.name || "sticker").replace(/\.[^/.]+$/, "").slice(0, 40),
          }),
        });
        const saveData = (await saveRes.json().catch(() => ({}))) as {
          sticker?: SavedStickerItem;
        };
        if (saveRes.ok && saveData.sticker) {
          setSavedStickers((prev) => [saveData.sticker!, ...prev]);
        }
      } catch {
        // Still attach the uploaded sticker even if saving to pack had a transient hiccup
      }

      onStickerUploaded(stickerUrl);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to upload sticker."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteSticker = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (deletingId) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/stickers?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setSavedStickers((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className={`mb-2 rounded-2xl border border-neutral-200 bg-white p-3 shadow-lg ${
        compact ? "text-xs" : ""
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-neutral-900">
          <Sparkles className="h-3.5 w-3.5 text-[#E5A00D]" />
          <span>Jomvera Stickers</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sticker pack"
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Saved Stickers Pack Grid (synced across all phones & devices) */}
      <div className="mb-2.5">
        <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-neutral-400">
          My Saved Pack ({savedStickers.length})
        </p>

        {loadingPack ? (
          <div className="flex items-center justify-center rounded-xl border border-neutral-100 bg-[#FAFAF8] py-4 text-[11px] font-semibold text-neutral-400">
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            Loading your stickers...
          </div>
        ) : savedStickers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-neutral-200 bg-[#FAFAF8] px-3 py-3 text-center text-[10.5px] font-medium text-neutral-500">
            No saved stickers yet. Upload an image, GIF, or WhatsApp sticker
            below to build your pack across all devices.
          </p>
        ) : (
          <div className="grid max-h-40 grid-cols-4 gap-2 overflow-y-auto rounded-xl border border-neutral-100 bg-[#FAFAF8] p-2 sm:grid-cols-5">
            {savedStickers.map((sticker) => (
              <div
                key={sticker.id}
                className="group relative aspect-square overflow-hidden rounded-xl border border-neutral-200/80 bg-white transition hover:border-[#FCBC0C]"
              >
                <button
                  type="button"
                  onClick={() => {
                    onStickerUploaded(sticker.url);
                    onClose();
                  }}
                  title={sticker.label || "Send sticker"}
                  className="flex h-full w-full cursor-pointer items-center justify-center p-1"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={sticker.url}
                    alt={sticker.label || "Saved sticker"}
                    className="h-full w-full object-contain"
                  />
                </button>
                <button
                  type="button"
                  disabled={deletingId === sticker.id}
                  onClick={(e) => void handleDeleteSticker(sticker.id, e)}
                  aria-label="Remove sticker from pack"
                  className="absolute right-0.5 top-0.5 hidden h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-neutral-950/80 text-white transition group-hover:flex hover:bg-rose-600"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Upload Sticker Button */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/webp,image/png,image/gif,image/jpeg,.webp,.png,.gif,.jpg,.jpeg"
        onChange={(e) => void handleFileSelected(e)}
        className="hidden"
      />
      <button
        type="button"
        disabled={uploading}
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#EAB308] bg-[#FCBC0C] px-3 py-2 text-[11px] font-black text-neutral-950 transition hover:bg-[#e5aa06] disabled:opacity-60"
      >
        {uploading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Creating &amp; saving sticker...</span>
          </>
        ) : (
          <>
            <ImagePlus className="h-3.5 w-3.5" />
            <span>Create Sticker (Image / GIF / .WEBP)</span>
          </>
        )}
      </button>

      <p className="mt-1.5 text-[10px] leading-snug text-neutral-500">
        Every sticker you create is saved to your{" "}
        <strong className="text-neutral-800">Jomvera Pack</strong> and synced
        across all your phones &amp; devices.
      </p>

      {errorMsg && (
        <p className="mt-1.5 text-[11px] font-semibold text-rose-600">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
