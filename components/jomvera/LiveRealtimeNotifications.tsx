"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  playJomveraNotificationSound,
  unlockJomveraNotificationSound,
} from "@/lib/notifications/notification-sound";
import { Bell, BellRing, MessageCircle, Sparkles, X } from "lucide-react";

const PUSH_DISMISSED_KEY = "jomvera_live_alerts_dismissed_v1";

interface LiveToastItem {
  id: string;
  title: string;
  body: string;
  url: string;
  kind: "activity" | "message" | "feed";
}

function detectDeviceType():
  | "ios"
  | "ipados"
  | "android"
  | "mobile"
  | "tablet"
  | "desktop" {
  if (typeof window === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  const isIpad =
    /ipad/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIpad) return "ipados";
  if (/iphone|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/tablet|playbook|silk/.test(ua)) return "tablet";
  if (/mobi/.test(ua) || window.innerWidth < 640) {
    return "mobile";
  }
  if (window.innerWidth <= 1024 && navigator.maxTouchPoints > 0) {
    return "tablet";
  }
  return "desktop";
}

function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    Boolean(nav.standalone)
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputBuffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(outputBuffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return "";
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function formatActivityTitle(type: string): string {
  switch (type) {
    case "follow":
      return "New Follower on Jomvera";
    case "like":
      return "Someone liked your post";
    case "comment":
      return "New Reply on your post";
    case "repost":
      return "Someone reposted your post";
    case "mention":
      return "You were mentioned on Jomvera";
    case "success":
      return "Payment Confirmed on Jomvera";
    case "info":
      return "Trending on Jomvera";
    case "opportunity":
      return "New Opportunity on Jomvera";
    case "event":
      return "Campus Event Alert";
    default:
      return "New Activity on Jomvera";
  }
}

function LiveRealtimeNotificationsInner() {
  const pathname = usePathname();
  const router = useRouter();
  const [liveToast, setLiveToast] = useState<LiveToastItem | null>(null);
  const [showEnablePrompt, setShowEnablePrompt] = useState(false);
  const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);
  const [enablingAlerts, setEnablingAlerts] = useState(false);

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const isAdminRoute =
    pathname === "/auth/admin-room" ||
    pathname.startsWith("/auth/admin-room/");

  const showDeviceNotification = useCallback(async (item: LiveToastItem) => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const payload = {
      title: item.title,
      body: item.body,
      url: item.url,
      icon: "/icons/jomvera-192.png?v=play-v2",
      badge: "/icons/jomvera-192.png?v=play-v2",
      tag: item.id,
    };

    try {
      if ("serviceWorker" in navigator) {
        const reg =
          swRegRef.current || (await navigator.serviceWorker.ready.catch(() => null));
        if (reg) {
          swRegRef.current = reg;
          if (reg.active) {
            reg.active.postMessage({ type: "SHOW_NOTIFICATION", payload });
            return;
          }
          await reg.showNotification(payload.title, {
            body: payload.body,
            icon: payload.icon,
            badge: payload.badge,
            tag: payload.tag,
            data: { url: payload.url },
          });
          return;
        }
      }
      const n = new Notification(payload.title, {
        body: payload.body,
        icon: payload.icon,
        tag: payload.tag,
      });
      n.onclick = () => {
        window.focus();
        router.push(payload.url);
        n.close();
      };
    } catch {
      // Ignore blocked OS notifications quietly
    }
  }, [router]);

  const triggerLiveAlert = useCallback(
    (item: LiveToastItem) => {
      if (seenIdsRef.current.has(item.id)) return;
      seenIdsRef.current.add(item.id);
      if (seenIdsRef.current.size > 120) {
        const first = seenIdsRef.current.values().next().value;
        if (first) seenIdsRef.current.delete(first);
      }

      setLiveToast(item);
      playJomveraNotificationSound();
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setLiveToast(null);
      }, 5500);

      void showDeviceNotification(item);
    },
    [showDeviceNotification]
  );

  const registerWebPushSubscription = useCallback(async () => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    try {
      const reg =
        swRegRef.current ||
        (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
      swRegRef.current = reg;

      if (!("PushManager" in window)) return;

      const configRes = await fetch("/api/push/subscribe", {
        cache: "no-store",
      });
      if (!configRes.ok) return;
      const config: { vapidPublicKey?: string; pushConfigured?: boolean } =
        await configRes.json();

      if (!config.pushConfigured || !config.vapidPublicKey) return;

      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(config.vapidPublicKey),
        });
      }

      const p256dh = arrayBufferToBase64Url(subscription.getKey("p256dh"));
      const auth = arrayBufferToBase64Url(subscription.getKey("auth"));
      if (!p256dh || !auth) return;

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subscription.endpoint,
          p256dh,
          auth,
          deviceType: detectDeviceType(),
          topics: [
            "posts",
            "opportunities",
            "events",
            "activity",
            "payments",
            "trending",
            "reengagement",
          ],
        }),
      });
    } catch {
      // Non-fatal if push gateway / browser denies background push
    }
  }, []);

  const handleEnableAlerts = useCallback(async () => {
    if (enablingAlerts || typeof window === "undefined") return;
    if (!("Notification" in window)) {
      setShowEnablePrompt(false);
      return;
    }

    setEnablingAlerts(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        setShowEnablePrompt(false);
        await registerWebPushSubscription();
        triggerLiveAlert({
          id: `enabled-${Date.now()}`,
          title: "Live Jomvera Alerts Active",
          body: "You will now receive instant updates across mobile, iPad, and laptop.",
          url: pathname || "/",
          kind: "activity",
        });
      } else {
        setShowEnablePrompt(false);
        try {
          window.localStorage.setItem(PUSH_DISMISSED_KEY, "1");
        } catch {
          // Ignore storage restrictions
        }
      }
    } finally {
      setEnablingAlerts(false);
    }
  }, [enablingAlerts, pathname, registerWebPushSubscription, triggerLiveAlert]);

  const dismissPrompt = () => {
    setShowEnablePrompt(false);
    try {
      window.localStorage.setItem(PUSH_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  // Register Service Worker, decide prompt visibility, and listen for manual opt-in events
  useEffect(() => {
    if (isAdminRoute || typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          swRegRef.current = reg;
          if ("Notification" in window && Notification.permission === "granted") {
            void registerWebPushSubscription();
          }
        })
        .catch(() => {
          // Ignore SW unsupported contexts
        });
    }

    const onManualRequest = () => {
      void handleEnableAlerts();
    };
    const onTestNotification = () => {
      void (async () => {
        if ("Notification" in window && Notification.permission === "default") {
          try {
            await Notification.requestPermission();
          } catch {
            // Ignore permission dialog cancellation
          }
        }
        try {
          const res = await fetch("/api/notifications", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: "Jomvera Live Alert",
              message: "Real-time notifications are active and connected on your device.",
            }),
          });
          if (res.ok) {
            const json: { notification?: { id?: string; title?: string; message?: string } } =
              await res.json();
            const created = json.notification;
            window.dispatchEvent(new CustomEvent("jomvera:live-notification"));
            triggerLiveAlert({
              id: `notif-${created?.id || Date.now()}`,
              title: created?.title || "Jomvera Live Alert",
              body:
                created?.message ||
                "Real-time notifications are active and connected on your device.",
              url: pathname || "/notifications",
              kind: "activity",
            });
            return;
          }
        } catch {
          // Fall back to local instant alert
        }
        triggerLiveAlert({
          id: `test-${Date.now()}`,
          title: "Jomvera Live Alert",
          body: "Real-time notifications are working on your device.",
          url: pathname || "/notifications",
          kind: "activity",
        });
      })();
    };
    window.addEventListener("jomvera:request-push-permission", onManualRequest);
    window.addEventListener("jomvera:send-test-notification", onTestNotification);

    const promptTimer = window.setTimeout(() => {
      const device = detectDeviceType();
      const isAppleMobile = device === "ios" || device === "ipados";
      let dismissed = false;
      let hasCookieDecision = false;
      try {
        dismissed = window.localStorage.getItem(PUSH_DISMISSED_KEY) === "1";
        hasCookieDecision = Boolean(
          window.localStorage.getItem("jomvera_cookie_consent_v1")
        );
      } catch {
        dismissed = false;
      }
      // On landing page `/`, avoid overlapping the initial CookieConsentBanner until accepted/declined
      if (pathname === "/" && !hasCookieDecision) return;
      if (dismissed) return;

      // On iPhone & iPad Safari, Apple requires Add to Home Screen (PWA) to unlock Web Push
      if (isAppleMobile && !isStandalonePwa()) {
        setShowIosInstallGuide(true);
        return;
      }

      if (!("Notification" in window)) return;
      if (Notification.permission !== "default") return;
      setShowEnablePrompt(true);
    }, 2400);

    return () => {
      window.clearTimeout(promptTimer);
      window.removeEventListener(
        "jomvera:request-push-permission",
        onManualRequest
      );
      window.removeEventListener(
        "jomvera:send-test-notification",
        onTestNotification
      );
    };
  }, [handleEnableAlerts, isAdminRoute, pathname, registerWebPushSubscription, triggerLiveAlert]);

  // Subscribe to Supabase Realtime channels (public + authenticated) with resilient fallback sync
  useEffect(() => {
    if (isAdminRoute) return;
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
        !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    ) {
      return;
    }

    let active = true;
    const supabase = createClient();
    const channels: Array<ReturnType<typeof supabase.channel>> = [];
    let pollTimer: number | null = null;
    let baselineLoaded = false;

    const setupRealtime = async () => {
      let currentUserId: string | null = null;
      let currentHandle = "";

      try {
        // Ensure browser Supabase client syncs session JWT for RLS Realtime subscriptions
        await supabase.auth.getSession();
      } catch {
        // Continue with public channel
      }

      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (meRes.ok) {
          const me: {
            user?: { id?: string };
            profile?: { handle?: string | null };
          } = await meRes.json();
          currentUserId = me.user?.id || null;
          currentHandle = me.profile?.handle?.trim().toLowerCase() || "";
        }
      } catch {
        // Guest visitor: continue with public Realtime channel only
      }

      if (!active) return;

      const activityUrl = currentHandle
        ? `/${encodeURIComponent(currentHandle)}/activity`
        : "/activity";
      const messagesUrl = currentHandle
        ? `/${encodeURIComponent(currentHandle)}/messages`
        : "/messages";
      const oppsUrl = currentHandle
        ? `/${encodeURIComponent(currentHandle)}/opportunities`
        : "/opportunities";
      const discoverEventsUrl = currentHandle
        ? `/${encodeURIComponent(currentHandle)}/discover?view=events`
        : "/discover?view=events";

      // 1. Public Channel (works for logged-out visitors AND signed-in members whenever data is on)
      const publicChannel = supabase
        .channel("jomvera-public-live")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "posts" },
          (payload) => {
            const row = payload.new as {
              id?: string;
              author_id?: string;
              content?: string;
              content_type?: string;
              status?: string;
              deleted_at?: string | null;
            };
            if (!row?.id || row.deleted_at || row.status !== "published") return;
            if (currentUserId && row.author_id === currentUserId) return;

            const snippet =
              typeof row.content === "string" && row.content.trim()
                ? row.content.trim().slice(0, 90)
                : "Tap to view the latest post on Jomvera.";
            triggerLiveAlert({
              id: `post-${row.id}`,
              title:
                row.content_type === "short_video"
                  ? "New Video on Jomvera"
                  : "New Post on Jomvera",
              body: snippet,
              url: `/post/${encodeURIComponent(row.id)}`,
              kind: "feed",
            });
          }
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "opportunities" },
          (payload) => {
            const row = payload.new as { id?: string; title?: string };
            if (!row?.id) return;
            triggerLiveAlert({
              id: `opp-${row.id}`,
              title: "New Opportunity Posted",
              body: row.title || "Tap to view scholarships & internships.",
              url: oppsUrl,
              kind: "feed",
            });
          }
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "campus_events" },
          (payload) => {
            const row = payload.new as { id?: string; title?: string };
            if (!row?.id) return;
            triggerLiveAlert({
              id: `event-${row.id}`,
              title: "New Campus Event",
              body: row.title || "Tap to view upcoming campus events.",
              url: discoverEventsUrl,
              kind: "feed",
            });
          }
        )
        .subscribe();

      channels.push(publicChannel);

      // 2. Authenticated User Channel (live personal notifications & inbox messages)
      if (currentUserId) {
        const userChannel = supabase
          .channel(`jomvera-user-live-${currentUserId}`)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${currentUserId}`,
            },
            (payload) => {
              const row = payload.new as {
                id?: string;
                type?: string;
                title?: string;
                message?: string;
                post_id?: string | null;
              };
              window.dispatchEvent(
                new CustomEvent("jomvera:live-notification", { detail: row })
              );
              const alertUrl = row.post_id
                ? `/post/${encodeURIComponent(row.post_id)}`
                : activityUrl;
              triggerLiveAlert({
                id: `notif-${row.id || Date.now()}`,
                title: row.title || formatActivityTitle(row.type || ""),
                body:
                  row.message || "You have a new activity alert on Jomvera.",
                url: alertUrl,
                kind: "activity",
              });
            }
          )
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "direct_messages",
              filter: `recipient_id=eq.${currentUserId}`,
            },
            (payload) => {
              const row = payload.new as { id?: string; content?: string };
              window.dispatchEvent(
                new CustomEvent("jomvera:live-message", { detail: row })
              );
              triggerLiveAlert({
                id: `dm-${row.id || Date.now()}`,
                title: "New Inbox Message",
                body: "You received a new encrypted message on Jomvera.",
                url: messagesUrl,
                kind: "message",
              });
            }
          )
          .subscribe();

        channels.push(userChannel);

        // 3. Resilient fallback poll so newly arriving notifications still surface if WebSockets pause
        const syncLatestNotifications = async () => {
          if (!active || document.hidden) return;
          try {
            const res = await fetch("/api/notifications", { cache: "no-store" });
            if (!res.ok) return;
            const data: {
              notifications?: Array<{
                id: string;
                type: string;
                message?: string;
                postId?: string;
                isRead: boolean;
              }>;
            } = await res.json();
            const items = Array.isArray(data.notifications)
              ? data.notifications
              : [];

            if (!baselineLoaded) {
              for (const item of items) {
                seenIdsRef.current.add(`notif-${item.id}`);
              }
              baselineLoaded = true;
              return;
            }

            const newestUnread = items.find(
              (item) => !item.isRead && !seenIdsRef.current.has(`notif-${item.id}`)
            );
            if (newestUnread) {
              window.dispatchEvent(new CustomEvent("jomvera:live-notification"));
              triggerLiveAlert({
                id: `notif-${newestUnread.id}`,
                title: formatActivityTitle(newestUnread.type),
                body:
                  newestUnread.message ||
                  "You have a new activity alert on Jomvera.",
                url: newestUnread.postId
                  ? `/post/${encodeURIComponent(newestUnread.postId)}`
                  : activityUrl,
                kind: "activity",
              });
            }
          } catch {
            // Ignore transient polling failures
          }
        };

        void syncLatestNotifications();
        pollTimer = window.setInterval(() => {
          void syncLatestNotifications();
        }, 20000);
      }
    };

    void setupRealtime();

    return () => {
      active = false;
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      for (const ch of channels) {
        void supabase.removeChannel(ch);
      }
    };
  }, [isAdminRoute, triggerLiveAlert]);

  useEffect(() => {
    const unlock = () => unlockJomveraNotificationSound();
    const handleTestSound = () => {
      unlockJomveraNotificationSound();
      triggerLiveAlert({
        id: `test-sound-${Date.now()}`,
        title: "Evening vibes! 🌆",
        body: "Data don on? Oya come dey active on Jomvera — notification sound is working!",
        url: "/home",
        kind: "activity",
      });
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
    window.addEventListener("jomvera:test-notification-sound", handleTestSound);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      window.removeEventListener(
        "jomvera:test-notification-sound",
        handleTestSound
      );
    };
  }, [triggerLiveAlert]);

  if (isAdminRoute) return null;

  return (
    <>
      {/* Live In-App Realtime Notification Toast (Mobile, iPad, Laptop) */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 top-3 z-[95] flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-start gap-2.5 rounded-2xl border border-[#FCBC0C]/60 bg-neutral-950/95 p-3 text-white shadow-[0_20px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:left-auto sm:right-4 sm:top-4 sm:w-96 sm:translate-x-0"
        >
          <button
            type="button"
            onClick={() => {
              const target = liveToast.url;
              setLiveToast(null);
              router.push(target);
            }}
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FCBC0C] text-neutral-950">
              {liveToast.kind === "message" ? (
                <MessageCircle className="h-4 w-4" />
              ) : liveToast.kind === "feed" ? (
                <Sparkles className="h-4 w-4" />
              ) : (
                <BellRing className="h-4 w-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-black text-[#FCBC0C]">
                {liveToast.title}
              </span>
              <span className="mt-0.5 line-clamp-2 block text-[11px] font-medium text-neutral-200">
                {liveToast.body}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label="Dismiss notification"
            className="shrink-0 cursor-pointer rounded-full p-1 text-neutral-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* iPhone & iPad Add-to-Home-Screen Guide to Unlock Apple Web Push */}
      {showIosInstallGuide && !liveToast && (
        <div
          role="dialog"
          aria-label="Enable Jomvera notifications on iPhone or iPad"
          className="fixed bottom-16 left-3 right-3 z-[90] mx-auto flex max-w-md items-start justify-between gap-2.5 rounded-2xl border border-amber-200 bg-white/95 p-3.5 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:bottom-5 sm:left-5 sm:right-auto sm:mx-0 sm:w-96"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#FCBC0C]">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-neutral-950">
                Get Jomvera Alerts on iPhone &amp; iPad
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
                Tap Safari&apos;s <strong>Share</strong> button, then choose{" "}
                <strong>Add to Home Screen</strong> to receive follows, payments,
                trending posts &amp; live alerts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowIosInstallGuide(false);
              dismissPrompt();
            }}
            aria-label="Dismiss iPhone and iPad notification guide"
            className="shrink-0 cursor-pointer rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Responsive All-Device Live Notification Permission Banner (iPhone PWA, iPad PWA, Android & Desktop) */}
      {showEnablePrompt && !liveToast && (
        <div
          role="dialog"
          aria-label="Enable live Jomvera notifications"
          className="fixed bottom-16 left-3 right-3 z-[90] mx-auto flex max-w-md items-center justify-between gap-2.5 rounded-2xl border border-neutral-200 bg-white/95 p-3 shadow-[0_18px_45px_-12px_rgba(0,0,0,0.28)] backdrop-blur-xl sm:bottom-5 sm:left-5 sm:right-auto sm:mx-0 sm:w-96"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#FCBC0C]">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-neutral-950">
                Enable Live Alerts
              </p>
              <p className="truncate text-[11px] text-neutral-500">
                Get instant posts, events &amp; activity alerts on this device.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={enablingAlerts}
              onClick={() => void handleEnableAlerts()}
              className="cursor-pointer rounded-full bg-[#FCBC0C] px-3 py-1.5 text-[11px] font-black text-neutral-950 transition hover:bg-[#E5A00D] disabled:opacity-60"
            >
              {enablingAlerts ? "..." : "Allow"}
            </button>
            <button
              type="button"
              onClick={dismissPrompt}
              aria-label="Dismiss live alerts prompt"
              className="cursor-pointer rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default function LiveRealtimeNotifications() {
  return (
    <Suspense fallback={null}>
      <LiveRealtimeNotificationsInner />
    </Suspense>
  );
}
