"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import UserAvatar from "@/components/jomvera/UserAvatar";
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
} from "lucide-react";

const TYPE_META: Record<
  SocialNotification["type"],
  { label: string; icon: React.ReactNode; color: string }
> = {
  follow: {
    label: "started following you",
    icon: <UserPlus className="h-4 w-4 text-sky-600" />,
    color: "bg-sky-50",
  },
  like: {
    label: "liked your post",
    icon: <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />,
    color: "bg-rose-50",
  },
  comment: {
    label: "commented on your post",
    icon: <MessageCircle className="h-4 w-4 text-emerald-600" />,
    color: "bg-emerald-50",
  },
  repost: {
    label: "reposted your post",
    icon: <Repeat2 className="h-4 w-4 text-violet-600" />,
    color: "bg-violet-50",
  },
  mention: {
    label: "mentioned you",
    icon: <AtSign className="h-4 w-4 text-[#E5A00D]" />,
    color: "bg-amber-50",
  },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<SocialNotification[]>([]);
  const [settings, setSettings] = useState(() => socialStore.getSettings());
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [showPrefs, setShowPrefs] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);

  React.useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      try {
        const response = await fetch("/api/notifications", {
          cache: "no-store",
        });
        const result: {
          notifications?: SocialNotification[];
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

    void loadNotifications();
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    return notifications.filter((n) => {
      if (!settings.notificationPrefs[n.type]) return false;
      if (filter === "unread") return !n.isRead;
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
    const next = notifications.map((n) =>
      n.id === id ? { ...n, isRead: true } : n
    );
    setNotifications(next);
    if (wasUnread) {
      setUnreadCount((previousCount) => Math.max(0, previousCount - 1));
    }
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
      if (wasUnread) setUnreadCount((previousCount) => previousCount + 1);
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
            <h1 className="text-xl font-extrabold text-neutral-950">
              Notifications
            </h1>
            <p className="text-xs text-neutral-500">
              Follows, likes, comments, reposts, and mentions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-bold text-neutral-700 hover:bg-neutral-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPrefs((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-bold text-white"
            >
              <Sliders className="h-3.5 w-3.5 text-[#FCBC0C]" />
              <span>Preferences</span>
            </button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="grid grid-cols-2 border-b border-neutral-200 text-center">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`border-b-2 py-3 text-xs font-extrabold ${
              filter === "all"
                ? "border-neutral-950 text-neutral-950"
                : "border-transparent text-neutral-400"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter("unread")}
            className={`border-b-2 py-3 text-xs font-extrabold ${
              filter === "unread"
                ? "border-neutral-950 text-neutral-950"
                : "border-transparent text-neutral-400"
            }`}
          >
            Unread ({unreadCount})
          </button>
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
            <p className="text-[11px] text-neutral-500">
              Native push notifications will be enabled in the mobile app phase.
            </p>
          </div>
        )}

        {/* Grouped Notification List */}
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
          </div>
        ) : (
          <div className="divide-y divide-neutral-200/80">
            {visible.map((item) => {
              const meta = TYPE_META[item.type];
              const primaryActor = item.actors[0];
              const othersCount = item.actors.length - 1;
              const targetHref = item.postId
                ? `/home?post=${item.postId}`
                : `/${encodeURIComponent(primaryActor.username)}/profile`;

              return (
                <div
                  key={item.id}
                  onClick={() => markOneRead(item.id)}
                  className={`flex items-start gap-3 px-4 py-4 transition sm:px-6 ${
                    item.isRead ? "bg-white" : "bg-amber-50/45"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${meta.color}`}
                  >
                    {meta.icon}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {item.actors.slice(0, 3).map((actor) => (
                        <Link
                          key={actor.username}
                          href={`/${encodeURIComponent(actor.username)}/profile`}
                        >
                          <UserAvatar
                            src={actor.avatar}
                            name={actor.name}
                            handle={actor.username}
                            className="h-7 w-7 ring-2 ring-white"
                            textClassName="text-[10px]"
                          />
                        </Link>
                      ))}
                      <span className="ml-auto text-[11px] text-neutral-400">
                        {new Date(item.timestamp).toLocaleString()}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-neutral-800">
                      <Link
                        href={`/${encodeURIComponent(primaryActor.username)}/profile`}
                        className="font-extrabold text-neutral-950 hover:underline"
                      >
                        {primaryActor.name}
                      </Link>
                      {othersCount > 0 && (
                        <span>
                          {" "}
                          and{" "}
                          <strong className="font-bold">
                            {othersCount} {othersCount === 1 ? "other" : "others"}
                          </strong>
                        </span>
                      )}{" "}
                      <span>{meta.label}</span>
                    </p>

                    {item.postPreview && (
                      <Link
                        href={targetHref}
                        className="mt-1.5 block rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-xs text-neutral-600 hover:border-neutral-400"
                      >
                        {item.postPreview}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
