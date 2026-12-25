"use client";

import React, { useState } from "react";
import { User } from "lucide-react";

interface UserAvatarProps {
  src?: string | null;
  name: string;
  handle?: string;
  shape?: "circle" | "business";
  className?: string;
  textClassName?: string;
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
  shape = "circle",
  className = "h-11 w-11",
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
        className={`${className} ${radiusClass} shrink-0 bg-neutral-100 object-cover object-top`}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={`${name} blank avatar`}
      className={`${className} ${radiusClass} inline-flex shrink-0 select-none items-center justify-center bg-neutral-200/80 text-neutral-400`}
    >
      <User className="h-[48%] w-[48%] stroke-[1.75]" aria-hidden="true" />
    </span>
  );
}
