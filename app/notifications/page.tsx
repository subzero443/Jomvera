"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import { SocialNotification } from "@/lib/jomvera-social";
import { socialStore } from "@/lib/jomvera-store";
import {
  UserPlus,
  Heart,
  MessageCircle,
  Repeat2,
  AtSign,
  CheckCheck,
  Bell,
  Sliders,
  RefreshCw,
} from "lucide-react";

type ActivityNotificationItem = SocialNotification & {
  message?: string;
};

type ActivityFilter =
  | "all"
  | "unread"
  | "follow"
  | "like"
  | "comment"
  | "repost"
  | "mention";

const TYPE_META: Record<
  SocialNotification["type"],
  { label: string; badge: string; icon: React.ReactNode; color: string }
> = {
  follow: {
    label: "started following you",
    badge: "Follow",
    icon: <UserPlus className="h-4 w-4 text-sky-600" />,
    color: "bg-sky-50",
  },
  like: {
    label: "liked your post",
    badge: "Like",
    icon: <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />,
    color: "bg-rose-50",
  },
  comment: {
    label: "commented on your post",
    badge: "Comment",
    icon: <MessageCircle className="h-4 w-4 text-emerald-600" />,
    color: "bg-emerald-50",
  },
  repost: {
    label: "reposted your post",
    badge: "Repost",
    icon: <Repeat2 className="h-4 w-4 text-violet-600" />,
    color: "bg-violet-50",
  },
  mention: {
    label: "mentioned you",
    badge: "Mention",
    icon: <AtSign className="h-4 w-4 text-[#E5A00D]" />,
    color: "bg-amber-50",
  },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<ActivityNotificationItem[]>(
    []
  );
  const [settings, setSettings] = useState(() => socialStore.getSettings());
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [showPrefs, setShowPrefs] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [alertsGranted, setAlertsGranted] = useState(false);

  const fetchNotifications = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const response = await fetch("/api/notifications", {
        cache: "no-store",
      });
      const result: {
        notifications?: ActivityNotificationItem[];
        unreadCount?: number;
        error?: string;
      } = await response.json();
      if (
        !response.ok ||
        !result.notifications ||
        typeof result.unreadCount !== "number"
      ) {
        throw new Error(result.error || "Unable to load notifications.");
      }
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
      setErrorMessage("");
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const response = await fetch("/api/notifications", {
          cache: "no-store",
        });
        const result: {
          notifications?: ActivityNotificationItem[];
          unreadCount?: number;
          error?: string;
        } = await response.json();
        if (
          !response.ok ||
          !result.notifications ||
          typeof result.unreadCount !== "number"
        ) {
          throw new Error(result.error || "Unable to load notifications.");
        }
        if (active) {
          setNotifications(result.notifications);
          setUnreadCount(result.unreadCount);
          setErrorMessage("");
        }
      } catch (error: unknown) {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Unable to load notifications."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void init();

    const pollQuietly = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/notifications", {
          cache: "no-store",
        });
        if (!response.ok) return;
        const result: {
          notifications?: ActivityNotificationItem[];
          unreadCount?: number;
        } = await response.json();
        if (
          active &&
          Array.isArray(result.notifications) &&
          typeof result.unreadCount === "number"
        ) {
          setNotifications(result.notifications);
          setUnreadCount(result.unreadCount);
        }
      } catch {
        // Keep current list quietly during background poll
      }
    };

    const interval = window.setInterval(() => {
      void pollQuietly();
    }, 10000);

    const handleFocus = () => {
      if (!document.hidden) {
        void pollQuietly();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);

    const handleLiveNotification = () => {
      void pollQuietly();
    };
    window.addEventListener(
      "jomvera:live-notification",
      handleLiveNotification
    );

    const permTimer = window.setTimeout(() => {
      if ("Notification" in window && Notification.permission === "granted") {
        setAlertsGranted(true);
      }
    }, 0);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.clearTimeout(permTimer);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
      window.removeEventListener(
        "jomvera:live-notification",
        handleLiveNotification
      );
    };
  }, []);

  const counts = useMemo(
    () => ({
      all: notifications.length,
      unread: unreadCount,
      follow: notifications.filter((n) => n.type === "follow").length,
      like: notifications.filter((n) => n.type === "like").length,
      comment: notifications.filter((n) => n.type === "comment").length,
      repost: notifications.filter((n) => n.type === "repost").length,
      mention: notifications.filter((n) => n.type === "mention").length,
    }),
    [notifications, unreadCount]
  );

  const visible = useMemo(() => {
    return notifications.filter((n) => {
      if (!settings.notificationPrefs[n.type]) return false;
      if (filter === "unread") return !n.isRead;
      if (filter !== "all") return n.type === filter;
      return true;
    });
  }, [notifications, settings.notificationPrefs, filter]);

  const markAllRead = async () => {
    const previous = notifications;
    const previousUnreadCount = unreadCount;
    const next = notifications.map((n) => ({ ...n, isRead: true }));
    setNotifications(next);
    setUnreadCount(0);
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      const result: { error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to mark notifications as read.");
      }
      setErrorMessage("");
    } catch (error: unknown) {
      setNotifications(previous);
      setUnreadCount(previousUnreadCount);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to mark notifications as read."
      );
    }
  };

  const markOneRead = async (id: string) => {
    const previous = notifications;
    const wasUnread = notifications.some(
      (notification) => notification.id === id && !notification.isRead
    );
    if (!wasUnread) return;
    const next = notifications.map((n) =>
      n.id === id ? { ...n, isRead: true } : n
    );
    setNotifications(next);
    setUnreadCount((previousCount) => Math.max(0, previousCount - 1));
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to update notification.");
      }
      setErrorMessage("");
    } catch (error: unknown) {
      setNotifications(previous);
      setUnreadCount((previousCount) => previousCount + 1);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to update notification."
      );
    }
  };

  const togglePref = (key: keyof typeof settings.notificationPrefs) => {
    const next = {
      ...settings,
      notificationPrefs: {
        ...settings.notificationPrefs,
        [key]: !settings.notificationPrefs[key],
      },
    };
    setSettings(next);
    socialStore.saveSettings(next);
  };

  return (
    <AppShell
      unreadNotifications={unreadCount}
      currentUsername={settings.currentUsername}
    >
      <div className="mx-auto max-w-3xl min-h-screen border-x border-neutral-200/80 bg-white">
        {errorMessage ? (
          <p
            role="alert"
            className="mx-4 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 sm:mx-6"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-neutral-950">
                Notifications
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                Live
              </span>
            </div>
            <p className="text-xs text-neutral-500">
              Follows, likes, comments, reposts, and mentions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!alertsGranted && (
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent("jomvera:request-push-permission")
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-1.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#E5A00D]"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Enable Device Alerts</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!alertsGranted) {
                  window.dispatchEvent(
                    new CustomEvent("jomvera:request-push-permission")
                  );
                }
                window.dispatchEvent(
                  new CustomEvent("jomvera:test-notification-sound")
                );
                void fetchNotifications(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-[#A36D00] transition hover:bg-amber-100"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>Live Alert</span>
            </button>
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void fetchNotifications(true)}
              aria-label="Refresh notifications"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-[#E5A00D]" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPrefs((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              <Sliders className="h-3.5 w-3.5 text-[#FCBC0C]" />
              <span>Preferences</span>
            </button>
          </div>
        </div>

        {/* Activity Type & Unread Filter Strip with Live Counts */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-neutral-200 px-4 py-2.5 sm:px-6">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "unread", label: `Unread (${counts.unread})` },
              { id: "follow", label: `Follows (${counts.follow})` },
              { id: "like", label: `Likes (${counts.like})` },
              { id: "comment", label: `Comments (${counts.comment})` },
              { id: "repost", label: `Reposts (${counts.repost})` },
              { id: "mention", label: `Mentions (${counts.mention})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                filter === tab.id
                  ? "bg-neutral-950 text-[#FCBC0C]"
                  : "border border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-neutral-400"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Basic Notification Preferences Panel */}
        {showPrefs && (
          <div className="border-b border-neutral-200 bg-[#FAFAF8] px-4 py-4 sm:px-6 space-y-3">
            <p className="text-xs font-extrabold text-neutral-950">
              In-App Notification Preferences
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  { key: "follow", label: "New followers" },
                  { key: "like", label: "Post likes" },
                  { key: "comment", label: "Comments" },
                  { key: "repost", label: "Reposts" },
                  { key: "mention", label: "Mentions" },
                ] as const
              ).map((pref) => (
                <label
                  key={pref.key}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-semibold"
                >
                  <span>{pref.label}</span>
                  <input
                    type="checkbox"
                    checked={settings.notificationPrefs[pref.key]}
                    onChange={() => togglePref(pref.key)}
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Notifications Stream (No User Profiles Shown) */}
        {loading ? (
          <div className="space-y-3 p-6">
            <div className="h-14 animate-pulse rounded-xl bg-neutral-100" />
            <div className="h-14 animate-pulse rounded-xl bg-neutral-100" />
          </div>
        ) : visible.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto h-8 w-8 text-neutral-300" />
            <p className="mt-2 text-sm font-bold text-neutral-800">
              You&apos;re all caught up
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              When someone follows you, likes, comments, reposts, or mentions
              you, it will appear right here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-200/80">
            {visible.map((item) => {
              const meta = TYPE_META[item.type];
              const primaryActor = item.actors[0];
              const othersCount = item.actors.length - 1;

              return (
                <div
                  key={item.id}
                  onClick={() => void markOneRead(item.id)}
                  className={`flex cursor-pointer items-start gap-3 px-4 py-4 transition sm:px-6 ${
                    item.isRead ? "bg-white" : "bg-amber-50/45"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.color}`}
                  >
                    {meta.icon}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-neutral-700">
                        {meta.badge}
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        {new Date(item.timestamp).toLocaleString("en-NG", {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <p className="mt-1.5 text-xs leading-relaxed text-neutral-800">
                      <span className="font-extrabold text-neutral-950">
                        {primaryActor.name}
                      </span>{" "}
                      <span className="font-semibold text-neutral-500">
                        (@{primaryActor.username})
                      </span>
                      {othersCount > 0 && (
                        <span>
                          {" "}
                          and{" "}
                          <strong className="font-bold">
                            {othersCount}{" "}
                            {othersCount === 1 ? "other" : "others"}
                          </strong>
                        </span>
                      )}{" "}
                      <span>{item.message || meta.label}</span>
                    </p>

                    {item.postPreview && item.postId && (
                      <Link
                        href={`/post/${encodeURIComponent(item.postId)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 block rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-xs text-neutral-600 transition hover:border-neutral-400"
                      >
                        {item.postPreview}
                      </Link>
                    )}
                  </div>

                  {!item.isRead && (
                    <span
                      aria-label="Unread"
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#FCBC0C]"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
