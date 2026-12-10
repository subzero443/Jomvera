"use client";

import React, { useState } from "react";

interface UserAvatarProps {
  src?: string | null;
  name: string;
  handle?: string;
  shape?: "circle" | "business";
  className?: string;
  textClassName?: string;
}

function getInitials(name: string, handle?: string): string {
  const cleanName = (name || "").replace(/^@/, "").trim();
  const words = cleanName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (cleanName.length >= 2) {
    return cleanName.slice(0, 2).toUpperCase();
  }
  const cleanHandle = (handle || "").replace(/^@/, "").trim();
  if (cleanHandle.length >= 2) {
    return cleanHandle.slice(0, 2).toUpperCase();
  }
  return "JM";
}

function isRealUserAvatarSrc(src?: string | null): src is string {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  // Never display the Jomvera app logo as a user's profile photo
  if (trimmed.includes("apple-icon") || trimmed.includes("favicon")) {
    return false;
  }
  return true;
}

export default function UserAvatar({
  src,
  name,
  handle,
  shape = "circle",
  className = "h-11 w-11",
  textClassName = "text-xs",
}: UserAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const validSrc =
    isRealUserAvatarSrc(src) && failedSrc !== src ? src.trim() : null;

  const radiusClass =
    shape === "business"
      ? "rounded-xl ring-1 ring-blue-200"
      : "rounded-full ring-1 ring-neutral-200";

  if (validSrc) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={validSrc}
        alt={name}
        loading="lazy"
        onError={() => setFailedSrc(validSrc)}
        className={`${className} ${radiusClass} shrink-0 bg-neutral-100 object-cover`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={name}
      className={`${className} ${radiusClass} ${textClassName} inline-flex shrink-0 select-none items-center justify-center bg-gradient-to-br from-neutral-900 to-neutral-700 font-extrabold tracking-tight text-[#FCBC0C]`}
    >
      {getInitials(name, handle)}
    </span>
  );
}
