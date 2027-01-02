"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  Cookie,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

const CONSENT_COOKIE_NAME = "jomvera_cookie_consent";
const CONSENT_STORAGE_KEY = "jomvera_cookie_consent_v1";
const CONSENT_META_STORAGE_KEY = "jomvera_cookie_consent_meta";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

type ConsentChoice = "accepted" | "declined";

function setBrowserCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof document === "undefined") return;
  const secureFlag =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(
    value
  )}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
}

function readExistingConsent(): ConsentChoice | null {
  if (typeof document === "undefined") return null;
  const cookieMatch = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CONSENT_COOKIE_NAME}=`));

  if (cookieMatch) {
    const raw = decodeURIComponent(cookieMatch.split("=")[1] || "");
    if (raw === "accepted" || raw === "declined") {
      return raw;
    }
  }

  try {
    const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (stored === "accepted" || stored === "declined") {
      return stored;
    }
  } catch {
    // Ignore storage restrictions
  }

  return null;
}

function persistConsentCookies(choice: ConsentChoice) {
  const timestamp = new Date().toISOString();

  // Always record the consent preference & strictly necessary session preference cookie
  setBrowserCookie(CONSENT_COOKIE_NAME, choice, ONE_YEAR_SECONDS);
  setBrowserCookie("jomvera_essential_cookies", "1", ONE_YEAR_SECONDS);
  setBrowserCookie("jomvera_consent_updated_at", timestamp, ONE_YEAR_SECONDS);

  if (choice === "accepted") {
    setBrowserCookie("jomvera_preferences_cookies", "1", ONE_YEAR_SECONDS);
    setBrowserCookie("jomvera_discovery_cookies", "1", ONE_YEAR_SECONDS);
  } else {
    setBrowserCookie("jomvera_preferences_cookies", "0", ONE_YEAR_SECONDS);
    setBrowserCookie("jomvera_discovery_cookies", "0", ONE_YEAR_SECONDS);
  }

  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
    window.localStorage.setItem(
      CONSENT_META_STORAGE_KEY,
      JSON.stringify({
        choice,
        updatedAt: timestamp,
        essential: true,
        preferences: choice === "accepted",
        discovery: choice === "accepted",
      })
    );
  } catch {
    // Ignore storage restrictions
  }
}

function CookieConsentBannerInner() {
  const pathname = usePathname();
  const isAdminRoute =
    pathname === "/auth/admin-room" ||
    pathname.startsWith("/auth/admin-room/");
  const isPublicLanding = pathname === "/";

  const [visible, setVisible] = useState(() => pathname === "/");
  const [closing, setClosing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isAdminRoute) return;

    if (isPublicLanding) {
      const immediateTimer = window.setTimeout(() => {
        setClosing(false);
        setVisible(true);
      }, 0);
      return () => window.clearTimeout(immediateTimer);
    }

    const timer = window.setTimeout(() => {
      if (!readExistingConsent()) {
        setClosing(false);
        setVisible(true);
      } else {
        setVisible(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [isAdminRoute, isPublicLanding, pathname]);

  const handleDecision = (choice: ConsentChoice) => {
    persistConsentCookies(choice);
    window.dispatchEvent(new CustomEvent("jomvera:cookie-consent-decided"));
    setClosing(true);

    window.setTimeout(() => {
      setVisible(false);
      setClosing(false);
      setToastMessage(
        choice === "accepted"
          ? "Cookies accepted and saved on Jomvera."
          : "Choice saved — optional cookies declined."
      );
      window.setTimeout(() => {
        setToastMessage(null);
      }, 2800);
    }, 220);
  };

  if (isAdminRoute) return null;

  const cardBody = (
    <div className="max-h-[calc(100dvh-1.5rem)] overflow-y-auto overflow-x-hidden rounded-[22px] border border-neutral-200 bg-white/95 shadow-[0_24px_70px_-18px_rgba(10,10,15,0.28)] backdrop-blur-xl sm:rounded-[26px]">
      {/* Signature Jomvera Gold Yellow accent bar */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]"
      />

      <div className="p-3.5 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C] shadow-xs sm:h-10 sm:w-10">
            <Cookie className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2
              id="jomvera-cookie-title"
              className="text-sm font-black tracking-tight text-neutral-950 sm:text-[15px]"
            >
              We use cookies on Jomvera
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-neutral-600">
              <strong className="font-extrabold text-neutral-950">
                Verified Scholarships. Live-Tracked.
              </strong>{" "}
              Africa&apos;s AI opportunity pipeline — zero fake links, zero radio
              silence. Free for students — funded by scholarship bodies, tech
              companies &amp; employers reaching verified talent. We use small
              cookies to keep it fast and secure:
            </p>
          </div>
        </div>

        <ul className="mt-3 space-y-1.5 rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-2.5 text-[11px] leading-snug text-neutral-700 sm:mt-3.5 sm:space-y-2 sm:p-3">
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
            <span>
              <strong className="font-extrabold text-neutral-950">
                Security &amp; Sign-In:
              </strong>{" "}
              Protects your session and remembers your 30-day login.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <SlidersHorizontal className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
            <span>
              <strong className="font-extrabold text-neutral-950">
                Profile &amp; Live Tracking:
              </strong>{" "}
              Saves your Light/Dark mode, CGPA, WAEC &amp; IELTS/Duolingo
              inputs, and tracked updates (Submitted → Shortlisted → Awarded).
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
            <span>
              <strong className="font-extrabold text-neutral-950">
                Jomvera AI &amp; Verified Matching:
              </strong>{" "}
              Powers Nigerian and global scholarship matching, A4 SOP grading,
              and faster opportunity discovery.
            </span>
          </li>
        </ul>

        <div className="mt-3.5 grid grid-cols-1 gap-2 min-[340px]:grid-cols-2 sm:mt-4 sm:gap-2.5">
          <button
            type="button"
            onClick={() => handleDecision("declined")}
            className="inline-flex w-full cursor-pointer items-center justify-center rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:bg-neutral-100 active:scale-[0.98]"
          >
            I decline
          </button>
          <button
            type="button"
            onClick={() => handleDecision("accepted")}
            className="inline-flex w-full cursor-pointer items-center justify-center rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-black text-neutral-950 shadow-xs ring-1 ring-[#E5A00D]/50 transition hover:bg-[#E5A00D] active:scale-[0.98]"
          >
            I agree
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-bold text-neutral-500 sm:mt-3">
          <Link href="/privacy" className="hover:underline">
            Privacy Policy
          </Link>
          <span>•</span>
          <Link href="/terms" className="hover:underline">
            Terms
          </Link>
          <span>•</span>
          <Link href="/support" className="hover:underline">
            Support
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {visible &&
        (isPublicLanding ? (
          <div
            className={`fixed inset-0 z-[110] flex items-end justify-center bg-neutral-950/45 p-3 backdrop-blur-xs transition-opacity duration-300 sm:items-center sm:p-4 ${
              closing ? "opacity-0 pointer-events-none" : "opacity-100"
            }`}
          >
            <aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="jomvera-cookie-title"
              className={`w-full max-w-md transition-all duration-300 ease-out ${
                closing
                  ? "translate-y-4 opacity-0 pointer-events-none"
                  : "translate-y-0 opacity-100"
              }`}
            >
              {cardBody}
            </aside>
          </div>
        ) : (
          <aside
            role="dialog"
            aria-modal="false"
            aria-labelledby="jomvera-cookie-title"
            className={`fixed inset-x-3 bottom-3 z-[110] mx-auto w-[calc(100%-1.5rem)] max-w-md transition-all duration-300 ease-out sm:inset-x-auto sm:bottom-5 sm:right-5 sm:mx-0 sm:w-[400px] md:w-[420px] ${
              closing
                ? "translate-y-4 opacity-0 pointer-events-none"
                : "translate-y-0 opacity-100"
            }`}
          >
            {cardBody}
          </aside>
        ))}

      {toastMessage && (
        <div
          role="status"
          className="fixed inset-x-3 bottom-3 z-[110] mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full border border-[#FCBC0C]/40 bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white shadow-xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:mx-0 sm:max-w-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FCBC0C]" />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
}

export default function CookieConsentBanner() {
  return (
    <Suspense fallback={null}>
      <CookieConsentBannerInner />
    </Suspense>
  );
}
