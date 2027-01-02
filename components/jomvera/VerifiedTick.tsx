import React from "react";

export type VerifiedBadgeVariant = "creator" | "business";

interface VerifiedTickProps {
  className?: string;
  label?: string;
  variant?: VerifiedBadgeVariant;
}

const BADGE_PALETTE: Record<
  VerifiedBadgeVariant,
  { fill: string; stroke: string; checkStroke: string; defaultLabel: string }
> = {
  creator: {
    fill: "#F5B800",
    stroke: "#C98E00",
    checkStroke: "#FFFFFF",
    defaultLabel: "Verified Jomvera Profile Premium",
  },
  business: {
    fill: "#2563EB",
    stroke: "#1D4ED8",
    checkStroke: "#FFFFFF",
    defaultLabel: "Verified Business",
  },
};

/**
 * Thick, high-visibility verified tick icon (no text label).
 * - "creator": Jomvera light yellow badge with crisp dark tick for Jomvera Profile Premium accounts
 * - "business": Royal blue badge for paid Business Profile accounts
 */
export default function VerifiedTick({
  className = "h-[18px] w-[18px]",
  label,
  variant = "creator",
}: VerifiedTickProps) {
  const palette = BADGE_PALETTE[variant];
  const resolvedLabel = label || palette.defaultLabel;

  return (
    <span
      role="img"
      aria-label={resolvedLabel}
      title={resolvedLabel}
      className={`inline-flex shrink-0 items-center justify-center align-middle ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_1px_1px_rgba(0,0,0,0.16)]"
      >
        <path
          d="M12 1.75L14.65 3.65L17.9 3.45L19.15 6.45L21.95 8.15L21.35 11.35L22.75 14.3L20.55 16.75L20.35 20L17.2 20.85L15.15 23.4L12 22.35L8.85 23.4L6.8 20.85L3.65 20L3.45 16.75L1.25 14.3L2.65 11.35L2.05 8.15L4.85 6.45L6.1 3.45L9.35 3.65L12 1.75Z"
          fill={palette.fill}
          stroke={palette.stroke}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M8.25 12.35L10.85 14.95L16.1 9.45"
          stroke={palette.checkStroke}
          strokeWidth="2.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
