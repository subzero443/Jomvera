import React from "react";
import Link from "next/link";

interface JomveraLogoProps {
  className?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "2xl";
  showIcon?: boolean;
  whiteBg?: boolean;
  href?: string;
  layout?: "horizontal" | "vertical";
  showDot?: boolean;
  tone?: "auto" | "light" | "dark";
}

export function JomveraIcon({
  className = "w-9 h-9",
}: {
  className?: string;
  shadow?: boolean;
}) {
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full overflow-visible"
      >
        {/* Left chromatic offset layer (Electric Cyan) */}
        <path
          d="M57 18V56C57 69.2548 46.2548 80 33 80C24.5 80 17.5 75.5 14 68.5"
          stroke="#25F4EE"
          strokeWidth="17"
          strokeLinecap="round"
          transform="translate(-4, -3)"
          opacity="0.92"
        />
        <path
          d="M41 18H72"
          stroke="#25F4EE"
          strokeWidth="17"
          strokeLinecap="round"
          transform="translate(-4, -3)"
          opacity="0.92"
        />

        {/* Right chromatic offset layer (Jomvera Gold) */}
        <path
          d="M57 18V56C57 69.2548 46.2548 80 33 80C24.5 80 17.5 75.5 14 68.5"
          stroke="#FCBC0C"
          strokeWidth="17"
          strokeLinecap="round"
          transform="translate(4, 3)"
          opacity="0.95"
        />
        <path
          d="M41 18H72"
          stroke="#FCBC0C"
          strokeWidth="17"
          strokeLinecap="round"
          transform="translate(4, 3)"
          opacity="0.95"
        />

        {/* Crisp foreground J */}
        <path
          d="M57 18V56C57 69.2548 46.2548 80 33 80C24.5 80 17.5 75.5 14 68.5"
          stroke="#111827"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M41 18H72"
          stroke="#111827"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path d="M51 39L51 57L65 48L51 39Z" fill="#FCBC0C" />
      </svg>
    </div>
  );
}

export default function JomveraLogo({
  className = "",
  size = "md",
  whiteBg = true,
  href = "/",
  layout = "horizontal",
  showDot = true,
  tone = "auto",
}: JomveraLogoProps) {
  const sizeConfig = {
    xs: {
      icon: "w-7 h-7 rounded-lg bg-amber-50 p-0.5",
      text: "text-lg",
      gap: "gap-1.5",
    },
    sm: {
      icon: "w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-50 p-0.5",
      text: "text-xl sm:text-2xl",
      gap: "gap-2 sm:gap-2.5",
    },
    md: {
      icon: "w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-amber-50 p-1",
      text: "text-2xl sm:text-3xl",
      gap: "gap-2.5 sm:gap-3",
    },
    lg: {
      icon: "w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-50 p-1",
      text: "text-3xl sm:text-4xl",
      gap: "gap-3 sm:gap-3.5",
    },
    xl: {
      icon: "w-16 h-16 sm:w-20 sm:h-20 rounded-3xl bg-amber-50 p-1.5",
      text: "text-4xl sm:text-5xl",
      gap: "gap-3.5 sm:gap-4",
    },
    "2xl": {
      icon: "w-24 h-24 sm:w-28 sm:h-28 rounded-[2rem] bg-amber-50 p-2",
      text: "text-5xl sm:text-6xl",
      gap: "gap-4 sm:gap-5",
    },
  }[size];

  const isVertical = layout === "vertical";

  const content = (
    <div
      className={`inline-flex ${
        isVertical ? "flex-col items-center text-center" : "items-center"
      } ${sizeConfig.gap} select-none transition ${
        whiteBg && !isVertical
          ? "bg-white px-2.5 py-1 sm:px-3 sm:py-1 rounded-2xl"
          : ""
      } ${className}`}
    >
      <span
        className={`tracking-tight leading-none font-black ${sizeConfig.text}`}
      >
        <span className="text-[#F5B800] drop-shadow-[0_1px_1px_rgba(146,96,0,0.28)]">
          Jom
        </span>
        <span
          className={
            tone === "light"
              ? "jomvera-logo-vera-light text-white"
              : tone === "dark"
                ? "jomvera-logo-vera-dark text-neutral-950"
                : "text-neutral-950"
          }
        >
          vera{showDot ? "." : ""}
        </span>
      </span>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="Jomvera Home"
        className="inline-flex shrink-0 items-center focus:outline-none"
      >
        {content}
      </Link>
    );
  }

  return content;
}
