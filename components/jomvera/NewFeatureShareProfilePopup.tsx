"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import {
  ArrowRight,
  GraduationCap,
  Share2,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";

export const SHARE_PROFILE_POPUP_SESSION_KEY =
  "jomvera_welcome_popup_v5_dismissed";

interface ActiveMemberProfile {
  handle: string;
  fullName: string;
  avatarUrl?: string;
  campus?: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
}

export default function NewFeatureShareProfilePopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [member, setMember] = useState<ActiveMemberProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      if (window.sessionStorage.getItem(SHARE_PROFILE_POPUP_SESSION_KEY) === "1") {
        return;
      }
    } catch {
      return;
    }

    const loadMember = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const profile = data?.profile;
        const user = data?.user;
        if (!user || !profile?.handle || cancelled) return;

        const cleanHandle = String(profile.handle).trim().replace(/^@+/, "");
        if (!cleanHandle) return;

        setMember({
          handle: cleanHandle,
          fullName:
            (typeof profile.full_name === "string" && profile.full_name.trim()) ||
            cleanHandle,
          avatarUrl:
            typeof profile.avatar_url === "string" ? profile.avatar_url : undefined,
          campus:
            typeof profile.campus === "string" ? profile.campus : undefined,
          isVerified: Boolean(profile.is_verified),
          isBusinessVerified:
            profile.role === "business" ||
            profile.subscription_tier === "BUSINESS",
        });
        setIsOpen(true);
      } catch {
        // Ignore transient network errors
      }
    };

    const timer = window.setTimeout(() => {
      void loadMember();
    }, 800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      window.sessionStorage.setItem(SHARE_PROFILE_POPUP_SESSION_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  if (!isOpen || !member) return null;

  const firstName = member.fullName.split(" ")[0] || member.handle;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      role="presentation"
      onClick={handleDismiss}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="jomvera-welcome-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-neutral-200 bg-white shadow-2xl"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]" />

        <div className="p-5 sm:p-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <UserAvatar
                src={member.avatarUrl}
                name={member.fullName}
                handle={member.handle}
                className="h-12 w-12 shrink-0 ring-2 ring-[#FCBC0C]/60"
              />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#9A6700]">
                  <Sparkles className="h-3 w-3 text-[#E5A00D]" />
                  <span>Welcome to Jomvera</span>
                </span>
                <div className="mt-1 flex items-center gap-1">
                  <h2
                    id="jomvera-welcome-title"
                    className="truncate text-lg font-black tracking-tight text-neutral-950"
                  >
                    Hi {firstName}, welcome!
                  </h2>
                  {member.isVerified && (
                    <VerifiedTick
                      variant={member.isBusinessVerified ? "business" : "creator"}
                      className="h-4 w-4 shrink-0"
                    />
                  )}
                </div>
                {member.campus && (
                  <p className="truncate text-[11px] font-semibold text-neutral-500">
                    @{member.handle} · {member.campus}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close welcome greeting"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 space-y-2">
            <h3 className="text-base font-black tracking-tight text-neutral-950 sm:text-[17px]">
              Verified Scholarships. Live-Tracked.
            </h3>
            <p className="text-xs leading-relaxed text-neutral-700 sm:text-[13px]">
              Africa&apos;s AI opportunity pipeline —{" "}
              <strong className="text-neutral-950">
                zero fake links, zero radio silence.
              </strong>{" "}
              Free for students — funded by scholarship bodies, tech companies
              &amp; employers reaching verified talent.
            </p>
            <p className="text-xs leading-relaxed text-neutral-600 sm:text-[12.5px]">
              Match with verified Nigerian and global scholarships by CGPA, WAEC
              &amp; IELTS/Duolingo, grade your A4 SOP with Jomvera AI, and track
              real provider updates (Submitted → Shortlisted → Awarded).
            </p>
          </div>

          {/* 3 Simple Highlights */}
          <div className="mt-4 space-y-2.5 rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <GraduationCap className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-black text-neutral-950">
                  Match Verified Scholarships
                </p>
                <p className="text-[11.5px] leading-snug text-neutral-600">
                  Nigerian &amp; global scholarships matched by CGPA, WAEC &amp;
                  IELTS/Duolingo — zero fake links.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                <Share2 className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-black text-neutral-950">
                  Grade Your A4 SOP with Jomvera AI
                </p>
                <p className="text-[11.5px] leading-snug text-neutral-600">
                  Draft, refine, and score your A4 SOP, CVs, and essays using
                  your real academic profile.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#9A6700]">
                <TrendingUp className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-black text-neutral-950">
                  Track Live Provider Updates
                </p>
                <p className="text-[11.5px] leading-snug text-neutral-600">
                  Zero radio silence — follow verified provider updates:
                  Submitted → Shortlisted → Awarded.
                </p>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Link
              href="/opportunities"
              onClick={handleDismiss}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-5 py-3 text-xs font-black text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Find Scholarships (AI)</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleDismiss}
              className="flex-1 cursor-pointer rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs font-extrabold text-neutral-900 transition hover:bg-neutral-50"
            >
              Start Exploring
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
