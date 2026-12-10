"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CircleDollarSign,
  FileText,
  Flag,
  LayoutDashboard,
  Megaphone,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Users,
} from "lucide-react";
import JomveraLogo from "@/components/JomveraLogo";
import SignOutButton from "@/components/jomvera/SignOutButton";

interface AdminUser {
  id: string;
  full_name: string | null;
  handle: string | null;
  email: string | null;
  role: string;
  status: string;
  subscription_tier: string;
  created_at: string;
}

interface AdminReport {
  id: string;
  post_id: string;
  reason: string;
  status: string;
  created_at: string;
  post?: {
    id: string;
    content: string;
    author_id: string;
    deleted_at: string | null;
  } | null;
}

interface AdminLog {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_key: string | null;
  reason: string | null;
  created_at: string;
}

interface AdminPost {
  id: string;
  author_id: string;
  content: string;
  created_at: string;
  deleted_at: string | null;
}

interface AdminComment {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
}

interface Campus {
  id: string;
  name: string;
  country: string;
  status: string;
  created_at: string;
}

interface Business {
  id: string;
  name: string;
  slug: string;
  category: string;
  campus: string;
  is_active: boolean;
  is_verified: boolean;
  is_featured: boolean;
  created_at: string;
}

interface CampusEvent {
  id: string;
  title: string;
  campus: string;
  date_label: string;
  status: string;
  created_at: string;
}

interface Advertisement {
  id: string;
  campaign_id: string;
  headline: string;
  ad_format: string;
  status: string;
  created_at: string;
}

interface ReferralReward {
  id: string;
  referrer_id: string;
  amount: number | string;
  currency: string;
  status: string;
  created_at: string;
}

interface CreatorEarning {
  id: string;
  creator_id: string;
  description: string;
  amount: number | string;
  currency: string;
  status: string;
  earned_at: string;
}

interface Payment {
  id: string;
  user_id: string;
  amount: number | string;
  currency: string;
  status: string;
  purpose: string;
  reference: string;
  created_at: string;
}

interface Subscription {
  id: string;
  user_id: string;
  plan_tier: string;
  amount: number | string;
  currency: string;
  status: string;
  starts_at: string;
  expires_at: string;
}

interface PlatformSetting {
  key: string;
  value: unknown;
  description: string;
  updated_at: string;
}

interface AdminDashboardData {
  stats: {
    totalUsers: number;
    activePosts: number;
    pendingReports: number;
    pendingAdvertisements: number;
  };
  users: AdminUser[];
  reports: AdminReport[];
  logs: AdminLog[];
  posts: AdminPost[];
  comments: AdminComment[];
  campuses: Campus[];
  businesses: Business[];
  events: CampusEvent[];
  advertisements: Advertisement[];
  referralRewards: ReferralReward[];
  creatorEarnings: CreatorEarning[];
  payments: Payment[];
  subscriptions: Subscription[];
  settings: PlatformSetting[];
}

interface AdminActionPayload {
  action: string;
  targetId?: string;
  reportId?: string;
  reason?: string;
  status?: string;
  is_active?: boolean;
  is_verified?: boolean;
  is_featured?: boolean;
  key?: string;
  value?: boolean;
}

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "content", label: "Content", icon: Flag },
  { id: "campuses", label: "Campuses", icon: Building2 },
  { id: "ads", label: "Ads", icon: Megaphone },
  { id: "earnings", label: "Earnings", icon: CircleDollarSign },
  { id: "settings", label: "Settings & audit", icon: Settings2 },
] as const;

const PLATFORM_SETTING_LABELS: Record<string, string> = {
  registration_enabled: "New registrations",
  content_posting_enabled: "User post publishing",
};

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

function formatMoney(value: number | string, currency: string) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(value));
}

function StatusBadge({ value }: { value: string }) {
  const isPositive = ["active", "published", "approved", "paid"].includes(value);
  const isNegative = ["suspended", "inactive", "rejected", "cancelled"].includes(
    value
  );
  const styles = isPositive
    ? "bg-emerald-50 text-emerald-700"
    : isNegative
      ? "bg-rose-50 text-rose-700"
      : "bg-amber-50 text-amber-800";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide ${styles}`}
    >
      {value.replaceAll("_", " ")}
    </span>
  );
}

function EmptyState({ children }: { children: string }) {
  return (
    <p className="px-5 py-8 text-center text-sm text-neutral-500">{children}</p>
  );
}

export default function AdminModerationClient({
  adminEmail,
}: {
  adminEmail: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const currentSection = pathname.split("/")[3];
  const tab =
    TABS.find((item) => item.id === currentSection)?.id || "overview";
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
      const response = await fetch("/api/admin", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load the admin dashboard.");
      }
      return data as AdminDashboardData;
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await fetchDashboard();
        if (active) setDashboard(data);
      } catch (error: unknown) {
        if (active) {
          setFeedback(
            error instanceof Error
              ? error.message
              : "Failed to load admin data."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [fetchDashboard]);

  const refreshDashboard = async () => {
    setFeedback("");
    try {
      setDashboard(await fetchDashboard());
    } catch (error: unknown) {
      setFeedback(
        error instanceof Error ? error.message : "Failed to load admin data."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const performAction = async (
    payload: AdminActionPayload,
    key: string
  ) => {
    setBusyKey(key);
    setFeedback("");
    try {
      const response = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Admin action failed.");
      }
      setDashboard((current) => {
        if (!current) return current;
        const id = payload.targetId;
        let next = current;

        if (payload.action === "suspend_user" || payload.action === "activate_user") {
          const status =
            payload.action === "suspend_user" ? "suspended" : "active";
          next = {
            ...next,
            users: next.users.map((user) =>
              user.id === id ? { ...user, status } : user
            ),
          };
        } else if (payload.action === "dismiss_report") {
          next = {
            ...next,
            reports: next.reports.map((report) =>
              report.id === id ? { ...report, status: "dismissed" } : report
            ),
          };
        } else if (payload.action === "remove_post" && payload.reportId) {
          next = {
            ...next,
            posts: next.posts.map((post) =>
              post.id === id
                ? { ...post, deleted_at: new Date().toISOString() }
                : post
            ),
            reports: next.reports.map((report) =>
              report.id === payload.reportId
                ? { ...report, status: "removed" }
                : report
            ),
          };
        } else if (
          payload.action === "remove_post" ||
          payload.action === "restore_post"
        ) {
          next = {
            ...next,
            posts: next.posts.map((post) =>
              post.id === id
                ? {
                    ...post,
                    deleted_at:
                      payload.action === "remove_post"
                        ? new Date().toISOString()
                        : null,
                  }
                : post
            ),
          };
        } else if (payload.action === "remove_comment") {
          next = {
            ...next,
            comments: next.comments.filter((comment) => comment.id !== id),
          };
        } else if (payload.action === "set_campus_status") {
          next = {
            ...next,
            campuses: next.campuses.map((campus) =>
              campus.id === id && payload.status
                ? { ...campus, status: payload.status }
                : campus
            ),
          };
        } else if (payload.action === "set_business_flags") {
          next = {
            ...next,
            businesses: next.businesses.map((business) =>
              business.id === id
                ? {
                    ...business,
                    ...(payload.is_active !== undefined && {
                      is_active: payload.is_active,
                    }),
                    ...(payload.is_verified !== undefined && {
                      is_verified: payload.is_verified,
                    }),
                    ...(payload.is_featured !== undefined && {
                      is_featured: payload.is_featured,
                    }),
                  }
                : business
            ),
          };
        } else if (payload.action === "set_event_status") {
          next = {
            ...next,
            events: next.events.map((event) =>
              event.id === id && payload.status
                ? { ...event, status: payload.status }
                : event
            ),
          };
        } else if (payload.action === "review_advertisement") {
          next = {
            ...next,
            advertisements: next.advertisements.map((advertisement) =>
              advertisement.id === id && payload.status
                ? { ...advertisement, status: payload.status }
                : advertisement
            ),
          };
        } else if (payload.action === "review_referral_reward") {
          next = {
            ...next,
            referralRewards: next.referralRewards.map((reward) =>
              reward.id === id && payload.status
                ? { ...reward, status: payload.status }
                : reward
            ),
          };
        } else if (payload.action === "review_creator_earning") {
          next = {
            ...next,
            creatorEarnings: next.creatorEarnings.map((earning) =>
              earning.id === id && payload.status
                ? { ...earning, status: payload.status }
                : earning
            ),
          };
        } else if (payload.action === "update_platform_setting") {
          next = {
            ...next,
            settings: next.settings.map((setting) =>
              setting.key === payload.key
                ? { ...setting, value: payload.value }
                : setting
            ),
          };
        }

        return result.log
          ? { ...next, logs: [result.log as AdminLog, ...next.logs] }
          : next;
      });
      setFeedback("Action completed and recorded in the audit history.");
    } catch (error: unknown) {
      setFeedback(
        error instanceof Error ? error.message : "Admin action failed."
      );
    } finally {
      setBusyKey(null);
    }
  };

  const refresh = () => {
    setRefreshing(true);
    void refreshDashboard();
  };

  const signOut = async () => {
    setSigningOut(true);
    setFeedback("");
    try {
      const response = await fetch("/api/auth/admin-logout", {
        method: "POST",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to sign out of admin.");
      }
      router.replace("/auth/admin-room");
      router.refresh();
    } catch (error: unknown) {
      setFeedback(
        error instanceof Error ? error.message : "Unable to sign out of admin."
      );
    } finally {
      setSigningOut(false);
    }
  };

  const actionButton = (
    label: string,
    payload: AdminActionPayload,
    key: string,
    variant: "primary" | "danger" | "neutral" = "neutral"
  ) => {
    const variantStyles =
      variant === "primary"
        ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
        : variant === "danger"
          ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
          : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50";

    return (
      <button
        key={key}
        type="button"
        disabled={busyKey === key}
        onClick={() => void performAction(payload, key)}
        className={`rounded-full px-3 py-2 text-[11px] font-bold transition disabled:cursor-wait disabled:opacity-50 ${variantStyles}`}
      >
        {busyKey === key ? "Saving..." : label}
      </button>
    );
  };

  const statCards = dashboard
    ? [
        { label: "Total users", value: dashboard.stats.totalUsers, icon: Users },
        { label: "Active posts", value: dashboard.stats.activePosts, icon: FileText },
        { label: "Pending reports", value: dashboard.stats.pendingReports, icon: Flag },
        {
          label: "Ads awaiting review",
          value: dashboard.stats.pendingAdvertisements,
          icon: Megaphone,
        },
      ]
    : [];

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <JomveraLogo size="sm" whiteBg={false} href="/home" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]">
              <ShieldAlert className="h-3.5 w-3.5" />
              Superadmin
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500 sm:gap-3">
            <span className="hidden sm:inline">{adminEmail}</span>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing || loading}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
              aria-label="Refresh dashboard data"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
            <Link
              href="/home"
              className="rounded-full border border-neutral-200 px-3.5 py-2 text-neutral-800 hover:bg-neutral-50"
            >
              Back to site
            </Link>
            <SignOutButton
              variant="pill"
              label="Admin sign out"
              onClick={() => void signOut()}
              loading={signingOut}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 sm:py-9">
        <section className="rounded-[2rem] bg-neutral-950 px-6 py-7 text-white sm:px-9 sm:py-9">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FCBC0C]">
                <Activity className="h-3.5 w-3.5" />
                Platform operations
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                Superadmin control center
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-300">
                Review platform activity, manage campus listings, and control
                site-wide publishing settings.
              </p>
            </div>
            <p className="text-xs font-medium text-neutral-400">
              Restricted to active superadmin accounts
            </p>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
          >
            {feedback}
          </div>
        )}

        {loading ? (
          <div className="rounded-3xl border border-neutral-200 bg-white p-12 text-center text-sm font-semibold text-neutral-500">
            Loading secure platform data…
          </div>
        ) : !dashboard ? (
          <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center">
            <p className="font-bold text-rose-700">
              The dashboard data could not be loaded.
            </p>
            <button
              type="button"
              onClick={refresh}
              className="mt-4 rounded-full bg-neutral-950 px-4 py-2 text-xs font-bold text-white"
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {statCards.map((card) => {
                const Icon = card.icon;
                return (
                  <article
                    key={card.label}
                    className="rounded-3xl border border-neutral-200 bg-white p-5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-neutral-500">
                        {card.label}
                      </p>
                      <Icon className="h-4 w-4 text-amber-600" />
                    </div>
                    <p className="mt-2 text-3xl font-extrabold">{card.value}</p>
                  </article>
                );
              })}
            </section>

            <nav
              aria-label="Superadmin sections"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              {TABS.map((item) => {
                const Icon = item.icon;
                const selected = tab === item.id;
                return (
                  <Link
                    key={item.id}
                    href={
                      item.id === "overview"
                        ? "/auth/admin-room"
                        : `/auth/admin-room/${item.id}`
                    }
                    aria-current={selected ? "page" : undefined}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold transition ${
                      selected
                        ? "bg-neutral-950 text-white"
                        : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {tab === "overview" && (
              <section className="grid gap-4 lg:grid-cols-2">
                <article className="rounded-3xl border border-neutral-200 bg-white p-6">
                  <h2 className="text-base font-extrabold">Needs attention</h2>
                  <div className="mt-4 space-y-3 text-sm text-neutral-700">
                    <p className="flex items-center justify-between">
                      <span>Pending content reports</span>
                      <strong>{dashboard.stats.pendingReports}</strong>
                    </p>
                    <p className="flex items-center justify-between">
                      <span>Advertisements awaiting review</span>
                      <strong>{dashboard.stats.pendingAdvertisements}</strong>
                    </p>
                    <p className="flex items-center justify-between">
                      <span>Referral rewards awaiting review</span>
                      <strong>
                        {
                          dashboard.referralRewards.filter(
                            (reward) => reward.status === "pending_review"
                          ).length
                        }
                      </strong>
                    </p>
                    <p className="flex items-center justify-between">
                      <span>Creator earnings awaiting review</span>
                      <strong>
                        {
                          dashboard.creatorEarnings.filter(
                            (earning) => earning.status === "pending"
                          ).length
                        }
                      </strong>
                    </p>
                  </div>
                </article>
                <article className="rounded-3xl border border-neutral-200 bg-white p-6">
                  <h2 className="text-base font-extrabold">Recent admin actions</h2>
                  <div className="mt-4 space-y-3">
                    {dashboard.logs.slice(0, 5).map((log) => (
                      <div key={log.id} className="flex justify-between gap-3 text-xs">
                        <span className="font-bold">
                          {log.action.replaceAll("_", " ")}
                          <span className="ml-1 font-normal text-neutral-500">
                            ({log.target_key || log.target_type})
                          </span>
                        </span>
                        <time className="shrink-0 text-neutral-400">
                          {new Date(log.created_at).toLocaleDateString()}
                        </time>
                      </div>
                    ))}
                    {dashboard.logs.length === 0 && (
                      <p className="text-sm text-neutral-500">
                        No actions have been recorded.
                      </p>
                    )}
                  </div>
                </article>
              </section>
            )}

            {tab === "users" && (
              <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                <div className="border-b border-neutral-100 px-5 py-4">
                  <h2 className="font-extrabold">User accounts</h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Suspend or restore accounts. Superadmin accounts are protected.
                  </p>
                </div>
                {dashboard.users.length === 0 ? (
                  <EmptyState>No user accounts found.</EmptyState>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {dashboard.users.map((user) => (
                      <div
                        key={user.id}
                        className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold">
                            {user.full_name || "Unnamed user"}{" "}
                            <span className="font-medium text-neutral-400">
                              @{user.handle || "member"}
                            </span>
                          </p>
                          <p className="mt-1 truncate text-xs text-neutral-500">
                            {user.email} · {user.role} · {user.subscription_tier}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge value={user.status} />
                          {user.role !== "super_admin" &&
                            actionButton(
                              user.status === "suspended" ? "Restore" : "Suspend",
                              {
                                action:
                                  user.status === "suspended"
                                    ? "activate_user"
                                    : "suspend_user",
                                targetId: user.id,
                              },
                              user.id,
                              user.status === "suspended" ? "primary" : "danger"
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {tab === "content" && (
              <div className="space-y-5">
                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
                    <div>
                      <h2 className="font-extrabold">Reported posts</h2>
                      <p className="mt-1 text-xs text-neutral-500">
                        Review reports and remove content that violates the rules.
                      </p>
                    </div>
                    <Flag className="h-4 w-4 text-rose-600" />
                  </div>
                  {dashboard.reports.length === 0 ? (
                    <EmptyState>No content reports in the queue.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.reports.map((report) => (
                        <div
                          key={report.id}
                          className="flex flex-col justify-between gap-4 px-5 py-4 lg:flex-row lg:items-center"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge value={report.status} />
                              <span className="text-xs font-bold text-rose-700">
                                {report.reason}
                              </span>
                            </div>
                            <p className="mt-2 line-clamp-2 text-sm text-neutral-700">
                              {report.post?.content || "Post content unavailable"}
                            </p>
                            <p className="mt-1 text-[10px] text-neutral-400">
                              {formatDate(report.created_at)}
                            </p>
                          </div>
                          {report.status === "pending" && (
                            <div className="flex shrink-0 gap-2">
                              {actionButton(
                                "Remove post",
                                {
                                  action: "remove_post",
                                  targetId: report.post_id,
                                  reportId: report.id,
                                  reason: report.reason,
                                },
                                report.post_id,
                                "danger"
                              )}
                              {actionButton(
                                "Dismiss report",
                                {
                                  action: "dismiss_report",
                                  targetId: report.id,
                                },
                                `report-${report.id}`
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Recent posts</h2>
                  </div>
                  {dashboard.posts.length === 0 ? (
                    <EmptyState>No posts are available.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.posts.map((post) => (
                        <div
                          key={post.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-sm text-neutral-700">
                              {post.content || "Media post"}
                            </p>
                            <p className="mt-1 text-[10px] text-neutral-400">
                              {post.author_id.slice(0, 8)} · {formatDate(post.created_at)}
                            </p>
                          </div>
                          {post.deleted_at ? (
                            <div className="flex items-center gap-2">
                              <StatusBadge value="removed" />
                              {actionButton(
                                "Restore post",
                                { action: "restore_post", targetId: post.id },
                                `restore-${post.id}`,
                                "primary"
                              )}
                            </div>
                          ) : (
                            actionButton(
                              "Remove post",
                              { action: "remove_post", targetId: post.id },
                              `remove-${post.id}`,
                              "danger"
                            )
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Recent comments</h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      Removing a comment permanently deletes that comment.
                    </p>
                  </div>
                  {dashboard.comments.length === 0 ? (
                    <EmptyState>No comments are available.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.comments.map((comment) => (
                        <div
                          key={comment.id}
                          className="flex items-center justify-between gap-4 px-5 py-4"
                        >
                          <div className="min-w-0">
                            <p className="line-clamp-2 text-sm text-neutral-700">
                              {comment.content}
                            </p>
                            <p className="mt-1 text-[10px] text-neutral-400">
                              {comment.author_id.slice(0, 8)} · {formatDate(comment.created_at)}
                            </p>
                          </div>
                          {actionButton(
                            "Delete",
                            { action: "remove_comment", targetId: comment.id },
                            `comment-${comment.id}`,
                            "danger"
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === "campuses" && (
              <div className="space-y-5">
                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Campus directory</h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      Inactive campuses are hidden from public campus selection.
                    </p>
                  </div>
                  {dashboard.campuses.length === 0 ? (
                    <EmptyState>No campuses have been registered.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.campuses.map((campus) => {
                        const nextStatus =
                          campus.status === "active" ? "inactive" : "active";
                        return (
                          <div
                            key={campus.id}
                            className="flex items-center justify-between gap-3 px-5 py-4"
                          >
                            <div>
                              <p className="text-sm font-bold">{campus.name}</p>
                              <p className="text-xs text-neutral-500">
                                {campus.country}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge value={campus.status} />
                              {actionButton(
                                nextStatus === "active" ? "Activate" : "Deactivate",
                                {
                                  action: "set_campus_status",
                                  targetId: campus.id,
                                  status: nextStatus,
                                },
                                `campus-${campus.id}`,
                                nextStatus === "active" ? "primary" : "danger"
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Campus businesses</h2>
                  </div>
                  {dashboard.businesses.length === 0 ? (
                    <EmptyState>No business listings are available.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.businesses.map((business) => (
                        <div
                          key={business.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 lg:flex-row lg:items-center"
                        >
                          <div>
                            <p className="text-sm font-bold">{business.name}</p>
                            <p className="mt-1 text-xs text-neutral-500">
                              {business.category} · {business.campus}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge
                              value={
                                business.is_active ? "active" : "inactive"
                              }
                            />
                            {actionButton(
                              business.is_verified ? "Unverify" : "Verify",
                              {
                                action: "set_business_flags",
                                targetId: business.id,
                                is_verified: !business.is_verified,
                              },
                              `verify-${business.id}`,
                              business.is_verified ? "neutral" : "primary"
                            )}
                            {actionButton(
                              business.is_featured ? "Unfeature" : "Feature",
                              {
                                action: "set_business_flags",
                                targetId: business.id,
                                is_featured: !business.is_featured,
                              },
                              `feature-${business.id}`
                            )}
                            {actionButton(
                              business.is_active ? "Disable" : "Enable",
                              {
                                action: "set_business_flags",
                                targetId: business.id,
                                is_active: !business.is_active,
                              },
                              `visibility-${business.id}`,
                              business.is_active ? "danger" : "primary"
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Campus events</h2>
                  </div>
                  {dashboard.events.length === 0 ? (
                    <EmptyState>No campus events are available.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.events.map((event) => {
                        const nextStatus =
                          event.status === "published" ? "cancelled" : "published";
                        return (
                          <div
                            key={event.id}
                            className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                          >
                            <div>
                              <p className="text-sm font-bold">{event.title}</p>
                              <p className="mt-1 text-xs text-neutral-500">
                                {event.campus} · {event.date_label}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <StatusBadge value={event.status} />
                              {actionButton(
                                nextStatus === "published" ? "Publish" : "Cancel event",
                                {
                                  action: "set_event_status",
                                  targetId: event.id,
                                  status: nextStatus,
                                },
                                `event-${event.id}`,
                                nextStatus === "published" ? "primary" : "danger"
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === "ads" && (
              <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                <div className="border-b border-neutral-100 px-5 py-4">
                  <h2 className="font-extrabold">Advertisement review</h2>
                  <p className="mt-1 text-xs text-neutral-500">
                    Only superadmins can approve or reject advertiser content.
                  </p>
                </div>
                {dashboard.advertisements.length === 0 ? (
                  <EmptyState>No advertisements have been submitted.</EmptyState>
                ) : (
                  <div className="divide-y divide-neutral-100">
                    {dashboard.advertisements.map((advertisement) => (
                      <div
                        key={advertisement.id}
                        className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="text-sm font-bold">
                            {advertisement.headline}
                          </p>
                          <p className="mt-1 text-xs text-neutral-500">
                            {advertisement.ad_format.replaceAll("_", " ")} ·{" "}
                            {formatDate(advertisement.created_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge value={advertisement.status} />
                          {advertisement.status === "pending_review" && (
                            <>
                              {actionButton(
                                "Approve",
                                {
                                  action: "review_advertisement",
                                  targetId: advertisement.id,
                                  status: "approved",
                                },
                                `approve-ad-${advertisement.id}`,
                                "primary"
                              )}
                              {actionButton(
                                "Reject",
                                {
                                  action: "review_advertisement",
                                  targetId: advertisement.id,
                                  status: "rejected",
                                },
                                `reject-ad-${advertisement.id}`,
                                "danger"
                              )}
                            </>
                          )}
                          {advertisement.status === "approved" &&
                            actionButton(
                              "Pause",
                              {
                                action: "review_advertisement",
                                targetId: advertisement.id,
                                status: "paused",
                              },
                              `pause-ad-${advertisement.id}`
                            )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {tab === "earnings" && (
              <div className="space-y-5">
                <section className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
                  Referral rewards and creator earnings can be approved or
                  rejected here. Payment records are read-only; completing a
                  payout must happen through the payment provider.
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Referral rewards</h2>
                  </div>
                  {dashboard.referralRewards.length === 0 ? (
                    <EmptyState>No referral reward claims.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.referralRewards.map((reward) => (
                        <div
                          key={reward.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-bold">
                              {formatMoney(reward.amount, reward.currency)}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">
                              Referrer {reward.referrer_id.slice(0, 8)} ·{" "}
                              {formatDate(reward.created_at)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge value={reward.status} />
                            {reward.status === "pending_review" && (
                              <>
                                {actionButton(
                                  "Approve",
                                  {
                                    action: "review_referral_reward",
                                    targetId: reward.id,
                                    status: "approved",
                                  },
                                  `approve-reward-${reward.id}`,
                                  "primary"
                                )}
                                {actionButton(
                                  "Reject",
                                  {
                                    action: "review_referral_reward",
                                    targetId: reward.id,
                                    status: "rejected",
                                  },
                                  `reject-reward-${reward.id}`,
                                  "danger"
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Creator earnings</h2>
                  </div>
                  {dashboard.creatorEarnings.length === 0 ? (
                    <EmptyState>No creator earnings have been recorded.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.creatorEarnings.map((earning) => (
                        <div
                          key={earning.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-bold">
                              {formatMoney(earning.amount, earning.currency)} ·{" "}
                              {earning.description}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">
                              Creator {earning.creator_id.slice(0, 8)} ·{" "}
                              {formatDate(earning.earned_at)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusBadge value={earning.status} />
                            {earning.status === "pending" && (
                              <>
                                {actionButton(
                                  "Approve",
                                  {
                                    action: "review_creator_earning",
                                    targetId: earning.id,
                                    status: "approved",
                                  },
                                  `approve-earning-${earning.id}`,
                                  "primary"
                                )}
                                {actionButton(
                                  "Reject",
                                  {
                                    action: "review_creator_earning",
                                    targetId: earning.id,
                                    status: "rejected",
                                  },
                                  `reject-earning-${earning.id}`,
                                  "danger"
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="grid gap-5 lg:grid-cols-2">
                  <article className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                    <div className="border-b border-neutral-100 px-5 py-4">
                      <h2 className="font-extrabold">Payment records</h2>
                    </div>
                    {dashboard.payments.length === 0 ? (
                      <EmptyState>No payments have been recorded.</EmptyState>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {dashboard.payments.slice(0, 20).map((payment) => (
                          <div
                            key={payment.id}
                            className="flex items-center justify-between gap-3 px-5 py-3"
                          >
                            <div>
                              <p className="text-sm font-bold">
                                {formatMoney(payment.amount, payment.currency)}
                              </p>
                              <p className="text-[10px] text-neutral-500">
                                {payment.purpose.replaceAll("_", " ")} ·{" "}
                                {payment.user_id.slice(0, 8)}
                              </p>
                            </div>
                            <StatusBadge value={payment.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                  <article className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                    <div className="border-b border-neutral-100 px-5 py-4">
                      <h2 className="font-extrabold">Subscriptions</h2>
                    </div>
                    {dashboard.subscriptions.length === 0 ? (
                      <EmptyState>No subscriptions have been recorded.</EmptyState>
                    ) : (
                      <div className="divide-y divide-neutral-100">
                        {dashboard.subscriptions.slice(0, 20).map((subscription) => (
                          <div
                            key={subscription.id}
                            className="flex items-center justify-between gap-3 px-5 py-3"
                          >
                            <div>
                              <p className="text-sm font-bold">
                                {subscription.plan_tier}
                              </p>
                              <p className="text-[10px] text-neutral-500">
                                {formatMoney(
                                  subscription.amount,
                                  subscription.currency
                                )}{" "}
                                · {subscription.user_id.slice(0, 8)}
                              </p>
                            </div>
                            <StatusBadge value={subscription.status} />
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                </section>
              </div>
            )}

            {tab === "settings" && (
              <div className="space-y-5">
                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Platform controls</h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      These switches are enforced by the registration and post APIs.
                    </p>
                  </div>
                  <div className="divide-y divide-neutral-100">
                    {dashboard.settings.map((setting) => {
                      const enabled = setting.value === true;
                      return (
                        <div
                          key={setting.key}
                          className="flex items-center justify-between gap-4 px-5 py-4"
                        >
                          <div>
                            <p className="text-sm font-bold">
                              {PLATFORM_SETTING_LABELS[setting.key] || setting.key}
                            </p>
                            <p className="mt-1 text-xs text-neutral-500">
                              {setting.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-pressed={enabled}
                            disabled={busyKey === setting.key}
                            onClick={() =>
                              void performAction(
                                {
                                  action: "update_platform_setting",
                                  key: setting.key,
                                  value: !enabled,
                                },
                                setting.key
                              )
                            }
                            className={`rounded-full px-4 py-2 text-xs font-extrabold transition disabled:opacity-50 ${
                              enabled
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-neutral-200 text-neutral-700 hover:bg-neutral-300"
                            }`}
                          >
                            {busyKey === setting.key
                              ? "Saving..."
                              : enabled
                                ? "Enabled"
                                : "Disabled"}
                          </button>
                        </div>
                      );
                    })}
                    {dashboard.settings.length === 0 && (
                      <EmptyState>
                        No platform settings were returned by the database.
                      </EmptyState>
                    )}
                  </div>
                </section>

                <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                  <div className="border-b border-neutral-100 px-5 py-4">
                    <h2 className="font-extrabold">Admin audit history</h2>
                    <p className="mt-1 text-xs text-neutral-500">
                      The latest 100 administrative actions.
                    </p>
                  </div>
                  {dashboard.logs.length === 0 ? (
                    <EmptyState>No admin actions have been recorded.</EmptyState>
                  ) : (
                    <div className="divide-y divide-neutral-100">
                      {dashboard.logs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-center gap-3 px-5 py-3"
                        >
                          <FileText className="h-4 w-4 shrink-0 text-neutral-400" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold">
                              {log.action.replaceAll("_", " ")}
                            </p>
                            <p className="truncate text-[10px] text-neutral-500">
                              {log.target_key || `${log.target_type} · ${log.target_id || "platform"}`}
                              {log.reason ? ` · ${log.reason}` : ""}
                            </p>
                          </div>
                          <time className="shrink-0 text-[10px] text-neutral-400">
                            {formatDate(log.created_at)}
                          </time>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
