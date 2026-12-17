"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import {
  LayoutDashboard,
  Users,
  FileText,
  Film,
  MessageSquare,
  Store,
  Megaphone,
  Flag,
  CreditCard,
  Settings,
  Search,
  RefreshCw,
  LogOut,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Trash2,
  RotateCcw,
  Eye,
  X,
  Menu,
  ExternalLink,
  Heart,
  MessageCircle,
  Repeat2,
  Clock,
  Lock,
  Globe,
  Phone,
  Mail,
  MapPin,
  BadgeCheck,
  Loader2,
  PauseCircle,
  PlayCircle,
  Ban,
} from "lucide-react";

type ControlSection =
  | "overview"
  | "users"
  | "posts"
  | "videos"
  | "messages"
  | "businesses"
  | "ads"
  | "reports"
  | "revenue"
  | "settings";

interface AdminUserRow {
  id: string;
  full_name: string | null;
  handle: string | null;
  email: string | null;
  phone: string | null;
  campus: string | null;
  bio: string | null;
  website_url: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  role: string;
  account_roles?: string[] | null;
  status: string;
  is_verified: boolean;
  is_private: boolean;
  subscription_tier: string;
  business_category: string | null;
  followers_count: number;
  following_count: number;
  deleted_at: string | null;
  created_at: string;
  updated_at?: string | null;
}

interface AdminPostMediaItem {
  url?: string;
  type?: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
}

interface AdminPostRow {
  id: string;
  author_id: string;
  pillar: string | null;
  content_type: string;
  content: string;
  media_items: AdminPostMediaItem[] | null;
  media_url: string | null;
  storage_provider: string | null;
  storage_path: string | null;
  expires_at: string | null;
  expired_at: string | null;
  deletion_status: string | null;
  deleted_media_at?: string | null;
  likes_count: number;
  comments_count: number;
  reposts_count: number;
  shares_count: number;
  is_sponsored: boolean;
  status: string;
  created_at: string;
  deleted_at: string | null;
  author: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
    avatar_url: string | null;
    campus: string | null;
    is_verified: boolean;
  } | null;
}

interface AdminCommentRow {
  id: string;
  post_id: string;
  author_id: string;
  content: string;
  created_at: string;
  author: {
    id: string;
    full_name: string | null;
    handle: string | null;
    avatar_url: string | null;
  } | null;
}

interface AdminDirectMessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
  sender: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
    avatar_url: string | null;
    campus: string | null;
  } | null;
  recipient: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
    avatar_url: string | null;
    campus: string | null;
  } | null;
}

interface AdminBusinessRow {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  category: string;
  campus: string;
  location: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  logo_url: string | null;
  cover_url: string | null;
  is_active: boolean;
  is_verified: boolean;
  is_featured: boolean;
  subscription_status: string | null;
  subscription_expires_at: string | null;
  followers_count: number;
  gallery_media: unknown;
  created_at: string;
}

interface AdminSponsoredCampaignRow {
  id: string;
  advertiser_id: string;
  business_name: string;
  title: string;
  caption: string;
  media_type: string;
  media_url: string | null;
  target_campus: string;
  duration_days: number;
  amount: number;
  currency: string;
  status: string;
  impressions_count: number;
  clicks_count: number;
  engagements_count: number;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  advertiser: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
  } | null;
}

interface AdminReportRow {
  id: string;
  post_id: string;
  reporter_id: string;
  reason: string;
  details?: string | null;
  status: string;
  moderation_note?: string | null;
  created_at: string;
  post: {
    id: string;
    content: string;
    content_type?: string;
    author_id: string;
    deleted_at: string | null;
  } | null;
}

interface AdminPaymentRow {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  status: string;
  purpose: string;
  reference: string;
  channel: string | null;
  paid_at: string | null;
  created_at: string;
  user: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
  } | null;
}

interface AdminSubscriptionRow {
  id: string;
  user_id: string;
  plan_tier: string;
  billing_cycle: string | null;
  amount: number;
  currency: string;
  status: string;
  starts_at: string;
  expires_at: string;
  user: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
  } | null;
}

interface AdminSettingRow {
  key: string;
  value: boolean;
  description: string | null;
  updated_at: string;
}

interface AdminLogRow {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  target_key: string | null;
  reason: string | null;
  created_at: string;
}

interface AdminDashboardPayload {
  stats: {
    totalUsers: number;
    verifiedUsers: number;
    suspendedUsers: number;
    activePosts: number;
    activeVideos: number;
    totalDirectMessages: number;
    totalBusinesses: number;
    activeSponsoredAds: number;
    totalRevenueNgn: number;
    pendingReports: number;
    pendingAdvertisements: number;
  };
  users: AdminUserRow[];
  reports: AdminReportRow[];
  logs: AdminLogRow[];
  posts: AdminPostRow[];
  comments: AdminCommentRow[];
  directMessages: AdminDirectMessageRow[];
  businesses: AdminBusinessRow[];
  sponsoredCampaigns: AdminSponsoredCampaignRow[];
  payments: AdminPaymentRow[];
  subscriptions: AdminSubscriptionRow[];
  settings: AdminSettingRow[];
}

interface DmConversationThread {
  pairKey: string;
  userA: {
    id: string;
    name: string;
    handle: string;
    avatar: string | null;
    campus: string | null;
  };
  userB: {
    id: string;
    name: string;
    handle: string;
    avatar: string | null;
    campus: string | null;
  };
  messages: AdminDirectMessageRow[];
  latestAt: string;
  latestText: string;
}

function normalizeInitialSection(raw?: string): ControlSection {
  if (!raw) return "overview";
  if (raw === "content") return "posts";
  if (raw === "campuses") return "businesses";
  if (raw === "earnings") return "revenue";
  const valid: ControlSection[] = [
    "overview",
    "users",
    "posts",
    "videos",
    "messages",
    "businesses",
    "ads",
    "reports",
    "revenue",
    "settings",
  ];
  return valid.includes(raw as ControlSection)
    ? (raw as ControlSection)
    : "overview";
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isTimestampPast(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && ms <= Date.now();
}

function formatNaira(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  return `₦${num.toLocaleString("en-NG")}`;
}

function extractPostMedia(post: AdminPostRow): Array<{
  url: string;
  isVideo: boolean;
  thumbnailUrl?: string;
}> {
  const items: Array<{ url: string; isVideo: boolean; thumbnailUrl?: string }> =
    [];
  if (Array.isArray(post.media_items) && post.media_items.length > 0) {
    for (const item of post.media_items) {
      if (item && typeof item.url === "string" && item.url) {
        items.push({
          url: item.url,
          isVideo:
            item.type === "video" ||
            post.content_type === "short_video" ||
            post.content_type === "long_video" ||
            /\.mp4($|\?)/i.test(item.url),
          thumbnailUrl: item.thumbnailUrl,
        });
      }
    }
  } else if (post.media_url) {
    items.push({
      url: post.media_url,
      isVideo:
        post.content_type === "short_video" ||
        post.content_type === "long_video" ||
        /\.mp4($|\?)/i.test(post.media_url),
    });
  }
  return items;
}

export default function AdminModerationClient({
  adminEmail,
  initialSection,
}: {
  adminEmail: string;
  initialSection?: string;
}) {
  const router = useRouter();
  const [section, setSection] = useState<ControlSection>(() =>
    normalizeInitialSection(initialSection)
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [data, setData] = useState<AdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Filters & inspectors
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<
    "all" | "active" | "suspended" | "verified"
  >("all");
  const [inspectedUser, setInspectedUser] = useState<AdminUserRow | null>(null);

  const [postSearch, setPostSearch] = useState("");
  const [postTypeFilter, setPostTypeFilter] = useState<
    "all" | "videos" | "images" | "text" | "removed"
  >(() => (initialSection === "videos" ? "videos" : "all"));

  const [dmSearch, setDmSearch] = useState("");
  const [selectedPairKey, setSelectedPairKey] = useState<string | null>(null);

  const [businessSearch, setBusinessSearch] = useState("");

  const fetchAdminData = useCallback(
    async (silent = true) => {
      if (silent) setRefreshing(true);
      setErrorMsg("");
      try {
        const res = await fetch("/api/admin", { cache: "no-store" });
        if (res.status === 401 || res.status === 403) {
          router.refresh();
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          throw new Error(
            json.error || "Unable to load Admin Control Room data."
          );
        }
        setData(json as AdminDashboardPayload);
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : "Unable to load admin data."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await fetch("/api/admin", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          router.refresh();
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          throw new Error(
            json.error || "Unable to load Admin Control Room data."
          );
        }
        if (active) {
          setData(json as AdminDashboardPayload);
        }
      } catch (err: unknown) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Unable to load admin data."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [router]);

  const runAction = async (
    key: string,
    payload: Record<string, unknown>,
    successLabel: string
  ) => {
    setBusyKey(key);
    setErrorMsg("");
    setToastMsg("");
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Admin action failed.");
      }
      setToastMsg(successLabel);
      window.setTimeout(() => setToastMsg(""), 3500);
      await fetchAdminData(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Admin action failed.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/admin-logout", { method: "POST" }).catch(() => {});
    router.replace("/auth/admin-room");
    router.refresh();
  };

  const handleSwitchSection = (next: ControlSection) => {
    setSection(next);
    setMobileNavOpen(false);
    if (next === "videos") {
      setPostTypeFilter("videos");
    } else if (next === "posts" && postTypeFilter === "videos") {
      setPostTypeFilter("all");
    }
  };

  // Filtered Users
  const filteredUsers = useMemo(() => {
    const users = data?.users || [];
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === "active" && u.status !== "active") return false;
      if (userFilter === "suspended" && u.status !== "suspended") return false;
      if (userFilter === "verified" && !u.is_verified) return false;
      if (!q) return true;
      return (
        (u.full_name || "").toLowerCase().includes(q) ||
        (u.handle || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.phone || "").toLowerCase().includes(q) ||
        (u.campus || "").toLowerCase().includes(q)
      );
    });
  }, [data?.users, userSearch, userFilter]);

  // Filtered Posts & Videos
  const filteredPosts = useMemo(() => {
    const posts = data?.posts || [];
    const effectiveFilter = section === "videos" ? "videos" : postTypeFilter;
    const q = postSearch.trim().toLowerCase();
    return posts.filter((p) => {
      const isVid =
        p.content_type === "short_video" || p.content_type === "long_video";
      const isImg =
        p.content_type === "image" || p.content_type === "carousel";
      if (effectiveFilter === "videos" && !isVid) return false;
      if (effectiveFilter === "images" && !isImg) return false;
      if (effectiveFilter === "text" && p.content_type !== "text") return false;
      if (effectiveFilter === "removed" && !p.deleted_at) return false;
      if (!q) return true;
      return (
        (p.content || "").toLowerCase().includes(q) ||
        (p.author?.full_name || "").toLowerCase().includes(q) ||
        (p.author?.handle || "").toLowerCase().includes(q) ||
        (p.author?.campus || "").toLowerCase().includes(q)
      );
    });
  }, [data?.posts, section, postTypeFilter, postSearch]);

  // Grouped Direct-to-Direct Message Threads
  const dmThreads = useMemo<DmConversationThread[]>(() => {
    const allMessages = data?.directMessages || [];
    const threadMap = new Map<string, DmConversationThread>();

    for (const msg of allMessages) {
      const sortedIds = [msg.sender_id, msg.recipient_id].sort();
      const pairKey = `${sortedIds[0]}__${sortedIds[1]}`;

      const senderInfo = {
        id: msg.sender_id,
        name:
          msg.sender?.full_name ||
          (msg.sender?.handle ? `@${msg.sender.handle}` : "User"),
        handle: msg.sender?.handle || msg.sender_id.slice(0, 8),
        avatar: msg.sender?.avatar_url || null,
        campus: msg.sender?.campus || null,
      };
      const recipientInfo = {
        id: msg.recipient_id,
        name:
          msg.recipient?.full_name ||
          (msg.recipient?.handle ? `@${msg.recipient.handle}` : "User"),
        handle: msg.recipient?.handle || msg.recipient_id.slice(0, 8),
        avatar: msg.recipient?.avatar_url || null,
        campus: msg.recipient?.campus || null,
      };

      const existing = threadMap.get(pairKey);
      if (!existing) {
        threadMap.set(pairKey, {
          pairKey,
          userA: sortedIds[0] === msg.sender_id ? senderInfo : recipientInfo,
          userB: sortedIds[0] === msg.sender_id ? recipientInfo : senderInfo,
          messages: [msg],
          latestAt: msg.created_at,
          latestText: msg.content,
        });
      } else {
        existing.messages.push(msg);
      }
    }

    const list = Array.from(threadMap.values()).map((thread) => ({
      ...thread,
      messages: [...thread.messages].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    }));

    const q = dmSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (t) =>
        t.userA.name.toLowerCase().includes(q) ||
        t.userA.handle.toLowerCase().includes(q) ||
        t.userB.name.toLowerCase().includes(q) ||
        t.userB.handle.toLowerCase().includes(q) ||
        t.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [data?.directMessages, dmSearch]);

  const activeThread = useMemo(() => {
    if (dmThreads.length === 0) return null;
    if (selectedPairKey) {
      const match = dmThreads.find((t) => t.pairKey === selectedPairKey);
      if (match) return match;
    }
    return dmThreads[0];
  }, [dmThreads, selectedPairKey]);

  const filteredBusinesses = useMemo(() => {
    const list = data?.businesses || [];
    const q = businessSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.campus.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [data?.businesses, businessSearch]);

  // Inspected User's related activity
  const inspectedUserActivity = useMemo(() => {
    if (!inspectedUser || !data) return null;
    return {
      posts: data.posts.filter((p) => p.author_id === inspectedUser.id),
      messages: data.directMessages.filter(
        (m) =>
          m.sender_id === inspectedUser.id ||
          m.recipient_id === inspectedUser.id
      ),
      payments: data.payments.filter((p) => p.user_id === inspectedUser.id),
      subscriptions: data.subscriptions.filter(
        (s) => s.user_id === inspectedUser.id
      ),
    };
  }, [inspectedUser, data]);

  const navItems: Array<{
    id: ControlSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "overview", label: "Command Overview", icon: LayoutDashboard },
    {
      id: "users",
      label: "Users & Profiles",
      icon: Users,
      badge: data?.stats.totalUsers,
    },
    {
      id: "posts",
      label: "All Posts",
      icon: FileText,
      badge: data?.stats.activePosts,
    },
    {
      id: "videos",
      label: "All Videos",
      icon: Film,
      badge: data?.stats.activeVideos,
    },
    {
      id: "messages",
      label: "Direct Messages",
      icon: MessageSquare,
      badge: data?.stats.totalDirectMessages,
    },
    {
      id: "businesses",
      label: "Campus Businesses",
      icon: Store,
      badge: data?.stats.totalBusinesses,
    },
    {
      id: "ads",
      label: "Sponsored Ads",
      icon: Megaphone,
      badge: data?.stats.activeSponsoredAds,
    },
    {
      id: "reports",
      label: "Reports Queue",
      icon: Flag,
      badge: data?.stats.pendingReports,
    },
    { id: "revenue", label: "Payments & Subs", icon: CreditCard },
    { id: "settings", label: "Controls & Audit", icon: Settings },
  ];

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#0B0B0D] text-white">
      <div className="border-b border-white/10 px-5 py-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-2xl font-black tracking-tight leading-none">
              <span className="text-[#F5B800]">Jom</span>
              <span className="text-white">vera.</span>
            </div>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#F5B800]/30 bg-[#F5B800]/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-[#FFD23F]">
              <ShieldAlert className="h-3 w-3" />
              Control Room
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 truncate text-[11px] font-medium text-neutral-400">
          {adminEmail}
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSwitchSection(item.id)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition cursor-pointer ${
                active
                  ? "bg-[#FCBC0C] text-neutral-950 shadow-sm"
                  : "text-neutral-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-neutral-950" : "text-[#FCBC0C]"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === "number" && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
                    active
                      ? "bg-neutral-950 text-[#FCBC0C]"
                      : "bg-white/10 text-neutral-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-2">
        <Link
          href="/?public=1"
          target="_blank"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-neutral-200 transition hover:bg-white/10"
        >
          <ExternalLink className="h-3.5 w-3.5 text-[#FCBC0C]" />
          <span>Open Live Site</span>
        </Link>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out Admin</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F4F0] text-neutral-950 lg:flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {SidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-neutral-950/70 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="h-full w-72 max-w-[85vw] shadow-2xl"
          >
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Control Room Surface */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Top Command Header */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white/95 px-4 py-3.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-900 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
                {navItems.find((i) => i.id === section)?.label ||
                  "Command Overview"}
              </h1>
              <p className="text-[11px] font-semibold text-neutral-500">
                Real-time Jomvera Superadmin Oversight
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={() => void fetchAdminData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#C98E00] ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              <span>{refreshing ? "Syncing..." : "Refresh Live Data"}</span>
            </button>
          </div>
        </header>

        {/* Alerts */}
        <div className="px-4 pt-4 sm:px-6">
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800"
            >
              <span>{errorMsg}</span>
              <button type="button" onClick={() => setErrorMsg("")}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {toastMsg && (
            <div className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>{toastMsg}</span>
            </div>
          )}
        </div>

        {/* Main Content Area */}
        <main className="flex-1 px-4 pb-10 sm:px-6">
          {loading || !data ? (
            <div className="flex flex-col items-center justify-center py-24 text-sm font-bold text-neutral-500">
              <Loader2 className="h-7 w-7 animate-spin text-[#E5A00D]" />
              <span className="mt-3">Loading live platform telemetry…</span>
            </div>
          ) : (
            <>
              {/* ===================== 1. COMMAND OVERVIEW ===================== */}
              {section === "overview" && (
                <div className="space-y-6">
                  {/* KPI Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      {
                        label: "Total Users",
                        value: data.stats.totalUsers.toLocaleString(),
                        sub: `${data.stats.verifiedUsers} verified · ${data.stats.suspendedUsers} suspended`,
                        onClick: () => handleSwitchSection("users"),
                      },
                      {
                        label: "Posts & Videos",
                        value: data.stats.activePosts.toLocaleString(),
                        sub: `${data.stats.activeVideos} active videos`,
                        onClick: () => handleSwitchSection("posts"),
                      },
                      {
                        label: "Direct Messages",
                        value: data.stats.totalDirectMessages.toLocaleString(),
                        sub: `${dmThreads.length} user-to-user threads`,
                        onClick: () => handleSwitchSection("messages"),
                      },
                      {
                        label: "Verified Revenue",
                        value: formatNaira(data.stats.totalRevenueNgn),
                        sub: `${data.subscriptions.length} subscriptions`,
                        onClick: () => handleSwitchSection("revenue"),
                      },
                      {
                        label: "Campus Businesses",
                        value: data.stats.totalBusinesses.toLocaleString(),
                        sub: "Discover directory listings",
                        onClick: () => handleSwitchSection("businesses"),
                      },
                      {
                        label: "Active Sponsored Ads",
                        value: data.stats.activeSponsoredAds.toLocaleString(),
                        sub: `${data.sponsoredCampaigns.length} total campaigns`,
                        onClick: () => handleSwitchSection("ads"),
                      },
                      {
                        label: "Pending Reports",
                        value: data.stats.pendingReports.toLocaleString(),
                        sub: "Content moderation queue",
                        onClick: () => handleSwitchSection("reports"),
                      },
                      {
                        label: "Audit Actions",
                        value: data.logs.length.toLocaleString(),
                        sub: "Logged superadmin actions",
                        onClick: () => handleSwitchSection("settings"),
                      },
                    ].map((card) => (
                      <button
                        key={card.label}
                        type="button"
                        onClick={card.onClick}
                        className="rounded-2xl border border-neutral-200 bg-white p-4 text-left shadow-2xs transition hover:border-neutral-950 cursor-pointer"
                      >
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                          {card.label}
                        </p>
                        <p className="mt-2 text-2xl font-black tracking-tight text-neutral-950">
                          {card.value}
                        </p>
                        <p className="mt-1 text-[11px] font-medium text-neutral-500">
                          {card.sub}
                        </p>
                      </button>
                    ))}
                  </div>

                  {/* Quick Snapshots: Latest Users + Latest Direct Messages */}
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {/* Recent Users */}
                    <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-black text-neutral-950">
                          Latest Registered Users
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleSwitchSection("users")}
                          className="text-xs font-extrabold text-[#C68400] hover:underline cursor-pointer"
                        >
                          View all →
                        </button>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        {data.users.slice(0, 6).map((u) => (
                          <div
                            key={u.id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <UserAvatar
                                src={u.avatar_url}
                                name={u.full_name || "User"}
                                handle={u.handle || "user"}
                                className="h-9 w-9 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="flex items-center gap-1 truncate text-xs font-extrabold text-neutral-950">
                                  <span className="truncate">
                                    {u.full_name || "Unnamed"}
                                  </span>
                                  {u.is_verified && (
                                    <VerifiedTick className="h-3.5 w-3.5 shrink-0" />
                                  )}
                                </p>
                                <p className="truncate text-[11px] text-neutral-500">
                                  @{u.handle || "—"} · {u.email || "No email"}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setInspectedUser(u)}
                              className="shrink-0 rounded-full bg-neutral-950 px-3 py-1 text-[10px] font-extrabold text-[#FCBC0C] cursor-pointer"
                            >
                              Inspect
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Recent Direct Messages */}
                    <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-sm font-black text-neutral-950">
                          Recent Direct Messages Between Users
                        </h2>
                        <button
                          type="button"
                          onClick={() => handleSwitchSection("messages")}
                          className="text-xs font-extrabold text-[#C68400] hover:underline cursor-pointer"
                        >
                          Open DM Monitor →
                        </button>
                      </div>
                      <div className="mt-3 space-y-2.5">
                        {dmThreads.length === 0 ? (
                          <p className="py-6 text-center text-xs text-neutral-500">
                            No direct messages between users yet.
                          </p>
                        ) : (
                          dmThreads.slice(0, 5).map((thread) => (
                            <button
                              key={thread.pairKey}
                              type="button"
                              onClick={() => {
                                setSelectedPairKey(thread.pairKey);
                                handleSwitchSection("messages");
                              }}
                              className="w-full rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-3 text-left transition hover:border-neutral-300 cursor-pointer"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="truncate font-extrabold text-neutral-950">
                                  @{thread.userA.handle} ↔ @
                                  {thread.userB.handle}
                                </span>
                                <span className="shrink-0 rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-[#FCBC0C]">
                                  {thread.messages.length} msgs
                                </span>
                              </div>
                              <p className="mt-1 truncate text-[11px] text-neutral-600">
                                {thread.latestText}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </section>
                  </div>
                </div>
              )}

              {/* ===================== 2. USERS & FULL INFO ===================== */}
              {section === "users" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search by name, @handle, email, phone, or campus..."
                        className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2 pl-9 pr-3 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: "all", label: `All (${data.users.length})` },
                          { id: "active", label: "Active" },
                          { id: "verified", label: "Verified" },
                          { id: "suspended", label: "Suspended" },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setUserFilter(tab.id)}
                          className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                            userFilter === tab.id
                              ? "bg-neutral-950 text-[#FCBC0C]"
                              : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {filteredUsers.map((u) => {
                      const isAdminUser = u.role === "super_admin";
                      return (
                        <div
                          key={u.id}
                          className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                src={u.avatar_url}
                                name={u.full_name || "User"}
                                handle={u.handle || "user"}
                                className="h-12 w-12 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-sm font-black text-neutral-950">
                                    {u.full_name || "Unnamed User"}
                                  </p>
                                  {u.is_verified && (
                                    <VerifiedTick className="h-4 w-4 shrink-0" />
                                  )}
                                  {u.is_private && (
                                    <Lock className="h-3.5 w-3.5 text-neutral-400" />
                                  )}
                                </div>
                                <p className="truncate text-xs font-semibold text-neutral-500">
                                  @{u.handle || "no_handle"} ·{" "}
                                  {u.campus || "No campus"}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                                u.status === "suspended"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {u.status}
                            </span>
                          </div>

                          <div className="mt-3 grid grid-cols-1 gap-1.5 rounded-xl bg-[#FAFAF8] p-3 text-[11px] text-neutral-700 sm:grid-cols-2">
                            <p className="flex items-center gap-1.5 truncate">
                              <Mail className="h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
                              <span className="truncate">
                                {u.email || "No email"}
                              </span>
                            </p>
                            <p className="flex items-center gap-1.5 truncate">
                              <Phone className="h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
                              <span className="truncate">
                                {u.phone || "No phone"}
                              </span>
                            </p>
                            <p className="truncate">
                              <strong className="text-neutral-950">
                                Tier:
                              </strong>{" "}
                              {u.subscription_tier} ({u.role})
                            </p>
                            <p className="truncate">
                              <strong className="text-neutral-950">
                                Network:
                              </strong>{" "}
                              {u.followers_count} followers ·{" "}
                              {u.following_count} following
                            </p>
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-neutral-400">
                              Joined {formatDateTime(u.created_at)}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectedUser(u)}
                                className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] hover:bg-neutral-800 cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Full Info</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `verify-${u.id}`}
                                onClick={() =>
                                  void runAction(
                                    `verify-${u.id}`,
                                    {
                                      action: "set_user_verified",
                                      targetId: u.id,
                                      is_verified: !u.is_verified,
                                    },
                                    u.is_verified
                                      ? `Removed verification from @${u.handle}`
                                      : `Verified @${u.handle}`
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-extrabold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                              >
                                <BadgeCheck className="h-3.5 w-3.5 text-[#E5A00D]" />
                                <span>
                                  {u.is_verified ? "Unverify" : "Verify"}
                                </span>
                              </button>
                              {!isAdminUser && (
                                <button
                                  type="button"
                                  disabled={busyKey === `status-${u.id}`}
                                  onClick={() =>
                                    void runAction(
                                      `status-${u.id}`,
                                      {
                                        action:
                                          u.status === "suspended"
                                            ? "activate_user"
                                            : "suspend_user",
                                        targetId: u.id,
                                        reason:
                                          u.status === "suspended"
                                            ? "Reactivated from Admin Control Room"
                                            : "Suspended from Admin Control Room",
                                      },
                                      u.status === "suspended"
                                        ? `Activated @${u.handle}`
                                        : `Suspended @${u.handle}`
                                    )
                                  }
                                  className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold cursor-pointer ${
                                    u.status === "suspended"
                                      ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                      : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                                  }`}
                                >
                                  {u.status === "suspended"
                                    ? "Activate"
                                    : "Suspend"}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ===================== 3. ALL POSTS & VIDEOS ===================== */}
              {(section === "posts" || section === "videos") && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        value={postSearch}
                        onChange={(e) => setPostSearch(e.target.value)}
                        placeholder="Search captions, @handles, or campuses..."
                        className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2 pl-9 pr-3 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {section === "posts" && (
                        <>
                          {(
                            [
                              { id: "all", label: "All Posts" },
                              { id: "videos", label: "Videos Only" },
                              { id: "images", label: "Photos" },
                              { id: "text", label: "Text" },
                              { id: "removed", label: "Removed" },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setPostTypeFilter(tab.id)}
                              className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition cursor-pointer ${
                                postTypeFilter === tab.id
                                  ? "bg-neutral-950 text-[#FCBC0C]"
                                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </>
                      )}
                      <button
                        type="button"
                        disabled={busyKey === "expired-cleanup"}
                        onClick={() =>
                          void runAction(
                            "expired-cleanup",
                            { action: "run_expired_cleanup" },
                            "Expired post cleanup completed."
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <Clock className="h-3.5 w-3.5 text-[#E5A00D]" />
                        <span>
                          {busyKey === "expired-cleanup"
                            ? "Cleaning Expired..."
                            : "Run Expired Cleanup"}
                        </span>
                      </button>
                    </div>
                  </div>

                  {filteredPosts.length === 0 ? (
                    <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-xs font-semibold text-neutral-500">
                      No matching posts or videos found.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {filteredPosts.map((post) => {
                        const mediaList = extractPostMedia(post);
                        const isRemoved = Boolean(post.deleted_at);
                        return (
                          <article
                            key={post.id}
                            className={`flex flex-col justify-between rounded-3xl border bg-white p-4 shadow-2xs ${
                              isRemoved
                                ? "border-rose-200 bg-rose-50/30"
                                : "border-neutral-200"
                            }`}
                          >
                            <div>
                              {/* Author Row */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <UserAvatar
                                    src={post.author?.avatar_url}
                                    name={post.author?.full_name || "User"}
                                    handle={post.author?.handle || "user"}
                                    className="h-10 w-10 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1">
                                      <p className="truncate text-xs font-black text-neutral-950">
                                        {post.author?.full_name || "Unknown"}
                                      </p>
                                      {post.author?.is_verified && (
                                        <VerifiedTick className="h-3.5 w-3.5 shrink-0" />
                                      )}
                                    </div>
                                    <p className="truncate text-[11px] text-neutral-500">
                                      @{post.author?.handle || post.author_id.slice(0, 8)}{" "}
                                      · {formatDateTime(post.created_at)}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-neutral-700">
                                    {post.content_type}
                                  </span>
                                  {isRemoved && (
                                    <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-rose-800">
                                      Removed
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Caption */}
                              {post.content && (
                                <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-neutral-800">
                                  {post.content}
                                </p>
                              )}

                              {/* Media Previews (Images & Playable Videos) */}
                              {mediaList.length > 0 && (
                                <div className="mt-3 grid grid-cols-1 gap-2">
                                  {mediaList.slice(0, 4).map((media, idx) =>
                                    media.isVideo ? (
                                      <div
                                        key={idx}
                                        className="overflow-hidden rounded-2xl border border-neutral-200 bg-black"
                                      >
                                        <video
                                          src={media.url}
                                          poster={media.thumbnailUrl}
                                          controls
                                          playsInline
                                          preload="metadata"
                                          className="max-h-72 w-full object-contain"
                                        />
                                      </div>
                                    ) : (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        key={idx}
                                        src={media.url}
                                        alt="Post attachment"
                                        className="max-h-64 w-full rounded-2xl border border-neutral-200 object-cover"
                                      />
                                    )
                                  )}
                                </div>
                              )}

                              {/* Video Expiry / Auto-Deletion Notice */}
                              {(post.expires_at || post.deletion_status) && (
                                <div className="mt-2.5 space-y-2">
                                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold text-neutral-500">
                                    {post.expires_at && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-900">
                                        <Clock className="h-3 w-3 text-[#E5A00D]" />
                                        Expires {formatDateTime(post.expires_at)}
                                      </span>
                                    )}
                                    {post.deletion_status && (
                                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-neutral-700">
                                        Media: {post.deletion_status}
                                      </span>
                                    )}
                                  </div>

                                  {(post.deletion_status === "deleted" ||
                                    post.deletion_status === "retained_external" ||
                                    Boolean(post.expired_at) ||
                                    isTimestampPast(post.expires_at)) && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-[11px] font-semibold text-rose-900">
                                      <span className="min-w-0 flex-1 leading-snug">
                                        <strong>Auto-Deleted:</strong> Post{" "}
                                        &ldquo;
                                        {(post.content || "Video post")
                                          .trim()
                                          .slice(0, 64)}
                                        &rdquo; by{" "}
                                        {post.author?.full_name || "Unknown"} (@
                                        {post.author?.handle ||
                                          post.author_id.slice(0, 8)}
                                        ) expired and was automatically deleted
                                        on{" "}
                                        {formatDateTime(
                                          post.deleted_media_at ||
                                            post.deleted_at ||
                                            post.expired_at ||
                                            post.expires_at
                                        )}
                                        .
                                      </span>
                                      <button
                                        type="button"
                                        disabled={
                                          busyKey === `perm-post-${post.id}`
                                        }
                                        onClick={() =>
                                          void runAction(
                                            `perm-post-${post.id}`,
                                            {
                                              action: "permanently_delete_post",
                                              targetId: post.id,
                                              reason:
                                                "Deleted auto-expired post notice",
                                            },
                                            "Expired post notice deleted."
                                          )
                                        }
                                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                        <span>Delete Notice</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Stats & Actions Footer */}
                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                              <div className="flex items-center gap-3 text-[11px] font-bold text-neutral-500">
                                <span className="inline-flex items-center gap-1">
                                  <Heart className="h-3.5 w-3.5" />
                                  {post.likes_count || 0}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  {post.comments_count || 0}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Repeat2 className="h-3.5 w-3.5" />
                                  {post.reposts_count || 0}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <Link
                                  href={`/post/${encodeURIComponent(post.id)}`}
                                  target="_blank"
                                  className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-neutral-800 hover:bg-neutral-50"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  <span>Open</span>
                                </Link>
                                {isRemoved ? (
                                  <button
                                    type="button"
                                    disabled={busyKey === `post-${post.id}`}
                                    onClick={() =>
                                      void runAction(
                                        `post-${post.id}`,
                                        {
                                          action: "restore_post",
                                          targetId: post.id,
                                        },
                                        "Post restored."
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Restore</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyKey === `post-${post.id}`}
                                    onClick={() =>
                                      void runAction(
                                        `post-${post.id}`,
                                        {
                                          action: "remove_post",
                                          targetId: post.id,
                                          reason:
                                            "Removed from Admin Control Room",
                                        },
                                        "Post removed from public feeds."
                                      )
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1.5 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                    <span>Remove</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Recent Comments Oversight */}
                  <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                    <h2 className="text-sm font-black text-neutral-950">
                      Recent Comments ({data.comments.length})
                    </h2>
                    <div className="mt-3 space-y-2">
                      {data.comments.slice(0, 20).map((c) => (
                        <div
                          key={c.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-extrabold text-neutral-950">
                              {c.author?.full_name || "User"}{" "}
                              <span className="font-semibold text-neutral-500">
                                @{c.author?.handle || "user"} ·{" "}
                                {formatDateTime(c.created_at)}
                              </span>
                            </p>
                            <p className="mt-1 text-xs text-neutral-700">
                              {c.content}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyKey === `comment-${c.id}`}
                            onClick={() =>
                              void runAction(
                                `comment-${c.id}`,
                                { action: "remove_comment", targetId: c.id },
                                "Comment deleted."
                              )
                            }
                            className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-extrabold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* ===================== 4. DIRECT MESSAGES MONITOR ===================== */}
              {section === "messages" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3.5">
                    <div className="relative min-w-[240px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="text"
                        value={dmSearch}
                        onChange={(e) => setDmSearch(e.target.value)}
                        placeholder="Search conversations by participant @handle, name, or message text..."
                        className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2 pl-9 pr-3 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                      />
                    </div>
                    <span className="rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]">
                      {dmThreads.length} Threads ·{" "}
                      {data.stats.totalDirectMessages} Messages
                    </span>
                  </div>

                  {dmThreads.length === 0 ? (
                    <div className="rounded-3xl border border-neutral-200 bg-white p-12 text-center text-xs font-semibold text-neutral-500">
                      No direct messages between users match your filter.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                      {/* Left: Thread List */}
                      <div className="space-y-2 lg:col-span-4">
                        <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
                          {dmThreads.map((thread) => {
                            const selected =
                              activeThread?.pairKey === thread.pairKey;
                            return (
                              <button
                                key={thread.pairKey}
                                type="button"
                                onClick={() =>
                                  setSelectedPairKey(thread.pairKey)
                                }
                                className={`w-full rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                                  selected
                                    ? "border-neutral-950 bg-neutral-950 text-white shadow-sm"
                                    : "border-neutral-200 bg-white text-neutral-900 hover:border-neutral-400"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center -space-x-2">
                                    <UserAvatar
                                      src={thread.userA.avatar}
                                      name={thread.userA.name}
                                      handle={thread.userA.handle}
                                      className="h-7 w-7 ring-2 ring-white"
                                      textClassName="text-[9px]"
                                    />
                                    <UserAvatar
                                      src={thread.userB.avatar}
                                      name={thread.userB.name}
                                      handle={thread.userB.handle}
                                      className="h-7 w-7 ring-2 ring-white"
                                      textClassName="text-[9px]"
                                    />
                                  </div>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                      selected
                                        ? "bg-[#FCBC0C] text-neutral-950"
                                        : "bg-neutral-100 text-neutral-700"
                                    }`}
                                  >
                                    {thread.messages.length} msgs
                                  </span>
                                </div>
                                <p className="mt-2 truncate text-xs font-extrabold">
                                  @{thread.userA.handle} ↔ @
                                  {thread.userB.handle}
                                </p>
                                <p
                                  className={`mt-1 truncate text-[11px] ${
                                    selected
                                      ? "text-neutral-300"
                                      : "text-neutral-500"
                                  }`}
                                >
                                  {thread.latestText}
                                </p>
                                <p
                                  className={`mt-1 text-[10px] ${
                                    selected
                                      ? "text-[#FCBC0C]"
                                      : "text-neutral-400"
                                  }`}
                                >
                                  {formatDateTime(thread.latestAt)}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Right: Full Conversation Transcript */}
                      <div className="flex max-h-[70vh] flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white lg:col-span-8">
                        {activeThread && (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-950 px-5 py-3.5 text-white">
                              <div>
                                <p className="text-xs font-black text-[#FCBC0C]">
                                  Direct Conversation Oversight
                                </p>
                                <p className="mt-0.5 text-sm font-extrabold">
                                  {activeThread.userA.name} (@
                                  {activeThread.userA.handle}) ↔{" "}
                                  {activeThread.userB.name} (@
                                  {activeThread.userB.handle})
                                </p>
                              </div>
                              <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold">
                                {activeThread.messages.length} total messages
                              </span>
                            </div>

                            <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAFAF8] p-4 sm:p-5">
                              {activeThread.messages.map((msg) => {
                                const isUserA =
                                  msg.sender_id === activeThread.userA.id;
                                const senderName =
                                  msg.sender?.full_name ||
                                  `@${msg.sender?.handle || "user"}`;
                                const senderHandle =
                                  msg.sender?.handle ||
                                  msg.sender_id.slice(0, 8);
                                return (
                                  <div
                                    key={msg.id}
                                    className={`flex flex-col ${
                                      isUserA ? "items-start" : "items-end"
                                    }`}
                                  >
                                    <div
                                      className={`max-w-[85%] rounded-2xl border p-3.5 shadow-2xs ${
                                        isUserA
                                          ? "border-neutral-200 bg-white text-neutral-900"
                                          : "border-neutral-900 bg-neutral-950 text-white"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-3 text-[10px]">
                                        <span
                                          className={`font-extrabold ${
                                            isUserA
                                              ? "text-neutral-950"
                                              : "text-[#FCBC0C]"
                                          }`}
                                        >
                                          {senderName} (@{senderHandle})
                                        </span>
                                        <button
                                          type="button"
                                          disabled={busyKey === `dm-${msg.id}`}
                                          onClick={() =>
                                            void runAction(
                                              `dm-${msg.id}`,
                                              {
                                                action: "delete_direct_message",
                                                targetId: msg.id,
                                                reason:
                                                  "Moderated from Admin Control Room",
                                              },
                                              "Direct message deleted."
                                            )
                                          }
                                          title="Delete message"
                                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-bold transition cursor-pointer ${
                                            isUserA
                                              ? "text-rose-600 hover:bg-rose-50"
                                              : "text-rose-300 hover:bg-white/10"
                                          }`}
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          <span>Delete</span>
                                        </button>
                                      </div>
                                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed">
                                        {msg.content}
                                      </p>
                                      <p
                                        className={`mt-1.5 text-[10px] ${
                                          isUserA
                                            ? "text-neutral-400"
                                            : "text-neutral-400"
                                        }`}
                                      >
                                        {formatDateTime(msg.created_at)} ·{" "}
                                        {msg.is_read ? "Read" : "Unread"}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ===================== 5. CAMPUS BUSINESSES ===================== */}
              {section === "businesses" && (
                <div className="space-y-4">
                  <div className="relative rounded-2xl border border-neutral-200 bg-white p-3.5">
                    <Search className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      value={businessSearch}
                      onChange={(e) => setBusinessSearch(e.target.value)}
                      placeholder="Search campus businesses by name, campus, or category..."
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2 pl-9 pr-3 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {filteredBusinesses.map((biz) => (
                      <div
                        key={biz.id}
                        className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={
                                biz.logo_url ||
                                "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=200&q=80"
                              }
                              alt={biz.name}
                              className="h-12 w-12 shrink-0 rounded-xl border border-neutral-200 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-black text-neutral-950">
                                {biz.name}
                              </p>
                              <p className="truncate text-[11px] font-semibold text-neutral-500">
                                {biz.campus} · {biz.category} ·{" "}
                                {biz.followers_count || 0} followers
                              </p>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                              biz.subscription_status === "active"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {biz.subscription_status || "active"}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/discover/${encodeURIComponent(biz.slug)}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-extrabold text-neutral-800 hover:bg-neutral-50"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Visit Page</span>
                          </Link>
                          <button
                            type="button"
                            disabled={busyKey === `biz-act-${biz.id}`}
                            onClick={() =>
                              void runAction(
                                `biz-act-${biz.id}`,
                                {
                                  action: "set_business_flags",
                                  targetId: biz.id,
                                  is_active: !biz.is_active,
                                },
                                biz.is_active
                                  ? `Hidden ${biz.name}`
                                  : `Activated ${biz.name}`
                              )
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-extrabold cursor-pointer ${
                              biz.is_active
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-neutral-100 text-neutral-600"
                            }`}
                          >
                            {biz.is_active ? "Active" : "Hidden"}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `biz-ver-${biz.id}`}
                            onClick={() =>
                              void runAction(
                                `biz-ver-${biz.id}`,
                                {
                                  action: "set_business_flags",
                                  targetId: biz.id,
                                  is_verified: !biz.is_verified,
                                },
                                `Updated verification for ${biz.name}`
                              )
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-extrabold cursor-pointer ${
                              biz.is_verified
                                ? "bg-blue-50 text-blue-700"
                                : "bg-neutral-100 text-neutral-600"
                            }`}
                          >
                            {biz.is_verified ? "Verified" : "Unverified"}
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `biz-feat-${biz.id}`}
                            onClick={() =>
                              void runAction(
                                `biz-feat-${biz.id}`,
                                {
                                  action: "set_business_flags",
                                  targetId: biz.id,
                                  is_featured: !biz.is_featured,
                                },
                                `Updated featured flag for ${biz.name}`
                              )
                            }
                            className={`rounded-full px-3 py-1 text-[11px] font-extrabold cursor-pointer ${
                              biz.is_featured
                                ? "bg-[#FCBC0C] text-neutral-950"
                                : "bg-neutral-100 text-neutral-600"
                            }`}
                          >
                            {biz.is_featured ? "Featured" : "Standard"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ===================== 6. SPONSORED ADS ===================== */}
              {section === "ads" && (
                <div className="space-y-4">
                  {data.sponsoredCampaigns.length === 0 ? (
                    <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-xs font-semibold text-neutral-500">
                      No Sponsored Ads campaigns created yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {data.sponsoredCampaigns.map((camp) => (
                        <div
                          key={camp.id}
                          className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase text-neutral-950">
                                {camp.target_campus} · {camp.duration_days}d ·{" "}
                                {formatNaira(camp.amount)}
                              </span>
                              <h3 className="mt-2 text-sm font-black text-neutral-950">
                                {camp.title}
                              </h3>
                              <p className="text-[11px] font-semibold text-neutral-500">
                                {camp.business_name} · @
                                {camp.advertiser?.handle || "advertiser"}
                              </p>
                            </div>
                            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-black uppercase text-neutral-800">
                              {camp.status}
                            </span>
                          </div>

                          <p className="mt-2 text-xs text-neutral-700">
                            {camp.caption}
                          </p>

                          {camp.media_url && (
                            <div className="mt-3 overflow-hidden rounded-2xl border border-neutral-200 bg-black">
                              {camp.media_type === "video" ? (
                                <video
                                  src={camp.media_url}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  className="max-h-56 w-full object-contain"
                                />
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={camp.media_url}
                                  alt={camp.title}
                                  className="max-h-56 w-full object-cover"
                                />
                              )}
                            </div>
                          )}

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-3">
                            <div className="flex items-center gap-3 text-[11px] font-bold text-neutral-600">
                              <span>{camp.impressions_count} impr.</span>
                              <span>{camp.clicks_count} clicks</span>
                              <span>{camp.engagements_count} eng.</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {camp.status !== "active" && (
                                <button
                                  type="button"
                                  disabled={busyKey === `ad-${camp.id}`}
                                  onClick={() =>
                                    void runAction(
                                      `ad-${camp.id}`,
                                      {
                                        action: "set_sponsored_ad_status",
                                        targetId: camp.id,
                                        status: "active",
                                      },
                                      `Activated ad "${camp.title}"`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-extrabold text-white cursor-pointer"
                                >
                                  <PlayCircle className="h-3 w-3" />
                                  <span>Activate</span>
                                </button>
                              )}
                              {camp.status === "active" && (
                                <button
                                  type="button"
                                  disabled={busyKey === `ad-${camp.id}`}
                                  onClick={() =>
                                    void runAction(
                                      `ad-${camp.id}`,
                                      {
                                        action: "set_sponsored_ad_status",
                                        targetId: camp.id,
                                        status: "paused",
                                      },
                                      `Paused ad "${camp.title}"`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-950 cursor-pointer"
                                >
                                  <PauseCircle className="h-3 w-3" />
                                  <span>Pause</span>
                                </button>
                              )}
                              {camp.status !== "cancelled" && (
                                <button
                                  type="button"
                                  disabled={busyKey === `ad-${camp.id}`}
                                  onClick={() =>
                                    void runAction(
                                      `ad-${camp.id}`,
                                      {
                                        action: "set_sponsored_ad_status",
                                        targetId: camp.id,
                                        status: "cancelled",
                                      },
                                      `Cancelled ad "${camp.title}"`
                                    )
                                  }
                                  className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-[11px] font-extrabold text-rose-700 cursor-pointer"
                                >
                                  <Ban className="h-3 w-3" />
                                  <span>Cancel</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ===================== 7. REPORTS QUEUE ===================== */}
              {section === "reports" && (
                <div className="space-y-3">
                  {data.reports.length === 0 ? (
                    <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-xs font-semibold text-neutral-500">
                      No reported content right now.
                    </div>
                  ) : (
                    data.reports.map((report) => (
                      <div
                        key={report.id}
                        className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-rose-50 px-3 py-1 text-[11px] font-extrabold text-rose-800">
                            Reason: {report.reason}
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-black uppercase text-neutral-700">
                            {report.status} · {formatDateTime(report.created_at)}
                          </span>
                        </div>
                        <p className="mt-2.5 rounded-xl bg-[#FAFAF8] p-3 text-xs text-neutral-800">
                          {report.post?.content ||
                            "Reported post content unavailable."}
                        </p>
                        {report.status === "pending" && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {report.post && (
                              <button
                                type="button"
                                disabled={busyKey === `rep-${report.id}`}
                                onClick={() =>
                                  void runAction(
                                    `rep-${report.id}`,
                                    {
                                      action: "remove_post",
                                      targetId: report.post?.id,
                                      reportId: report.id,
                                      reason: report.reason,
                                    },
                                    "Post removed and report resolved."
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Remove Post &amp; Resolve</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyKey === `rep-${report.id}`}
                              onClick={() =>
                                void runAction(
                                  `rep-${report.id}`,
                                  {
                                    action: "dismiss_report",
                                    targetId: report.id,
                                  },
                                  "Report dismissed."
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-extrabold text-neutral-800 cursor-pointer"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Dismiss</span>
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* ===================== 8. PAYMENTS & SUBSCRIPTIONS ===================== */}
              {section === "revenue" && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-neutral-200 bg-neutral-950 p-5 text-white">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#FCBC0C]">
                        Total Verified Revenue
                      </p>
                      <p className="mt-2 text-3xl font-black">
                        {formatNaira(data.stats.totalRevenueNgn)}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                        Total Payments Logged
                      </p>
                      <p className="mt-2 text-3xl font-black text-neutral-950">
                        {data.payments.length}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                        Active Subscriptions
                      </p>
                      <p className="mt-2 text-3xl font-black text-neutral-950">
                        {
                          data.subscriptions.filter(
                            (s) => s.status === "active"
                          ).length
                        }
                      </p>
                    </div>
                  </div>

                  <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
                    <div className="border-b border-neutral-200 px-5 py-3.5">
                      <h2 className="text-sm font-black text-neutral-950">
                        Paystack Payment Records
                      </h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#FAFAF8] text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                          <tr>
                            <th className="px-4 py-3">User</th>
                            <th className="px-4 py-3">Purpose</th>
                            <th className="px-4 py-3">Amount</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Reference</th>
                            <th className="px-4 py-3">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                          {data.payments.map((p) => (
                            <tr key={p.id}>
                              <td className="px-4 py-3 font-bold text-neutral-950">
                                @{p.user?.handle || p.user_id.slice(0, 8)}
                                <span className="block text-[10px] font-normal text-neutral-500">
                                  {p.user?.email || ""}
                                </span>
                              </td>
                              <td className="px-4 py-3 capitalize">
                                {p.purpose.replaceAll("_", " ")}
                              </td>
                              <td className="px-4 py-3 font-black">
                                {formatNaira(p.amount)}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                                    p.status === "success"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : p.status === "pending"
                                        ? "bg-amber-100 text-amber-900"
                                        : "bg-rose-100 text-rose-800"
                                  }`}
                                >
                                  {p.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-[11px] text-neutral-600">
                                {p.reference}
                              </td>
                              <td className="px-4 py-3 text-neutral-500">
                                {formatDateTime(p.paid_at || p.created_at)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </div>
              )}

              {/* ===================== 9. PLATFORM CONTROLS & AUDIT LOG ===================== */}
              {section === "settings" && (
                <div className="space-y-5">
                  <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                    <h2 className="text-sm font-black text-neutral-950">
                      Live Platform Switches
                    </h2>
                    <div className="mt-3 space-y-2.5">
                      {data.settings.map((setting) => (
                        <div
                          key={setting.key}
                          className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5"
                        >
                          <div>
                            <p className="text-xs font-extrabold text-neutral-950">
                              {setting.key}
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              {setting.description ||
                                "Global platform feature toggle"}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busyKey === `set-${setting.key}`}
                            onClick={() =>
                              void runAction(
                                `set-${setting.key}`,
                                {
                                  action: "update_platform_setting",
                                  key: setting.key,
                                  value: !setting.value,
                                },
                                `Updated ${setting.key} to ${!setting.value}`
                              )
                            }
                            className={`rounded-full px-4 py-1.5 text-xs font-black cursor-pointer ${
                              setting.value
                                ? "bg-emerald-600 text-white"
                                : "bg-neutral-300 text-neutral-800"
                            }`}
                          >
                            {setting.value ? "Enabled" : "Disabled"}
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-3xl border border-neutral-200 bg-white p-5">
                    <h2 className="text-sm font-black text-neutral-950">
                      Superadmin Audit Log ({data.logs.length})
                    </h2>
                    <div className="mt-3 space-y-2">
                      {data.logs.map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-100 bg-[#FAFAF8] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="rounded bg-neutral-950 px-2 py-0.5 font-mono text-[10px] font-bold text-[#FCBC0C]">
                              {log.action}
                            </span>{" "}
                            <span className="font-bold text-neutral-800">
                              {log.target_type}
                            </span>
                            {log.reason && (
                              <span className="ml-2 text-neutral-500">
                                — {log.reason}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-neutral-400">
                            {formatDateTime(log.created_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ===================== FULL USER DOSSIER MODAL ===================== */}
      {inspectedUser && inspectedUserActivity && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/75 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setInspectedUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl"
          >
            {/* Cover Banner */}
            <div className="relative h-28 bg-neutral-950">
              {inspectedUser.banner_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={inspectedUser.banner_url}
                  alt="User banner"
                  className="h-full w-full object-cover opacity-80"
                />
              )}
              <button
                type="button"
                onClick={() => setInspectedUser(null)}
                aria-label="Close user dossier"
                className="absolute right-3 top-3 rounded-full bg-neutral-950/80 p-1.5 text-white hover:bg-neutral-950 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-6">
              <div className="-mt-9 flex items-end justify-between gap-3">
                <UserAvatar
                  src={inspectedUser.avatar_url}
                  name={inspectedUser.full_name || "User"}
                  handle={inspectedUser.handle || "user"}
                  className="h-18 w-18 ring-4 ring-white"
                />
                {inspectedUser.handle && (
                  <Link
                    href={`/${encodeURIComponent(inspectedUser.handle)}/profile`}
                    target="_blank"
                    className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Open Public Profile</span>
                  </Link>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-lg font-black text-neutral-950">
                    {inspectedUser.full_name || "Unnamed User"}
                  </h2>
                  {inspectedUser.is_verified && (
                    <VerifiedTick className="h-4 w-4" />
                  )}
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-black uppercase text-neutral-700">
                    {inspectedUser.role} · {inspectedUser.subscription_tier}
                  </span>
                </div>
                <p className="text-xs font-semibold text-neutral-500">
                  @{inspectedUser.handle || "—"} · ID: {inspectedUser.id}
                </p>
                {inspectedUser.bio && (
                  <p className="mt-2 text-xs leading-relaxed text-neutral-700">
                    {inspectedUser.bio}
                  </p>
                )}
              </div>

              {/* Complete Metadata Grid */}
              <div className="grid grid-cols-1 gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-xs sm:grid-cols-2">
                <p className="flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[#E5A00D]" />
                  <span>{inspectedUser.email || "—"}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#E5A00D]" />
                  <span>{inspectedUser.phone || "—"}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#E5A00D]" />
                  <span>{inspectedUser.campus || "—"}</span>
                </p>
                <p className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-[#E5A00D]" />
                  <span className="truncate">
                    {inspectedUser.website_url || "—"}
                  </span>
                </p>
                <p>
                  <strong>Status:</strong> {inspectedUser.status} (
                  {inspectedUser.is_private ? "Private" : "Public"})
                </p>
                <p>
                  <strong>Joined:</strong>{" "}
                  {formatDateTime(inspectedUser.created_at)}
                </p>
              </div>

              {/* Activity Summary */}
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  {
                    label: "Posts",
                    val: inspectedUserActivity.posts.length,
                  },
                  {
                    label: "DMs",
                    val: inspectedUserActivity.messages.length,
                  },
                  {
                    label: "Followers",
                    val: inspectedUser.followers_count,
                  },
                  {
                    label: "Payments",
                    val: inspectedUserActivity.payments.length,
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-neutral-200 bg-white p-2.5"
                  >
                    <p className="text-base font-black text-neutral-950">
                      {stat.val}
                    </p>
                    <p className="text-[10px] font-bold text-neutral-500">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              {/* User's Direct Messages Snapshot */}
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-neutral-500">
                  User Direct Messages ({inspectedUserActivity.messages.length})
                </h3>
                {inspectedUserActivity.messages.length === 0 ? (
                  <p className="mt-1.5 text-xs text-neutral-500">
                    No direct messages recorded for this user.
                  </p>
                ) : (
                  <div className="mt-2 max-h-44 space-y-1.5 overflow-y-auto">
                    {inspectedUserActivity.messages.slice(0, 15).map((m) => (
                      <div
                        key={m.id}
                        className="rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-[11px]"
                      >
                        <p className="font-bold text-neutral-900">
                          @{m.sender?.handle || "user"} → @
                          {m.recipient?.handle || "user"}{" "}
                          <span className="font-normal text-neutral-400">
                            · {formatDateTime(m.created_at)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-neutral-700">{m.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
