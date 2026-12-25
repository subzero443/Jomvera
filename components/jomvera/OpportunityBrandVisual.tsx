"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Globe } from "lucide-react";
import type { OpportunityVisual } from "@/lib/opportunities/ai-matcher";

interface OpportunityLogoTileProps {
  visual: OpportunityVisual;
  alt: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Renders the actual scholarship/provider logo (e.g. mtn.ng, chevening.org,
 * ptdf.gov.ng) inside a crisp white tile with graceful fallbacks:
 * Google high-res favicon -> DuckDuckGo icon -> custom photo/initials badge.
 */
function InnerLogoTile({
  visual,
  alt,
  size = "md",
  className = "",
}: OpportunityLogoTileProps) {
  const [stage, setStage] = useState<"primary" | "fallback" | "done">(() => {
    if (visual.hasCustomPhoto && !visual.logoUrl) return "done";
    if (visual.logoUrl) return "primary";
    if (visual.fallbackLogoUrl) return "fallback";
    return "done";
  });

  const sizeClass =
    size === "lg"
      ? "h-16 w-16 rounded-2xl p-2 sm:h-20 sm:w-20"
      : size === "sm"
        ? "h-10 w-10 rounded-xl p-1"
        : "h-16 w-16 rounded-2xl p-2 sm:h-[72px] sm:w-[72px]";

  const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    // Google s2/favicons returns a generic 16x16 globe when a domain lacks a high-res icon
    if (stage === "primary" && img.naturalWidth > 0 && img.naturalWidth <= 16) {
      setStage(visual.fallbackLogoUrl ? "fallback" : "done");
    }
  };

  const handleError = () => {
    if (stage === "primary" && visual.fallbackLogoUrl) {
      setStage("fallback");
    } else {
      setStage("done");
    }
  };

  const activeLogoSrc =
    stage === "primary"
      ? visual.logoUrl
      : stage === "fallback"
        ? visual.fallbackLogoUrl
        : null;

  if (activeLogoSrc) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-neutral-200/90 bg-white shadow-xs ${sizeClass} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeLogoSrc}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleLoad}
          onError={handleError}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  if (visual.hasCustomPhoto) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-neutral-200/90 bg-neutral-100 shadow-xs ${sizeClass} p-0 ${className}`}
      >
        <Image
          src={visual.coverUrl}
          alt={alt}
          fill
          sizes="80px"
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-amber-200 bg-neutral-950 font-black tracking-tight text-[#FCBC0C] shadow-xs ${sizeClass} ${className}`}
      aria-label={alt}
    >
      <span
        className={
          size === "sm"
            ? "text-[11px]"
            : size === "lg"
              ? "text-base sm:text-lg"
              : "text-sm sm:text-base"
        }
      >
        {visual.providerInitials}
      </span>
    </div>
  );
}

export function OpportunityLogoTile(props: OpportunityLogoTileProps) {
  const resetKey = `${props.visual.providerDomain || ""}|${props.visual.logoUrl || ""}|${props.visual.coverUrl}`;
  return <InnerLogoTile key={resetKey} {...props} />;
}

interface OpportunityAnswerBannerProps {
  visual: OpportunityVisual;
  title?: string | null;
  sponsor?: string | null;
  reward?: string | null;
  fallbackHeading: string;
}

export function OpportunityAnswerBanner({
  visual,
  title,
  sponsor,
  reward,
  fallbackHeading,
}: OpportunityAnswerBannerProps) {
  const displayTitle = title || fallbackHeading;

  // If the scholarship has a real uploaded banner photo, show the photo + inset real logo badge
  if (visual.hasCustomPhoto) {
    return (
      <div className="relative h-44 w-full overflow-hidden bg-neutral-100 sm:h-52">
        <Image
          src={visual.coverUrl}
          alt={displayTitle}
          fill
          sizes="(max-width: 768px) 100vw, 768px"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute inset-x-3.5 bottom-3 flex items-end justify-between gap-3 text-white">
          <div className="flex min-w-0 items-center gap-2.5">
            {visual.logoUrl && (
              <OpportunityLogoTile
                visual={visual}
                alt={sponsor || displayTitle}
                size="sm"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-black drop-shadow-xs">
                {displayTitle}
              </p>
              {(sponsor || visual.providerDomain) && (
                <p className="truncate text-[11px] font-semibold text-white/90">
                  {[sponsor, visual.providerDomain].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          </div>
          {reward && (
            <span className="shrink-0 rounded-full bg-[#FCBC0C] px-2.5 py-1 text-[10px] font-black text-neutral-950 shadow-xs">
              {reward}
            </span>
          )}
        </div>
      </div>
    );
  }

  // When we resolved the actual provider logo/domain (e.g. mtn.ng, chevening.org), show a crisp branded provider header
  if (visual.providerDomain && visual.logoUrl) {
    return (
      <div className="relative overflow-hidden border-b border-amber-200/70 bg-gradient-to-r from-[#FFFCF0] via-white to-[#FAFAF8] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="absolute inset-x-0 top-0 h-1 bg-[#FCBC0C]" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <OpportunityLogoTile
              visual={visual}
              alt={`${sponsor || visual.providerDomain} official logo`}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-[#FCBC0C]">
                  <Globe className="h-2.5 w-2.5" />
                  <span>{visual.providerDomain}</span>
                </span>
                {sponsor && (
                  <span className="truncate text-[11px] font-bold text-neutral-600">
                    {sponsor}
                  </span>
                )}
              </div>
              <p className="mt-1 line-clamp-2 text-sm font-black leading-snug text-neutral-950 sm:text-base">
                {displayTitle}
              </p>
            </div>
          </div>
          {reward && (
            <span className="shrink-0 rounded-full bg-[#FCBC0C] px-3 py-1 text-[10px] font-black text-neutral-950 shadow-2xs">
              {reward}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Generic fallback cover photo banner when no specific provider domain was detected
  return (
    <div className="relative h-40 w-full overflow-hidden bg-neutral-100 sm:h-44">
      <Image
        src={visual.coverUrl}
        alt={displayTitle}
        fill
        sizes="(max-width: 768px) 100vw, 768px"
        className="object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
      <div className="absolute inset-x-3.5 bottom-3 flex flex-wrap items-end justify-between gap-2 text-white">
        <div className="min-w-0">
          <p className="truncate text-sm font-black drop-shadow-xs">
            {displayTitle}
          </p>
          {sponsor && (
            <p className="truncate text-[11px] font-semibold text-white/85">
              {sponsor}
            </p>
          )}
        </div>
        {reward && (
          <span className="shrink-0 rounded-full bg-[#FCBC0C] px-2.5 py-1 text-[10px] font-black text-neutral-950 shadow-xs">
            {reward}
          </span>
        )}
      </div>
    </div>
  );
}
