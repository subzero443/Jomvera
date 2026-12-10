"use client";

/**
 * Ensures only ONE <video> plays audio/playback at a time across the entire
 * page (preventing double audio when switching between mobile & desktop
 * responsive views, scrolling past multiple feed videos, or opening the player).
 */
export function isVideoVisibleInLayout(video: HTMLVideoElement | null): boolean {
  if (!video || typeof window === "undefined") return false;
  if (!video.isConnected) return false;
  const rects = video.getClientRects();
  if (rects.length === 0) return false;
  const rect = rects[0];
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(video);
  return style.display !== "none" && style.visibility !== "hidden";
}

export function pauseAllOtherVideos(current: HTMLVideoElement): void {
  if (typeof document === "undefined") return;
  const allVideos = document.querySelectorAll("video");
  allVideos.forEach((el) => {
    if (el !== current && !el.paused) {
      el.pause();
    }
  });
}

export function pauseHiddenVideos(): void {
  if (typeof document === "undefined") return;
  const allVideos = document.querySelectorAll("video");
  allVideos.forEach((el) => {
    if (!el.paused && !isVideoVisibleInLayout(el)) {
      el.pause();
    }
  });
}
