"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSiteOrigin } from "@/lib/posts/share-utils";
import {
  CAMPUS_BUSINESS_PLANS,
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
} from "@/types/database";
import UserAvatar from "@/components/jomvera/UserAvatar";

const SPONSORED_EVENT_PRICE_NGN = 10000;
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Check,
  Copy,
  Globe,
  Hash,
  Megaphone,
  MessageCircle,
  Send,
  Share2,
  Smartphone,
  SmilePlus,
  Sparkles,
  Store,
  TrendingUp,
  X,
} from "lucide-react";

export const SHARE_PROFILE_POPUP_SESSION_KEY =
  "jomvera_whats_new_popup_v4_dismissed";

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
  const [activeTab, setActiveTab] = useState<"creator" | "business" | "share">(
    "creator"
  );
  const [member, setMember] = useState<ActiveMemberProfile | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");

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
    }, 900);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  const profileUrl = useMemo(() => {
    if (!member) return "";
    const origin = getSiteOrigin();
    return `${origin}/${encodeURIComponent(member.handle.toLowerCase())}/profile`;
  }, [member]);

  const shareMessage = useMemo(() => {
    if (!member) return "";
    const campusPart = member.campus ? ` (${member.campus})` : "";
    return `Check out ${member.fullName} (@${member.handle})${campusPart} on Jomvera!`;
  }, [member]);

  const shareLinks = useMemo(() => {
    const combined = `${shareMessage}\n${profileUrl}`;
    return {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(combined)}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        shareMessage
      )}&url=${encodeURIComponent(profileUrl)}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(
        profileUrl
      )}&text=${encodeURIComponent(shareMessage)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        profileUrl
      )}`,
    };
  }, [profileUrl, shareMessage]);

  const supportsNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleDismiss = () => {
    setIsOpen(false);
    try {
      window.sessionStorage.setItem(SHARE_PROFILE_POPUP_SESSION_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleCopyLink = async () => {
    setFeedbackError("");
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profileUrl);
      } else {
        const input = document.createElement("textarea");
        input.value = profileUrl;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedbackError("Unable to copy link. Please copy it manually below.");
    }
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare || !member) return;
    setFeedbackError("");
    try {
      await navigator.share({
        title: `${member.fullName} (@${member.handle}) on Jomvera`,
        text: shareMessage,
        url: profileUrl,
      });
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setFeedbackError("Share sheet was cancelled or unavailable.");
    }
  };

  if (!isOpen || !member) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/60 p-3 backdrop-blur-xs sm:items-center sm:p-4"
      role="presentation"
      onClick={handleDismiss}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-feature-share-profile-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-neutral-200 bg-white shadow-2xl"
      >
        <div className="h-1 w-full bg-[#FCBC0C]" />

        <div className="p-5 sm:p-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#9A6700]">
                <Sparkles className="h-3 w-3 text-[#E5A00D]" />
                <span>
                  {activeTab === "creator"
                    ? "Creator Subscription"
                    : activeTab === "business"
                      ? "Grow on Jomvera"
                      : "New Feature"}
                </span>
              </span>
              <h2
                id="new-feature-share-profile-title"
                className="mt-2 text-base font-black tracking-tight text-neutral-950 sm:text-lg"
              >
                {activeTab === "creator"
                  ? "Get paid to post & become a Global Campus Creator"
                  : activeTab === "business"
                    ? "Jomvera goes beyond posts & campus discovery"
                    : "Share Profile"}
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium text-neutral-500">
                {activeTab === "creator"
                  ? "Create engaging content, get verified with the yellow badge, and meet eligibility criteria ahead of the monetisation month."
                  : activeTab === "business"
                    ? "Businesses, brands & organizers can run Sponsored Ads or launch a Campus Business Profile."
                    : "Share your Jomvera profile link anywhere"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close welcome popup"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3-Tab Switcher: Creator Pro | Ads & Business | Share Profile */}
          <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-1">
            <button
              type="button"
              onClick={() => setActiveTab("creator")}
              className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10.5px] font-extrabold transition sm:text-[11px] ${
                activeTab === "creator"
                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              <Award className="h-3.5 w-3.5 shrink-0" />
              <span>Creator Pro</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("business")}
              className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10.5px] font-extrabold transition sm:text-[11px] ${
                activeTab === "business"
                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              <Megaphone className="h-3.5 w-3.5 shrink-0" />
              <span>Ads &amp; Biz</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("share")}
              className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10.5px] font-extrabold transition sm:text-[11px] ${
                activeTab === "share"
                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              <Share2 className="h-3.5 w-3.5 shrink-0" />
              <span>Share</span>
            </button>
          </div>

          {activeTab === "creator" ? (
            <div className="mt-4 space-y-3.5">
              {/* Price Hero Card */}
              <div className="rounded-2xl border border-amber-300 bg-neutral-950 p-4 text-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                    <BadgeCheck className="h-3 w-3" />
                    <span>Jomvera Creator Pro</span>
                  </span>
                  <span className="text-[11px] font-bold text-[#FCBC0C]">
                    Yellow Badge
                  </span>
                </div>
                <p className="mt-3 text-3xl font-black tracking-tight text-white">
                  ₦1,500
                  <span className="ml-1 text-xs font-semibold text-neutral-400">
                    / month
                  </span>
                </p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-neutral-300">
                  Subscribe now to build your audience and stay eligible until
                  the official monetisation month launches.
                </p>
              </div>

              {/* Creator Benefits */}
              <div className="space-y-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-xs text-neutral-700">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-[#9A6700]">
                    <BadgeCheck className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-neutral-950">
                      Yellow Verified Creator Badge
                    </strong>{" "}
                    — Stand out and grow followers faster across campuses.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-[#9A6700]">
                    <TrendingUp className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-neutral-950">
                      Get Paid to Post
                    </strong>{" "}
                    — Keep meeting eligibility criteria for Creator monetisation
                    &amp; brand opportunities.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-[#9A6700]">
                    <Award className="h-3.5 w-3.5" />
                  </span>
                  <span>
                    <strong className="text-neutral-950">
                      Global Campus Creator Status
                    </strong>{" "}
                    — Unlock Creator Studio analytics &amp; priority reach.
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/subscriptions"
                  onClick={handleDismiss}
                  className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-3 text-xs font-black text-neutral-950 shadow-xs transition hover:bg-[#eab00a]"
                >
                  <span>Subscribe for ₦1,500/mo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ) : activeTab === "business" ? (
            <div className="mt-4 space-y-3.5">
              {/* Sponsored Ads Pricing */}
              <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                    <Megaphone className="h-3.5 w-3.5 text-[#E5A00D]" />
                    <span>Sponsored Ads Pricing</span>
                  </span>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-[#9A6700]">
                    Reach campuses
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {SPONSORED_AD_CAMPAIGN_IDS.map((id) => {
                    const plan = SPONSORED_AD_CAMPAIGNS[id];
                    const isPopular = id === "PROMO_7_DAYS";
                    return (
                      <div
                        key={id}
                        className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-[11px] ${
                          isPopular
                            ? "border-[#FCBC0C] bg-amber-50/80"
                            : "border-neutral-200/80 bg-white"
                        } ${id === "PROMO_30_DAYS" ? "col-span-2" : ""}`}
                      >
                        <span className="font-bold capitalize text-neutral-700">
                          {plan.durationDays} {plan.durationDays === 1 ? "day" : "days"}
                          {isPopular ? " · Popular" : ""}
                        </span>
                        <span className="font-black text-neutral-950">
                          ₦{plan.amount.toLocaleString("en-NG")}
                        </span>
                      </div>
                    );
                  })}
                  <div className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-2.5 py-2 text-[11px]">
                    <span className="font-bold text-neutral-800">
                      Sponsored Event Ad (7 days · auto-deleted)
                    </span>
                    <span className="shrink-0 font-black text-neutral-950">
                      ₦{SPONSORED_EVENT_PRICE_NGN.toLocaleString("en-NG")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Campus Business Profile Subscriptions */}
              <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5">
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                  <Store className="h-3.5 w-3.5 text-[#E5A00D]" />
                  <span>Campus Business Profile Plans</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(["basic", "premium"] as const).map((tierKey) => {
                    const biz = CAMPUS_BUSINESS_PLANS[tierKey];
                    return (
                      <div
                        key={tierKey}
                        className={`rounded-xl border p-2.5 ${
                          tierKey === "premium"
                            ? "border-neutral-950 bg-neutral-950 text-white"
                            : "border-neutral-200 bg-white text-neutral-950"
                        }`}
                      >
                        <p
                          className={`text-[10px] font-black uppercase tracking-wider ${
                            tierKey === "premium"
                              ? "text-[#FCBC0C]"
                              : "text-neutral-500"
                          }`}
                        >
                          {biz.name}
                        </p>
                        <p className="mt-1 text-sm font-black">
                          ₦{biz.amount.toLocaleString("en-NG")}
                          <span
                            className={`text-[10px] font-semibold ${
                              tierKey === "premium"
                                ? "text-neutral-400"
                                : "text-neutral-500"
                            }`}
                          >
                            /mo
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Direct CTAs */}
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/discover?view=ads"
                  onClick={handleDismiss}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a]"
                >
                  <span>Run Ads</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/discover"
                  onClick={handleDismiss}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
                >
                  <span>List Business</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
          {/* Logged-in User Profile Card */}
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3">
            <UserAvatar
              src={member.avatarUrl}
              name={member.fullName}
              handle={member.handle}
              className="h-11 w-11 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <p className="truncate text-sm font-extrabold text-neutral-950">
                  {member.fullName}
                </p>
                {member.isVerified && (
                  <VerifiedTick
                    variant={member.isBusinessVerified ? "business" : "creator"}
                    className="h-4 w-4 shrink-0"
                  />
                )}
              </div>
              <p className="truncate text-xs font-semibold text-neutral-500">
                @{member.handle}
                {member.campus ? ` · ${member.campus}` : ""}
              </p>
            </div>
          </div>

          {/* Copy Profile Link */}
          <div className="mt-4">
            <label
              htmlFor="new-feature-share-profile-url"
              className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-neutral-500"
            >
              Profile Link
            </label>
            <div className="flex items-center gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-1.5 pl-3">
              <input
                id="new-feature-share-profile-url"
                type="text"
                readOnly
                value={profileUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-neutral-800 outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-neutral-950 text-white hover:bg-neutral-800"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-[#FCBC0C]" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Social Share Buttons */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            <a
              href={shareLinks.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-emerald-300 hover:bg-emerald-50/60"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-white">
                <MessageCircle className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-bold text-neutral-900">
                WhatsApp
              </span>
            </a>

            <a
              href={shareLinks.x}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-neutral-400 hover:bg-neutral-100"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-950 text-xs font-black text-white">
                𝕏
              </span>
              <span className="text-[11px] font-bold text-neutral-900">X</span>
            </a>

            <a
              href={shareLinks.telegram}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-sky-300 hover:bg-sky-50/60"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-sky-500 text-white">
                <Send className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-bold text-neutral-900">
                Telegram
              </span>
            </a>

            <a
              href={shareLinks.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-neutral-200 bg-white px-2 py-3 text-center transition hover:border-blue-300 hover:bg-blue-50/60"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-white">
                <Globe className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-bold text-neutral-900">
                Facebook
              </span>
            </a>
          </div>

          {supportsNativeShare && (
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#FCBC0C] px-4 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#e5aa0a]"
            >
              <Smartphone className="h-4 w-4" />
              <span>More Apps (Instagram, Snapchat, SMS...)</span>
            </button>
          )}

          {/* Also New on Jomvera */}
          <div className="mt-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3">
            <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-[#9A6700]">
              Also New on Jomvera
            </p>
            <div className="space-y-1.5 text-[11.5px] text-neutral-700">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-[#9A6700]">
                  <Hash className="h-3 w-3" />
                </span>
                <span>
                  <strong className="text-neutral-950">Hashtags &amp; Mentions</strong>{" "}
                  — Tag friends &amp; topics when posting
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-100 text-[#9A6700]">
                  <SmilePlus className="h-3 w-3" />
                </span>
                <span>
                  <strong className="text-neutral-950">Comment Stickers</strong>{" "}
                  — React with 😭😂❤️ or upload your own stickers
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-700">
                  <MessageCircle className="h-3 w-3" />
                </span>
                <span>
                  <strong className="text-neutral-950">Upgraded Chat Inbox</strong>{" "}
                  — Online status, read ticks &amp; live previews
                </span>
              </div>
            </div>
          </div>

          {feedbackError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
            >
              {feedbackError}
            </p>
          )}
            </>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            className="mt-3 w-full cursor-pointer rounded-xl py-2 text-center text-xs font-bold text-neutral-500 transition hover:text-neutral-900"
          >
            Maybe later
          </button>
        </div>
      </section>
    </div>
  );
}
