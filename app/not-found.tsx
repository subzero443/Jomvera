import React from "react";
import Link from "next/link";
import JomveraLogo from "@/components/JomveraLogo";
import { ArrowRight, Compass, Home, SearchX, Sparkles } from "lucide-react";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#FAFAF8] px-4 py-12 text-neutral-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FEF08A]/30 blur-3xl"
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
            <SearchX className="h-8 w-8" />
          </div>

          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
            404 · Page Not Found
          </p>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
            This campus link moved or expired
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-neutral-600">
            The post, video, or profile you&apos;re looking for may have expired,
            been removed, or the link might have a typo.
          </p>

          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link
              href="/home"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FEF08A] px-6 py-3 text-xs font-black text-neutral-950 shadow-xs ring-1 ring-[#EAB308]/50 transition hover:bg-[#FDE047]"
            >
              <Home className="h-4 w-4" />
              <span>Go to Home Feed</span>
            </Link>
            <Link
              href="/discover"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-6 py-3 text-xs font-extrabold text-neutral-900 transition hover:bg-neutral-100"
            >
              <Compass className="h-4 w-4 text-[#E5A00D]" />
              <span>Open Discover</span>
            </Link>
          </div>

          <div className="mt-5 border-t border-neutral-100 pt-4">
            <Link
              href="/opportunities"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#A36D00] hover:underline"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Browse Campus Opportunities</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
