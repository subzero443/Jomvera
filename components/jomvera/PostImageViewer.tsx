"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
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
}

export default function PostImageViewer({
  postId,
  authorName,
  authorHandle,
  caption,
  images,
  initialIndex = 0,
}: PostImageViewerProps) {
  const router = useRouter();
  const safeInitial =
    initialIndex >= 0 && initialIndex < images.length ? initialIndex : 0;
  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const touchStartXRef = useRef<number | null>(null);

  const postPath = `/post/${encodeURIComponent(postId)}`;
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
        handleBack();
      } else if (e.key === "ArrowLeft") {
        goPrev();
      } else if (e.key === "ArrowRight") {
        goNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goNext, goPrev, handleBack]);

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

  if (!currentImage) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white select-none">
      {/* Top Bar: Back Button · Author · Upper-Right Image Count (e.g. 1 / 3) */}
      <header className="flex items-center justify-between gap-3 bg-gradient-to-b from-black/90 to-black/0 px-3 py-3 sm:px-5 sm:py-4">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/12 text-white backdrop-blur-md transition hover:bg-white/22 active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <Link
            href={`/${encodeURIComponent(authorHandle)}/profile`}
            className="min-w-0 truncate"
          >
            <p className="truncate text-sm font-extrabold leading-tight text-white">
              {authorName}
            </p>
            <p className="truncate text-xs font-semibold text-white/65">
              @{authorHandle}
            </p>
          </Link>
        </div>

        {/* Upper-Right Image Count Badge */}
        <div
          aria-live="polite"
          aria-label={`Image ${currentIndex + 1} of ${total}`}
          className="shrink-0 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-black tracking-wide tabular-nums text-white backdrop-blur-md ring-1 ring-white/20"
        >
          {currentIndex + 1} / {total}
        </div>
      </header>

      {/* Center Full-Screen Image Stage */}
      <main
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative flex min-h-0 flex-1 items-center justify-center px-2 py-2 sm:px-14"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentImage.url}
          alt={currentImage.alt || `Photo ${currentIndex + 1} of ${total}`}
          draggable={false}
          className="max-h-[78vh] w-auto max-w-full rounded-xl object-contain"
        />

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/28 active:scale-95 sm:left-5"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/28 active:scale-95 sm:right-5"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </main>

      {/* Bottom Bar: Dots / Thumbnails + Caption + Open Post Link */}
      <footer className="bg-gradient-to-t from-black/95 via-black/75 to-black/0 px-4 pb-5 pt-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-3">
          {total > 1 && (
            <div className="flex max-w-full items-center gap-2 overflow-x-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`View image ${idx + 1} of ${total}`}
                  className={`relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-lg transition ${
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
            <p className="line-clamp-2 max-w-xl text-center text-xs leading-relaxed text-white/80 sm:text-sm">
              {caption}
            </p>
          )}

          <Link
            href={postPath}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-4 py-2 text-xs font-extrabold text-white backdrop-blur-md transition hover:bg-[#FCBC0C] hover:text-neutral-950"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>View Post &amp; Comments</span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
