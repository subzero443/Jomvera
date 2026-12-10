"use client";

import React, { useEffect, useState } from "react";

const ACCOUNT_SPLASH_KEY = "jomvera_account_entry_splash_v1";
const ACCOUNT_SPLASH_TTL_MS = 10000;

export function markAccountEntrySplash(subtitle = "Opening your account...") {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      ACCOUNT_SPLASH_KEY,
      JSON.stringify({ ts: Date.now(), subtitle })
    );
  } catch {
    // Ignore storage access errors
  }
}

export function consumeAccountEntrySplash(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ACCOUNT_SPLASH_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(ACCOUNT_SPLASH_KEY);
    const parsed = JSON.parse(raw) as { ts?: number; subtitle?: string };
    if (
      typeof parsed.ts === "number" &&
      Date.now() - parsed.ts <= ACCOUNT_SPLASH_TTL_MS
    ) {
      return parsed.subtitle || "Opening your account...";
    }
    return null;
  } catch {
    return null;
  }
}

const LETTERS: { char: string; gold?: boolean; isDot?: boolean }[] = [
  { char: "J", gold: true },
  { char: "o", gold: true },
  { char: "m", gold: true },
  { char: "v" },
  { char: "e" },
  { char: "r" },
  { char: "a" },
  { char: ".", gold: true, isDot: true },
];

interface JomveraAnimatedSplashProps {
  subtitle?: string;
  autoDismiss?: boolean;
  durationMs?: number;
  onComplete?: () => void;
}

export default function JomveraAnimatedSplash({
  subtitle = "Discover more and Connect",
  autoDismiss = false,
  durationMs = 880,
  onComplete,
}: JomveraAnimatedSplashProps) {
  const [fadingOut, setFadingOut] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!autoDismiss) return;

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, durationMs);

    const hideTimer = window.setTimeout(() => {
      setHidden(true);
      onComplete?.();
    }, durationMs + 340);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(hideTimer);
    };
  }, [autoDismiss, durationMs, onComplete]);

  if (hidden) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={subtitle}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAFAF8] px-6 transition-all duration-300 ease-out ${
        fadingOut
          ? "pointer-events-none scale-[1.03] opacity-0"
          : "scale-100 opacity-100"
      }`}
    >
      {/* Subtle warm golden ambient glow */}
      <div
        aria-hidden="true"
        className="jomvera-aura-pulse pointer-events-none absolute h-56 w-56 rounded-full bg-[#FCBC0C]/20 blur-3xl"
      />

      {/* Animated Jomvera. wordmark */}
      <div className="relative flex flex-col items-center">
        <div
          aria-label="Jomvera"
          className="select-none text-5xl font-black leading-none tracking-tight sm:text-6xl"
        >
          {LETTERS.map((item, idx) => (
            <span
              key={`${item.char}-${idx}`}
              style={
                item.isDot
                  ? undefined
                  : { animationDelay: `${idx * 45}ms` }
              }
              className={`${
                item.isDot ? "jomvera-dot-pop" : "jomvera-letter-rise"
              } ${item.gold ? "text-[#E5A00D]" : "text-neutral-950"}`}
            >
              {item.char}
            </span>
          ))}
        </div>

        {/* Sleek animated golden loading bar */}
        <div className="mt-6 h-1 w-32 overflow-hidden rounded-full bg-neutral-200/80">
          <div className="jomvera-loader-slide h-full w-1/2 rounded-full bg-gradient-to-r from-[#FCBC0C] via-[#E5A00D] to-[#FCBC0C]" />
        </div>

        {subtitle && (
          <p className="mt-3.5 text-xs font-bold tracking-wide text-neutral-500">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Renders the closing half of the animated Jomvera logo transition right after
 * signing in or signing up, revealing the user's account smoothly.
 */
export function AccountEntrySplash() {
  const [subtitle, setSubtitle] = useState<string | null>(null);

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const pendingSubtitle = consumeAccountEntrySplash();
      if (pendingSubtitle) {
        setSubtitle(pendingSubtitle);
      }
    });
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  if (!subtitle) return null;

  return (
    <JomveraAnimatedSplash
      subtitle={subtitle}
      autoDismiss
      durationMs={680}
      onComplete={() => setSubtitle(null)}
    />
  );
}
