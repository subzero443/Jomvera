"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    console.error("Jomvera application error:", error);
  }, [error]);

  const handleTryAgain = async () => {
    if (retrying) return;
    setRetrying(true);
    try {
      if (typeof window !== "undefined" && "caches" in window) {
        const cacheKeys = await window.caches.keys();
        await Promise.all(
          cacheKeys.map((key) => window.caches.delete(key))
        );
      }
    } catch {
      // Ignore cache storage errors
    }
    try {
      router.refresh();
      reset();
    } catch {
      // Fallback to hard browser reload below
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#FAFAF8] px-4 py-12 text-neutral-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FEF08A]/25 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-[30px] border border-neutral-200 bg-white shadow-[0_24px_70px_-24px_rgba(10,10,15,0.2)]">
        <div
          aria-hidden="true"
          className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]"
        />

        <div className="p-7 text-center sm:p-10">
          <div className="flex justify-center">
            <JomveraLogo size="md" whiteBg={false} />
          </div>

          <div className="mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-neutral-950 text-[#FEF08A] shadow-lg ring-2 ring-[#FEF08A]/50">
            <AlertTriangle className="h-8 w-8" />
          </div>

          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#A36D00]">
            Temporary Hiccup
          </p>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            Something interrupted this page
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-neutral-600">
            Don&apos;t worry — your account and data are safe. Click retry below
            or head back to your Jomvera feed.
          </p>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              disabled={retrying}
              onClick={() => void handleTryAgain()}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3 text-xs font-black text-neutral-950 shadow-xs ring-1 ring-[#E5A00D]/50 transition hover:bg-[#E5A00D] disabled:opacity-70"
            >
              <RefreshCw
                className={`h-4 w-4 ${retrying ? "animate-spin" : ""}`}
              />
              <span>{retrying ? "Refreshing..." : "Try Again"}</span>
            </button>
            <Link
              href="/home"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-6 py-3 text-xs font-extrabold text-neutral-900 transition hover:bg-neutral-100"
            >
              <Home className="h-4 w-4 text-[#E5A00D]" />
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
