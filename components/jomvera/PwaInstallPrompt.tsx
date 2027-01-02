"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Download,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const PWA_BANNER_DISMISSED_KEY = "jomvera_pwa_install_dismissed_v1";
const COOKIE_CONSENT_KEY = "jomvera_cookie_consent_v1";

let cachedInstallPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<
  (event: BeforeInstallPromptEvent | null) => void
>();

function notifyPromptListeners(event: BeforeInstallPromptEvent | null) {
  cachedInstallPrompt = event;
  promptListeners.forEach((listener) => listener(event));
}

function isRunningStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    Boolean(nav.standalone)
  );
}

function detectPlatform(): "ios" | "android" | "mac-safari" | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  const isIos =
    /iphone|ipad|ipod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIos) return "ios";
  if (/android/.test(ua)) return "android";
  const isSafari =
    /safari/.test(ua) && !/chrome|crios|edg|opr|firefox/.test(ua);
  if (isSafari && /macintosh|mac os x/.test(ua)) return "mac-safari";
  return "desktop";
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(() => cachedInstallPrompt);
  const [isInstalled, setIsInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [platform, setPlatform] = useState<
    "ios" | "android" | "mac-safari" | "desktop"
  >("desktop");

  useEffect(() => {
    setPlatform(detectPlatform());
    if (isRunningStandalone()) {
      setIsInstalled(true);
      return;
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {
          // Ignore unsupported contexts
        });
    }

    const syncListener = (evt: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(evt);
    };
    promptListeners.add(syncListener);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      notifyPromptListeners(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      notifyPromptListeners(null);
      window.dispatchEvent(new CustomEvent("jomvera:pwa-installed"));
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      promptListeners.delete(syncListener);
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<
    "accepted" | "dismissed" | "manual-guide"
  > => {
    const promptEvent = deferredPrompt || cachedInstallPrompt;
    if (!promptEvent) {
      return "manual-guide";
    }

    setInstalling(true);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
        notifyPromptListeners(null);
        return "accepted";
      }
      return "dismissed";
    } catch {
      return "manual-guide";
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt]);

  return {
    canNativeInstall: Boolean(deferredPrompt),
    isInstalled,
    installing,
    platform,
    triggerInstall,
  };
}

interface PwaInstallButtonProps {
  className?: string;
  label?: string;
}

/**
 * Reusable "Install App" button for the public website Hero & Navbar.
 * Triggers native 1-tap PWA install on Android/Chrome/Edge, or opens a crisp
 * guided modal on iPhone/iPad Safari & other browsers.
 */
export function PwaInstallButton({
  className = "",
  label = "Install App",
}: PwaInstallButtonProps) {
  const { isInstalled, installing } = usePwaInstall();

  if (isInstalled) return null;

  return (
    <button
      type="button"
      disabled={installing}
      onClick={() =>
        window.dispatchEvent(new CustomEvent("jomvera:trigger-pwa-install"))
      }
      aria-label="Install Jomvera — Discover more and Connect"
      className={
        className ||
        "inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-neutral-950 bg-[#FCBC0C] px-6 py-3.5 text-sm font-extrabold text-neutral-950 shadow-md transition hover:-translate-y-0.5 hover:bg-[#eab00a] disabled:opacity-60"
      }
    >
      <Download className="h-4 w-4 shrink-0 stroke-[2.5]" />
      <span>{installing ? "Installing..." : label}</span>
    </button>
  );
}

/**
 * Public-website PWA Install Banner & Guided Install Modal.
 * Automatically greets new visitors on `/` (after cookie consent so banners
 * never overlap) and also responds to any "Install App" button click.
 */
export default function PwaInstallPrompt() {
  const { isInstalled, installing, platform, triggerInstall } = usePwaInstall();
  const [bannerVisible, setBannerVisible] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);

  const handleInstallClick = useCallback(async () => {
    const result = await triggerInstall();
    if (result === "accepted") {
      setBannerVisible(false);
      setGuideOpen(false);
      setInstalledToast(true);
      window.setTimeout(() => setInstalledToast(false), 4500);
      return;
    }
    if (result === "manual-guide") {
      setGuideOpen(true);
    }
  }, [triggerInstall]);

  useEffect(() => {
    if (isInstalled) {
      setBannerVisible(false);
      return;
    }

    const maybeShowBanner = (delayMs: number) => {
      return window.setTimeout(() => {
        if (isRunningStandalone()) return;
        let dismissed = false;
        let hasCookieDecision = false;
        try {
          dismissed =
            window.sessionStorage.getItem(PWA_BANNER_DISMISSED_KEY) === "1";
          hasCookieDecision = Boolean(
            window.localStorage.getItem(COOKIE_CONSENT_KEY)
          );
        } catch {
          dismissed = false;
        }
        if (!dismissed && hasCookieDecision) {
          setBannerVisible(true);
        }
      }, delayMs);
    };

    let timer = maybeShowBanner(2200);

    const onCookieDecided = () => {
      window.clearTimeout(timer);
      timer = maybeShowBanner(900);
    };

    const onManualTrigger = () => {
      void handleInstallClick();
    };

    const onInstalled = () => {
      setBannerVisible(false);
      setGuideOpen(false);
      setInstalledToast(true);
      window.setTimeout(() => setInstalledToast(false), 4500);
    };

    window.addEventListener("jomvera:cookie-consent-decided", onCookieDecided);
    window.addEventListener("jomvera:trigger-pwa-install", onManualTrigger);
    window.addEventListener("jomvera:pwa-installed", onInstalled);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(
        "jomvera:cookie-consent-decided",
        onCookieDecided
      );
      window.removeEventListener("jomvera:trigger-pwa-install", onManualTrigger);
      window.removeEventListener("jomvera:pwa-installed", onInstalled);
    };
  }, [handleInstallClick, isInstalled]);

  const dismissBanner = () => {
    setBannerVisible(false);
    try {
      window.sessionStorage.setItem(PWA_BANNER_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  return (
    <>
      {/* Sleek Floating PWA Install Banner for New Public Visitors */}
      {bannerVisible && !isInstalled && !guideOpen && (
        <aside
          role="dialog"
          aria-label="Install Jomvera — Discover more and Connect"
          className="fixed bottom-4 left-3 right-3 z-[85] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-white/95 p-3.5 shadow-[0_20px_50px_-12px_rgba(10,10,15,0.28)] backdrop-blur-xl sm:bottom-5 sm:left-auto sm:right-5 sm:mx-0 sm:w-[24rem]"
        >
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/jomvera-192.png?v=play-v2"
              alt="Jomvera App icon"
              className="h-11 w-11 shrink-0 rounded-xl border border-amber-200 bg-amber-50 object-cover shadow-xs"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-neutral-950">
                Install the Jomvera App
              </p>
              <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-neutral-600">
                Fast home-screen access, full-screen vibes &amp; live campus alerts.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={installing}
              onClick={() => void handleInstallClick()}
              className="cursor-pointer rounded-full bg-[#FCBC0C] px-3.5 py-1.5 text-[11px] font-black text-neutral-950 shadow-xs transition hover:bg-[#eab00a] disabled:opacity-60"
            >
              {installing ? "..." : "Install"}
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Close install banner"
              className="cursor-pointer rounded-full p-1 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Guided Install Modal (iPhone / iPad Safari & Browsers without native prompt) */}
      {guideOpen && (
        <div
          role="presentation"
          onClick={() => setGuideOpen(false)}
          className="fixed inset-0 z-[105] flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-xs"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="jomvera-pwa-guide-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl"
          >
            <div className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]" />
            <div className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/icons/jomvera-192.png?v=play-v2"
                    alt="Jomvera App icon"
                    className="h-12 w-12 rounded-2xl border border-amber-200 bg-amber-50 object-cover shadow-xs"
                  />
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#A36D00]">
                      Install Jomvera
                    </p>
                    <h3
                      id="jomvera-pwa-guide-title"
                      className="text-lg font-black tracking-tight text-neutral-950"
                    >
                      Verified Scholarships. Live-Tracked.
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label="Close install guide"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-neutral-100 text-neutral-600 transition hover:bg-neutral-200 hover:text-neutral-950"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                Africa&apos;s AI opportunity pipeline — zero fake links, zero
                radio silence. Match verified scholarships by CGPA, WAEC &amp;
                IELTS/Duolingo, grade your A4 SOP with Jomvera AI, and track
                real provider updates (Submitted → Shortlisted → Awarded) right
                from your home screen.
              </p>

              {platform === "ios" ? (
                <ol className="mt-4 space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-neutral-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-[#FCBC0C]">
                      1
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      Tap the{" "}
                      <strong className="inline-flex items-center gap-1 font-extrabold text-neutral-950">
                        <Share className="h-3.5 w-3.5 text-[#C98E00]" />
                        Share
                      </strong>{" "}
                      button in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-[#FCBC0C]">
                      2
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      Scroll and tap{" "}
                      <strong className="inline-flex items-center gap-1 font-extrabold text-neutral-950">
                        <PlusSquare className="h-3.5 w-3.5 text-[#C98E00]" />
                        Add to Home Screen
                      </strong>
                      , then tap <strong>Add</strong>.
                    </span>
                  </li>
                </ol>
              ) : platform === "mac-safari" ? (
                <ol className="mt-4 space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-neutral-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-[#FCBC0C]">
                      1
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      In Safari&apos;s top menu bar, click <strong>File</strong>{" "}
                      (or the <strong>Share</strong> icon in the toolbar).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-[#FCBC0C]">
                      2
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      Select <strong>Add to Dock</strong> and click{" "}
                      <strong>Add</strong> to launch Jomvera like a native Mac app.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4 text-xs text-neutral-800">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-[#FCBC0C]">
                      1
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      Open your browser menu (<strong>⋮</strong>) or click the{" "}
                      <strong className="inline-flex items-center gap-1 font-extrabold text-neutral-950">
                        <Smartphone className="h-3.5 w-3.5 text-[#C98E00]" />
                        Install
                      </strong>{" "}
                      icon in the address bar.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[11px] font-black text-[#FCBC0C]">
                      2
                    </span>
                    <span className="pt-0.5 leading-relaxed">
                      Tap <strong>Install app</strong> /{" "}
                      <strong>Add to Home screen</strong> to install Jomvera.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="mt-5 w-full cursor-pointer rounded-full bg-neutral-950 py-3 text-xs font-extrabold text-white transition hover:bg-neutral-800"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Toast After Successful PWA Installation */}
      {installedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-[110] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-[#FCBC0C]/45 bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white shadow-2xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FCBC0C]" />
          <span>Jomvera App installed! Open it anytime from your home screen.</span>
        </div>
      )}
    </>
  );
}
