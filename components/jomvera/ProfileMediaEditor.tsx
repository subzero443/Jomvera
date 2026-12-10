"use client";

import React, { useRef, useState } from "react";
import { uploadMediaFile } from "@/lib/supabase/media-upload";
import { Camera, Loader2, Trash2, AlertCircle } from "lucide-react";

interface ProfileMediaEditorProps {
  avatarUrl: string;
  bannerUrl: string;
  displayName: string;
  onChange: (next: {
    avatarUrl?: string;
    bannerUrl?: string;
  }) => void | Promise<void>;
  disabled?: boolean;
}

export default function ProfileMediaEditor({
  avatarUrl,
  bannerUrl,
  displayName,
  onChange,
  disabled = false,
}: ProfileMediaEditorProps) {
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [uploadingTarget, setUploadingTarget] = useState<
    "avatar" | "banner" | null
  >(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [previewBanner, setPreviewBanner] = useState("");
  const [previewAvatar, setPreviewAvatar] = useState("");

  const activeBanner = previewBanner || bannerUrl;
  const activeAvatar = previewAvatar || avatarUrl;
  const isBusy = disabled || uploadingTarget !== null;

  const handleFileSelect = async (
    target: "avatar" | "banner",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError("");
    setProgress(0);
    setUploadingTarget(target);

    const objectUrl = URL.createObjectURL(file);
    if (target === "banner") {
      setPreviewBanner(objectUrl);
    } else {
      setPreviewAvatar(objectUrl);
    }

    try {
      const { url } = await uploadMediaFile(file, "", (sent, total) => {
        if (total > 0) {
          setProgress(Math.min(100, Math.round((sent / total) * 100)));
        }
      });

      if (target === "banner") {
        await onChange({ bannerUrl: url });
      } else {
        await onChange({ avatarUrl: url });
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to upload image."
      );
    } finally {
      URL.revokeObjectURL(objectUrl);
      if (target === "banner") {
        setPreviewBanner("");
      } else {
        setPreviewAvatar("");
      }
      setUploadingTarget(null);
      setProgress(0);
    }
  };

  const handleRemoveCover = async () => {
    if (isBusy) return;
    setError("");
    await onChange({ bannerUrl: "" });
  };

  const initialLetter =
    (displayName || "J").trim().charAt(0).toUpperCase() || "J";

  return (
    <div className="space-y-2.5">
      {/* Hidden File Inputs */}
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void handleFileSelect("banner", e)}
      />
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => void handleFileSelect("avatar", e)}
      />

      {/* Responsive 3:1 Cover Area */}
      <div className="relative w-full aspect-[3/1] min-h-32 max-h-80 overflow-hidden rounded-3xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-[#A36D00]">
        {activeBanner ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeBanner}
            alt="Profile cover preview"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        ) : (
          <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-[#FCBC0C]/20 blur-2xl" />
        )}

        {/* Subtle bottom gradient overlay */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-neutral-950/60 to-transparent" />

        {/* Upload progress overlay for cover */}
        {uploadingTarget === "banner" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-neutral-950/65 px-6 text-white backdrop-blur-xs">
            <Loader2 className="h-5 w-5 animate-spin text-[#FCBC0C]" />
            <div className="mt-2.5 h-1.5 w-40 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-[#FCBC0C] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="mt-1.5 text-[11px] font-bold">
              Uploading cover... {progress}%
            </span>
          </div>
        )}

        {/* Bottom-right glass action buttons */}
        <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2">
          {activeBanner && (
            <button
              type="button"
              onClick={() => void handleRemoveCover()}
              disabled={isBusy}
              aria-label="Remove cover photo"
              className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-neutral-950/65 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md transition hover:bg-rose-600/90 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => bannerInputRef.current?.click()}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-neutral-950/65 px-3.5 py-1.5 text-[11px] font-extrabold text-white backdrop-blur-md transition hover:bg-neutral-950/85 disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5 text-[#FCBC0C]" />
            <span>Change cover</span>
          </button>
        </div>
      </div>

      {/* Overlapping Circular Avatar */}
      <div className="relative z-10 -mt-10 ml-4 w-fit sm:-mt-12">
        <div className="relative h-20 w-20 overflow-hidden rounded-full border-4 border-white bg-neutral-100 shadow-lg sm:h-24 sm:w-24">
          {activeAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={activeAvatar}
              alt={`${displayName || "Profile"} avatar`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-neutral-950 text-2xl font-black text-[#FCBC0C]">
              {initialLetter}
            </div>
          )}

          {uploadingTarget === "avatar" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-950/70 text-white">
              <Loader2 className="h-4 w-4 animate-spin text-[#FCBC0C]" />
              <span className="mt-1 text-[10px] font-bold">{progress}%</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => avatarInputRef.current?.click()}
          disabled={isBusy}
          aria-label="Change profile photo"
          title="Change profile photo"
          className="absolute bottom-0 right-0 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-neutral-950 text-[#FCBC0C] shadow-md transition hover:scale-105 disabled:opacity-50 sm:h-8 sm:w-8"
        >
          <Camera className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Helper text */}
      <p className="text-[11px] leading-relaxed text-neutral-500">
        Recommended cover: 1500 × 500 px (3:1). JPG, PNG, WEBP or GIF up to 5
        MB. Covers auto-crop to fit every screen.
      </p>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
