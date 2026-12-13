"use client";

import React, { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import {
  JomveraTheme,
  applyJomveraTheme,
  readStoredTheme,
  subscribeJomveraTheme,
  toggleJomveraTheme,
} from "@/lib/theme";

const getServerThemeSnapshot = (): JomveraTheme => "light";

export function useJomveraTheme() {
  const theme = useSyncExternalStore(
    subscribeJomveraTheme,
    readStoredTheme,
    getServerThemeSnapshot
  );

  return {
    theme,
    isDark: theme === "dark",
    setTheme: applyJomveraTheme,
    toggleTheme: toggleJomveraTheme,
  };
}

interface ThemeToggleProps {
  variant?: "compact" | "switch";
  className?: string;
}

export default function ThemeToggle({
  variant = "compact",
  className = "",
}: ThemeToggleProps) {
  const { isDark, toggleTheme } = useJomveraTheme();

  if (variant === "switch") {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        onClick={() => toggleTheme()}
        className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer items-center rounded-full border transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCBC0C] ${
          isDark
            ? "border-[#FCBC0C]/60 bg-[#FCBC0C]"
            : "border-neutral-300 bg-neutral-200"
        } ${className}`}
      >
        <span
          className={`inline-flex h-5.5 w-5.5 transform items-center justify-center rounded-full shadow-sm transition-transform duration-200 ${
            isDark
              ? "translate-x-6.5 bg-neutral-950 text-[#FCBC0C]"
              : "translate-x-0.5 bg-white text-neutral-900"
          }`}
        >
          {isDark ? (
            <Moon className="h-3 w-3" />
          ) : (
            <Sun className="h-3 w-3 text-[#E5A00D]" />
          )}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggleTheme()}
      aria-pressed={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-all duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FCBC0C] ${
        isDark
          ? "border-[#FCBC0C]/50 bg-[#1A1A1F] text-[#FCBC0C] shadow-[0_0_16px_rgba(252,188,12,0.16)] hover:border-[#FCBC0C] hover:bg-[#23232A]"
          : "border-neutral-200 bg-[#FAFAF8] text-neutral-800 hover:border-neutral-950 hover:bg-neutral-950 hover:text-[#FCBC0C]"
      } ${className}`}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Moon aria-hidden="true" className="h-4 w-4" />
      )}
    </button>
  );
}
