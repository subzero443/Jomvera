"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/jomvera/UserAvatar";
import JomveraAiPricingCards from "@/components/jomvera/JomveraAiPricingCards";
import { ArrowRight, Crown, X } from "lucide-react";

export const SHARE_PROFILE_POPUP_SESSION_KEY =
  "jomvera_ai_plan_popup_v1_dismissed";

interface ActiveMemberProfile {
  handle: string;
  fullName: string;
  avatarUrl?: string;
  campus?: string;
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/65 p-2.5 backdrop-blur-xs sm:items-center sm:p-5"
      role="presentation"
      onClick={handleDismiss}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="jomvera-ai-plan-popup-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-[24px] border border-neutral-200 bg-[#FAFAF8] shadow-2xl sm:rounded-3xl dark:border-neutral-800 dark:bg-[#0d0d12]"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]" />

        <div className="p-4 sm:p-6">
          {/* Signed-in Member Bar */}
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-neutral-200/80 pb-3.5 dark:border-neutral-800">
            <div className="flex min-w-0 items-center gap-3">
              <UserAvatar
                src={member.avatarUrl}
                name={member.fullName}
                handle={member.handle}
                className="h-10 w-10 shrink-0 ring-2 ring-[#FCBC0C]/60"
              />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#9A6700] dark:text-[#FCBC0C]">
                  <Crown className="h-3 w-3" />
                  <span>Jomvera AI Plans</span>
                </span>
                <h2
                  id="jomvera-ai-plan-popup-title"
                  className="truncate text-sm font-black tracking-tight text-neutral-950 sm:text-base dark:text-white"
                >
                  Choose your Jomvera AI plan, {firstName}
                </h2>
                <p className="truncate text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                  @{member.handle}
                  {member.campus ? ` · ${member.campus}` : ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close AI plan modal"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Live Signed-In AI Plan Cards (Horizontal Swipeable) */}
          <JomveraAiPricingCards
            mode="account"
            callbackPath="/opportunities"
            compactHeader
            layout="carousel"
          />

          <div className="mt-4 flex flex-col gap-2 border-t border-neutral-200/80 pt-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800">
            <Link
              href="/opportunities"
              onClick={handleDismiss}
              className="jv-btn jv-btn-secondary jv-btn-sm w-full sm:w-auto"
            >
              <span>Open Jomvera AI Workspace</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleDismiss}
              className="jv-btn jv-btn-soft jv-btn-sm w-full sm:w-auto"
            >
              Continue on Current Plan
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
