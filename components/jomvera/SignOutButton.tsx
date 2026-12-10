"use client";

import React from "react";
import { Loader2, LogOut } from "lucide-react";

interface SignOutButtonProps {
  onClick: () => void;
  loading?: boolean;
  label?: string;
  loadingLabel?: string;
  title?: string;
  variant?: "compact" | "sidebar" | "pill";
  className?: string;
}

export default function SignOutButton({
  onClick,
  loading = false,
  label = "Sign out",
  loadingLabel = "Signing out...",
  title,
  variant = "pill",
  className = "",
}: SignOutButtonProps) {
  const sizeStyles: Record<NonNullable<SignOutButtonProps["variant"]>, string> = {
    compact: "h-8 w-8",
    pill: "h-9 w-9",
    sidebar: "h-9 w-9",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      title={title || (loading ? loadingLabel : label)}
      aria-label={loading ? loadingLabel : label}
      className={`group inline-flex shrink-0 items-center justify-center rounded-full border border-neutral-900 bg-neutral-950 text-[#FCBC0C] shadow-xs transition-all duration-200 hover:border-[#FCBC0C] hover:bg-[#FCBC0C] hover:text-neutral-950 hover:shadow-md hover:shadow-amber-400/25 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCBC0C] disabled:pointer-events-none disabled:opacity-50 ${sizeStyles[variant]} ${className}`}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
      )}
      <span className="sr-only">{loading ? loadingLabel : label}</span>
    </button>
  );
}
