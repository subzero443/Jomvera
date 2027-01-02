"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import AdminAmbassadorsPanel from "@/components/jomvera/AdminAmbassadorsPanel";
import AdminPartnersPanel from "@/components/jomvera/AdminPartnersPanel";
import AdminAiInsightsPanel from "@/components/jomvera/AdminAiInsightsPanel";
import AdminScholarshipsPanel from "@/components/jomvera/AdminScholarshipsPanel";
import {
  detectPostCategory,
  type FeedPostCategoryId,
} from "@/lib/posts/post-categories";
import {
  downloadAdminCsvReport,
  downloadAdminPdfReport,
  type AdminReportDataset,
  type ExportableAdminPayment,
  type ExportableAdminScholarship,
  type ExportableAdminScholarshipApplication,
  type ExportableAdminScholarshipStats,
  type ExportableAdminSubscription,
  type ExportableAdminUser,
  type ExportableInvestorMetrics,
} from "@/lib/admin/export-reports";
import {
  Award,
  LayoutDashboard,
  Users,
  FileText,
  Film,
  MessageSquare,
  Sparkles,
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
  Download,
  FileSpreadsheet,
  Calendar,
  GraduationCap,
  TrendingUp,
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
  | "ambassadors"
  | "partners"
  | "ai_insights"
  | "exports"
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
  hashtags?: string[] | null;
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
  if (raw === "report" || raw === "export-reports") return "exports";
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
    "ambassadors",
    "partners",
    "ai_insights",
    "exports",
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
  const [postCategoryFilter] = useState<
    "all" | FeedPostCategoryId
  >("all");

  const [dmSearch, setDmSearch] = useState("");
  const [selectedPairKey, setSelectedPairKey] = useState<string | null>(null);

  const [businessSearch, setBusinessSearch] = useState("");

  // Exportable Reports Center state
  const [reportDateFrom, setReportDateFrom] = useState("");
  const [reportDateTo, setReportDateTo] = useState("");
  const [reportUserStatus, setReportUserStatus] = useState<
    "all" | "active" | "verified" | "suspended"
  >("all");
  const [reportPaymentStatus, setReportPaymentStatus] = useState<
    "all" | "success" | "pending" | "failed"
  >("all");
  const [reportSubStatus, setReportSubStatus] = useState<
    "all" | "active" | "expired" | "cancelled"
  >("all");
  const [reportScholarshipStatus, setReportScholarshipStatus] = useState<
    "all" | "open" | "closed"
  >("all");
  const [reportScholarshipStats, setReportScholarshipStats] =
    useState<ExportableAdminScholarshipStats | null>(null);
  const [reportScholarships, setReportScholarships] = useState<
    ExportableAdminScholarship[]
  >([]);
  const [reportScholarshipApps, setReportScholarshipApps] = useState<
    ExportableAdminScholarshipApplication[]
  >([]);
  const [reportInvestorMetrics, setReportInvestorMetrics] =
    useState<ExportableInvestorMetrics | null>(null);
  const [reportPreviewTab, setReportPreviewTab] = useState<
    "users" | "payments" | "subscriptions" | "scholarships" | "investor"
  >("users");
  const [exportingKey, setExportingKey] = useState<string | null>(null);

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

  // Keep Download Reports Scholarships & Investor Metrics synced live when opening Download Reports
  useEffect(() => {
    if (section !== "exports") return;
    let active = true;
    fetch("/api/admin/scholarships", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            ok?: boolean;
            stats?: ExportableAdminScholarshipStats;
            scholarships?: ExportableAdminScholarship[];
            applications?: ExportableAdminScholarshipApplication[];
          } | null
        ) => {
          if (!active || !json?.ok) return;
          if (json.stats) setReportScholarshipStats(json.stats);
          if (Array.isArray(json.scholarships)) {
            setReportScholarships(json.scholarships);
          }
          if (Array.isArray(json.applications)) {
            setReportScholarshipApps(json.applications);
          }
        }
      )
      .catch(() => {
        // Silent fallback — export handler retries live fetch on download
      });
    fetch("/api/admin/investor-metrics", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            ok?: boolean;
            metrics?: ExportableInvestorMetrics;
          } | null
        ) => {
          if (!active || !json?.ok || !json.metrics) return;
          setReportInvestorMetrics(json.metrics);
        }
      )
      .catch(() => {
        // Silent fallback — export handler retries live fetch on download
      });
    return () => {
      active = false;
    };
  }, [section]);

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
      if (section === "posts" && postCategoryFilter !== "all") {
        const cat = detectPostCategory({
          hashtags: Array.isArray(p.hashtags) ? p.hashtags : [],
          pillar: (p.pillar || "entertainment") as
            | "entertainment"
            | "education"
            | "careers"
            | "earnings",
          caption: p.content || "",
        });
        if (cat.id !== postCategoryFilter) return false;
      }
      if (!q) return true;
      return (
        (p.content || "").toLowerCase().includes(q) ||
        (p.author?.full_name || "").toLowerCase().includes(q) ||
        (p.author?.handle || "").toLowerCase().includes(q) ||
        (p.author?.campus || "").toLowerCase().includes(q)
      );
    });
  }, [data?.posts, section, postTypeFilter, postCategoryFilter, postSearch]);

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

  const isWithinReportDateRange = useCallback(
    (iso: string | null | undefined) => {
      if (!reportDateFrom && !reportDateTo) return true;
      if (!iso) return false;
      const time = Date.parse(iso);
      if (!Number.isFinite(time)) return false;
      if (reportDateFrom) {
        const fromMs = Date.parse(`${reportDateFrom}T00:00:00.000Z`);
        if (Number.isFinite(fromMs) && time < fromMs) return false;
      }
      if (reportDateTo) {
        const toMs = Date.parse(`${reportDateTo}T23:59:59.999Z`);
        if (Number.isFinite(toMs) && time > toMs) return false;
      }
      return true;
    },
    [reportDateFrom, reportDateTo]
  );

  const reportUsersFiltered = useMemo(() => {
    return (data?.users || []).filter((u) => {
      if (!isWithinReportDateRange(u.created_at)) return false;
      if (reportUserStatus === "active") return u.status === "active";
      if (reportUserStatus === "verified") return Boolean(u.is_verified);
      if (reportUserStatus === "suspended") return u.status === "suspended";
      return true;
    });
  }, [data?.users, reportUserStatus, isWithinReportDateRange]);

  const reportPaymentsFiltered = useMemo(() => {
    return (data?.payments || []).filter((p) => {
      if (!isWithinReportDateRange(p.paid_at || p.created_at)) return false;
      if (reportPaymentStatus === "success") return p.status === "success";
      if (reportPaymentStatus === "pending") return p.status === "pending";
      if (reportPaymentStatus === "failed") {
        return p.status !== "success" && p.status !== "pending";
      }
      return true;
    });
  }, [data?.payments, reportPaymentStatus, isWithinReportDateRange]);

  const reportSubsFiltered = useMemo(() => {
    return (data?.subscriptions || []).filter((s) => {
      if (!isWithinReportDateRange(s.starts_at)) return false;
      if (reportSubStatus === "active") return s.status === "active";
      if (reportSubStatus === "expired") {
        return s.status === "expired" || isTimestampPast(s.expires_at);
      }
      if (reportSubStatus === "cancelled") {
        return s.status === "cancelled" || s.status === "canceled";
      }
      return true;
    });
  }, [data?.subscriptions, reportSubStatus, isWithinReportDateRange]);

  const reportScholarshipsFiltered = useMemo(() => {
    return reportScholarships.filter((o) => {
      const isClosed = Boolean(o.archived_at) || o.status !== "open";
      if (reportScholarshipStatus === "open") return !isClosed;
      if (reportScholarshipStatus === "closed") return isClosed;
      return true;
    });
  }, [reportScholarships, reportScholarshipStatus]);

  const resolvedReportScholarshipStats: ExportableAdminScholarshipStats =
    useMemo(() => {
      return {
        totalScholarships:
          reportScholarshipStats?.totalScholarships ??
          reportScholarships.length,
        openScholarships:
          reportScholarshipStats?.openScholarships ??
          reportScholarships.filter((o) => o.status === "open" && !o.archived_at)
            .length,
        openReports: reportScholarshipStats?.openReports ?? 0,
        totalApplications:
          reportScholarshipStats?.totalApplications ??
          reportScholarshipApps.length,
        submittedApplications:
          reportScholarshipStats?.submittedApplications ??
          reportScholarshipApps.filter((a) =>
            ["submitted", "interview", "awarded"].includes(
              String(a.status || "").toLowerCase()
            )
          ).length,
        savedScholarships: reportScholarshipStats?.savedScholarships ?? 0,
        totalConversations: reportScholarshipStats?.totalConversations ?? 0,
        totalDocuments: reportScholarshipStats?.totalDocuments ?? 0,
        totalStudentProfiles: reportScholarshipStats?.totalStudentProfiles ?? 0,
      };
    }, [reportScholarshipStats, reportScholarships, reportScholarshipApps]);

  const applyReportDatePreset = (days: number | null) => {
    if (days === null) {
      setReportDateFrom("");
      setReportDateTo("");
      return;
    }
    const end = new Date();
    const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
    setReportDateFrom(start.toISOString().slice(0, 10));
    setReportDateTo(end.toISOString().slice(0, 10));
  };

  const handleExportReport = async (
    dataset: AdminReportDataset,
    format: "pdf" | "csv"
  ) => {
    const opKey = `${dataset}-${format}`;
    setExportingKey(opKey);
    setErrorMsg("");
    setToastMsg("");

    try {
      const params = new URLSearchParams();
      if (reportDateFrom) params.set("from", reportDateFrom);
      if (reportDateTo) params.set("to", reportDateTo);
      const query = params.toString();

      let rawUsers: ExportableAdminUser[] = data?.users || [];
      let rawPayments: ExportableAdminPayment[] = data?.payments || [];
      let rawSubs: ExportableAdminSubscription[] = data?.subscriptions || [];
      let rawScholarships: ExportableAdminScholarship[] = reportScholarships;
      let rawScholarshipApps: ExportableAdminScholarshipApplication[] =
        reportScholarshipApps;
      let rawScholarshipStats: ExportableAdminScholarshipStats | undefined =
        reportScholarshipStats ?? undefined;
      let rawInvestorMetrics: ExportableInvestorMetrics | undefined =
        reportInvestorMetrics ?? undefined;
      let generatedAt = new Date().toISOString();

      try {
        const shouldFetchCore =
          dataset !== "scholarships" && dataset !== "investor";
        const shouldFetchScholarships =
          dataset === "scholarships" || dataset === "all";
        const shouldFetchInvestor =
          dataset === "investor" || dataset === "all";

        const [coreRes, scholRes, investorRes] = await Promise.all([
          shouldFetchCore
            ? fetch(`/api/admin/reports${query ? `?${query}` : ""}`, {
                cache: "no-store",
              })
            : Promise.resolve(null),
          shouldFetchScholarships
            ? fetch("/api/admin/scholarships", { cache: "no-store" })
            : Promise.resolve(null),
          shouldFetchInvestor
            ? fetch("/api/admin/investor-metrics", { cache: "no-store" })
            : Promise.resolve(null),
        ]);

        if (coreRes?.ok) {
          const json: {
            generatedAt?: string;
            users?: ExportableAdminUser[];
            payments?: ExportableAdminPayment[];
            subscriptions?: ExportableAdminSubscription[];
          } = await coreRes.json();
          if (Array.isArray(json.users)) rawUsers = json.users;
          if (Array.isArray(json.payments)) rawPayments = json.payments;
          if (Array.isArray(json.subscriptions)) rawSubs = json.subscriptions;
          if (json.generatedAt) generatedAt = json.generatedAt;
        }

        if (scholRes?.ok) {
          const sJson: {
            ok?: boolean;
            stats?: ExportableAdminScholarshipStats;
            scholarships?: ExportableAdminScholarship[];
            applications?: ExportableAdminScholarshipApplication[];
          } = await scholRes.json();
          if (sJson?.ok) {
            if (sJson.stats) {
              rawScholarshipStats = sJson.stats;
              setReportScholarshipStats(sJson.stats);
            }
            if (Array.isArray(sJson.scholarships)) {
              rawScholarships = sJson.scholarships;
              setReportScholarships(sJson.scholarships);
            }
            if (Array.isArray(sJson.applications)) {
              rawScholarshipApps = sJson.applications;
              setReportScholarshipApps(sJson.applications);
            }
          }
        }

        if (investorRes?.ok) {
          const iJson: {
            ok?: boolean;
            metrics?: ExportableInvestorMetrics;
          } = await investorRes.json();
          if (iJson?.ok && iJson.metrics) {
            rawInvestorMetrics = iJson.metrics;
            setReportInvestorMetrics(iJson.metrics);
          }
        }
      } catch {
        // Fallback to already-loaded live dashboard records
      }

      if (dataset === "investor" && !rawInvestorMetrics) {
        throw new Error(
          "Retention & Investor metrics could not be loaded. Please try again."
        );
      }

      const users = rawUsers.filter((u) => {
        if (reportUserStatus === "active") return u.status === "active";
        if (reportUserStatus === "verified") return Boolean(u.is_verified);
        if (reportUserStatus === "suspended") return u.status === "suspended";
        return true;
      });
      const payments = rawPayments.filter((p) => {
        if (reportPaymentStatus === "success") return p.status === "success";
        if (reportPaymentStatus === "pending") return p.status === "pending";
        if (reportPaymentStatus === "failed") {
          return p.status !== "success" && p.status !== "pending";
        }
        return true;
      });
      const subscriptions = rawSubs.filter((s) => {
        if (reportSubStatus === "active") return s.status === "active";
        if (reportSubStatus === "expired") {
          return s.status === "expired" || isTimestampPast(s.expires_at);
        }
        if (reportSubStatus === "cancelled") {
          return s.status === "cancelled" || s.status === "canceled";
        }
        return true;
      });
      const scholarships = rawScholarships.filter((o) => {
        const isClosed = Boolean(o.archived_at) || o.status !== "open";
        if (reportScholarshipStatus === "open") return !isClosed;
        if (reportScholarshipStatus === "closed") return isClosed;
        return true;
      });

      const exportPayload = {
        dataset,
        adminEmail,
        generatedAt,
        dateFrom: reportDateFrom || undefined,
        dateTo: reportDateTo || undefined,
        users,
        payments,
        subscriptions,
        scholarshipStats: rawScholarshipStats,
        scholarships,
        scholarshipApplications: rawScholarshipApps,
        investorMetrics: rawInvestorMetrics,
      };

      const filename =
        format === "pdf"
          ? await downloadAdminPdfReport(exportPayload)
          : downloadAdminCsvReport(exportPayload);

      setToastMsg(`Downloaded ${filename}`);
      window.setTimeout(() => setToastMsg(""), 4000);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to generate report file."
      );
    } finally {
      setExportingKey(null);
    }
  };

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
    { id: "ambassadors", label: "Ambassadors", icon: Award },
    { id: "partners", label: "Partner Inquiries", icon: Store },
    { id: "ai_insights", label: "Jomvera AI & Scholarships", icon: Sparkles },
    { id: "exports", label: "Download Reports", icon: FileSpreadsheet },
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

                  {/* Three Pillars · One Ecosystem Live Breakdown */}
                  {(() => {
                    const activePosts = (data.posts || []).filter(
                      (p) => !p.deleted_at
                    );
                    const counts = {
                      opportunity: 0,
                      project: 0,
                      collaboration: 0,
                      knowledge: 0,
                      achievement: 0,
                      business: 0,
                      campus: 0,
                    };
                    for (const p of activePosts) {
                      const cat = detectPostCategory({
                        hashtags: Array.isArray(p.hashtags) ? p.hashtags : [],
                        pillar: (p.pillar || "entertainment") as
                          | "entertainment"
                          | "education"
                          | "careers"
                          | "earnings",
                        caption: p.content || "",
                      });
                      counts[cat.id] += 1;
                    }
                    return (
                      <div className="jomvera-admin-pillars-card rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50/70 via-white to-[#FAFAF8] p-5 shadow-2xs dark:border-amber-500/30 dark:from-[#1c1910] dark:via-[#121216] dark:to-[#121216]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-[#A36D00] dark:text-[#FCBC0C]">
                              Three Pillars · One Ecosystem
                            </p>
                            <h2 className="mt-0.5 text-base font-black text-neutral-950 dark:text-white">
                              Discover Opportunities. Build Connections. Grow Together.
                            </h2>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <Link
                              href="/opportunities"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
                            >
                              Open Jomvera AI
                            </Link>
                            <Link
                              href="/discover"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-800 transition hover:border-neutral-950 dark:border-neutral-700 dark:bg-[#1a1a22] dark:text-neutral-100 dark:hover:border-[#FCBC0C]"
                            >
                              Open Discover &amp; Events
                            </Link>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                          <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 dark:border-emerald-500/30 dark:bg-[#161a18]">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                              Pillar 1 · Jomvera AI
                            </p>
                            <p className="mt-1 text-lg font-black text-neutral-950 dark:text-white">
                              {counts.opportunity + counts.knowledge} posts
                            </p>
                            <p className="mt-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-300">
                              {counts.opportunity} Opportunity ·{" "}
                              {counts.knowledge} Knowledge · Gemini AI Search
                              enabled
                            </p>
                          </div>
                          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 dark:border-amber-500/30 dark:bg-[#1c1910]">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#A36D00] dark:text-[#FCBC0C]">
                              Pillar 2 · Commerce &amp; Events
                            </p>
                            <p className="mt-1 text-lg font-black text-neutral-950 dark:text-white">
                              {data.stats.totalBusinesses} businesses
                            </p>
                            <p className="mt-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-300">
                              {counts.business} Business posts ·{" "}
                              {data.stats.activeSponsoredAds} Active ads ·
                              Events in Discover
                            </p>
                          </div>
                          <div className="rounded-2xl border border-sky-200/80 bg-white p-4 dark:border-sky-500/30 dark:bg-[#131922]">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                              Pillar 3 · Networking &amp; Growth
                            </p>
                            <p className="mt-1 text-lg font-black text-neutral-950 dark:text-white">
                              {counts.project +
                                counts.collaboration +
                                counts.achievement}{" "}
                              growth posts
                            </p>
                            <p className="mt-1 text-[11px] font-medium text-neutral-500 dark:text-neutral-300">
                              {counts.project} Projects · {counts.collaboration}{" "}
                              Collaborate · {counts.achievement} Wins
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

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

                  <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[920px] border-collapse text-left">
                        <thead>
                          <tr className="border-b border-neutral-200 bg-[#FAFAF8] text-[10.5px] font-black uppercase tracking-wider text-neutral-500">
                            <th className="px-4 py-3.5">User</th>
                            <th className="px-4 py-3.5">Contact</th>
                            <th className="px-4 py-3.5">Campus</th>
                            <th className="px-4 py-3.5">Tier / Role</th>
                            <th className="px-4 py-3.5">Network</th>
                            <th className="px-4 py-3.5">Status</th>
                            <th className="px-4 py-3.5">Joined</th>
                            <th className="px-4 py-3.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 text-xs">
                          {filteredUsers.length === 0 ? (
                            <tr>
                              <td
                                colSpan={8}
                                className="px-4 py-10 text-center font-semibold text-neutral-500"
                              >
                                No matching users found.
                              </td>
                            </tr>
                          ) : (
                            filteredUsers.map((u) => {
                              const isAdminUser = u.role === "super_admin";
                              return (
                                <tr
                                  key={u.id}
                                  className="transition hover:bg-amber-50/35"
                                >
                                  <td className="px-4 py-3">
                                    <div className="flex min-w-[190px] items-center gap-2.5">
                                      <UserAvatar
                                        src={u.avatar_url}
                                        name={u.full_name || "User"}
                                        handle={u.handle || "user"}
                                        className="h-9 w-9 shrink-0"
                                      />
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1">
                                          <p className="truncate font-black text-neutral-950">
                                            {u.full_name || "Unnamed User"}
                                          </p>
                                          {u.is_verified && (
                                            <VerifiedTick className="h-3.5 w-3.5 shrink-0" />
                                          )}
                                          {u.is_private && (
                                            <Lock className="h-3 w-3 shrink-0 text-neutral-400" />
                                          )}
                                        </div>
                                        <p className="truncate text-[11px] font-semibold text-neutral-500">
                                          @{u.handle || "no_handle"}
                                        </p>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="max-w-[200px] space-y-0.5 text-[11px] text-neutral-700">
                                      <p className="truncate font-medium">
                                        {u.email || "—"}
                                      </p>
                                      <p className="truncate text-neutral-500">
                                        {u.phone || "No phone"}
                                      </p>
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap font-bold text-neutral-800">
                                    {u.campus || "—"}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap">
                                    <span className="inline-block rounded-lg bg-neutral-100 px-2 py-0.5 text-[10.5px] font-extrabold text-neutral-800">
                                      {u.subscription_tier}
                                    </span>
                                    <p className="mt-0.5 text-[10px] font-semibold text-neutral-500">
                                      {u.role}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap text-[11px] font-semibold text-neutral-700">
                                    <span className="font-black text-neutral-950">
                                      {u.followers_count}
                                    </span>{" "}
                                    <span className="text-neutral-400">·</span>{" "}
                                    <span>{u.following_count}</span>
                                    <p className="text-[10px] text-neutral-400">
                                      followers / following
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap">
                                    <span
                                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                                        u.status === "suspended"
                                          ? "bg-rose-100 text-rose-800"
                                          : "bg-emerald-100 text-emerald-800"
                                      }`}
                                    >
                                      {u.status}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap text-[11px] font-medium text-neutral-500">
                                    {formatDateTime(u.created_at)}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap text-right">
                                    <div className="inline-flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setInspectedUser(u)}
                                        className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-2.5 py-1 text-[10.5px] font-extrabold text-[#FCBC0C] hover:bg-neutral-800 cursor-pointer"
                                      >
                                        <Eye className="h-3 w-3" />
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
                                        className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10.5px] font-extrabold text-neutral-800 hover:bg-neutral-50 cursor-pointer"
                                      >
                                        <BadgeCheck className="h-3 w-3 text-[#E5A00D]" />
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
                                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold cursor-pointer ${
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
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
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
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  {(() => {
                                    const category = detectPostCategory({
                                      hashtags: Array.isArray(post.hashtags)
                                        ? post.hashtags
                                        : [],
                                      pillar: (post.pillar ||
                                        "entertainment") as
                                        | "entertainment"
                                        | "education"
                                        | "careers"
                                        | "earnings",
                                      caption: post.content || "",
                                    });
                                    return (
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${category.badgeClass}`}
                                      >
                                        <span>{category.emoji}</span>
                                        <span>{category.shortLabel}</span>
                                      </span>
                                    );
                                  })()}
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

              {/* ===================== 8B. AMBASSADORS ===================== */}
              {section === "ambassadors" && <AdminAmbassadorsPanel />}

              {/* ===================== 8C. B2B PARTNER INQUIRIES ===================== */}
              {section === "partners" && <AdminPartnersPanel />}

              {/* ===================== 8D. AI DEMAND INSIGHTS ===================== */}
              {section === "ai_insights" && (
                <div className="space-y-6">
                  <AdminScholarshipsPanel />
                  <AdminAiInsightsPanel />
                </div>
              )}

              {/* ===================== 9. DOWNLOAD REPORTS (PDF & CSV) ===================== */}
              {section === "exports" && (
                <div className="space-y-5">
                  {/* White-Theme Branded Report Header & Executive Export Bar */}
                  <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                          <FileSpreadsheet className="h-3.5 w-3.5 text-[#E5A00D]" />
                          <span>Official White-Theme Export Center</span>
                        </span>
                        <h2 className="mt-2.5 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
                          Download Users, Payments, Subscriptions &amp; Scholarships Reports
                        </h2>
                        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-600">
                          Export clean, printer-ready PDF documents (pure white background, upper-left Jomvera logo, and the website&apos;s Nunito typography) or Excel-ready CSV spreadsheets.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() => void handleExportReport("all", "pdf")}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-60"
                        >
                          {exportingKey === "all-pdf" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FCBC0C]" />
                          ) : (
                            <Download className="h-3.5 w-3.5 text-[#FCBC0C]" />
                          )}
                          <span>
                            {exportingKey === "all-pdf"
                              ? "Building PDF..."
                              : "Complete Report (PDF)"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() => void handleExportReport("all", "csv")}
                          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60"
                        >
                          {exportingKey === "all-csv" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>Complete Report (CSV)</span>
                        </button>
                      </div>
                    </div>

                    {/* Date Range Filter Strip */}
                    <div className="mt-5 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5">
                      <div className="flex flex-wrap items-end gap-3">
                        <div>
                          <label
                            htmlFor="report-date-from"
                            className="mb-1 flex items-center gap-1 text-[11px] font-bold text-neutral-600"
                          >
                            <Calendar className="h-3 w-3 text-[#C98E00]" />
                            <span>From Date</span>
                          </label>
                          <input
                            id="report-date-from"
                            type="date"
                            value={reportDateFrom}
                            onChange={(e) => setReportDateFrom(e.target.value)}
                            className="rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 outline-none focus:border-neutral-950"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="report-date-to"
                            className="mb-1 flex items-center gap-1 text-[11px] font-bold text-neutral-600"
                          >
                            <Calendar className="h-3 w-3 text-[#C98E00]" />
                            <span>To Date</span>
                          </label>
                          <input
                            id="report-date-to"
                            type="date"
                            value={reportDateTo}
                            onChange={(e) => setReportDateTo(e.target.value)}
                            className="rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 outline-none focus:border-neutral-950"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyReportDatePreset(null)}
                          className={`cursor-pointer rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                            !reportDateFrom && !reportDateTo
                              ? "bg-neutral-950 text-[#FCBC0C]"
                              : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                          }`}
                        >
                          All Time
                        </button>
                        <button
                          type="button"
                          onClick={() => applyReportDatePreset(7)}
                          className="cursor-pointer rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-700 transition hover:border-neutral-400"
                        >
                          Last 7 Days
                        </button>
                        <button
                          type="button"
                          onClick={() => applyReportDatePreset(30)}
                          className="cursor-pointer rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-700 transition hover:border-neutral-400"
                        >
                          Last 30 Days
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Flagship Retention & Investor Metrics Report Card (iDICE / Grant / Angel Ready) */}
                  <section className="rounded-3xl border border-[#F5B800]/50 bg-white p-5 shadow-2xs sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-start gap-3">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-[#C98E00]">
                          <TrendingUp className="h-5 w-5" />
                        </span>
                        <div>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                            Investor &amp; Grant Pack
                          </span>
                          <h3 className="mt-1.5 text-base font-black text-neutral-950 sm:text-lg">
                            Retention &amp; Investor Metrics Report
                          </h3>
                          <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-neutral-600">
                            Live DAU / WAU / MAU, weekly D1/D7/D30 cohort retention, scholarship funnel, live Paystack revenue vs. excluded test payments, MRR, and B2B partner pipeline.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("investor", "pdf")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FCBC0C] px-4 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] disabled:opacity-60"
                        >
                          {exportingKey === "investor-pdf" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>Investor PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("investor", "csv")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60"
                        >
                          {exportingKey === "investor-csv" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>Investor CSV</span>
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                      {[
                        {
                          label: "DAU (24h)",
                          value: reportInvestorMetrics
                            ? reportInvestorMetrics.engagement.dau.toLocaleString()
                            : "—",
                        },
                        {
                          label: "WAU (7d)",
                          value: reportInvestorMetrics
                            ? reportInvestorMetrics.engagement.wau.toLocaleString()
                            : "—",
                        },
                        {
                          label: "MAU (30d)",
                          value: reportInvestorMetrics
                            ? reportInvestorMetrics.engagement.mau.toLocaleString()
                            : "—",
                        },
                        {
                          label: "D7 Retention",
                          value: reportInvestorMetrics
                            ? reportInvestorMetrics.engagement.d7RetentionPct !==
                              null
                              ? `${reportInvestorMetrics.engagement.d7RetentionPct.toFixed(1)}%`
                              : "Pending"
                            : "—",
                        },
                        {
                          label: "Live Revenue",
                          value: reportInvestorMetrics
                            ? formatNaira(
                                reportInvestorMetrics.revenue.liveRevenueNgn
                              )
                            : "—",
                        },
                        {
                          label: "Est. MRR",
                          value: reportInvestorMetrics
                            ? formatNaira(
                                reportInvestorMetrics.revenue.estimatedMrrNgn
                              )
                            : "—",
                        },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5"
                        >
                          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                            {kpi.label}
                          </p>
                          <p className="mt-0.5 text-sm font-black tabular-nums text-neutral-950">
                            {kpi.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* 4 Dedicated Dataset Export Cards: Users, Payments, Subscriptions, Scholarships */}
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {/* 1. Users Report Card */}
                    <article className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-[#C98E00]">
                            <Users className="h-5 w-5" />
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-black tabular-nums text-neutral-900">
                            {reportUsersFiltered.length.toLocaleString()} rows
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-black text-neutral-950">
                          Users Report
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                          Full names, @usernames, emails, campuses, verification status, roles, followers, and join dates.
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
                            {reportUsersFiltered.filter((u) => u.is_verified).length} verified
                          </span>
                          <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-rose-800">
                            {reportUsersFiltered.filter((u) => u.status === "suspended").length} suspended
                          </span>
                        </div>

                        <div className="mt-4">
                          <label
                            htmlFor="report-user-status"
                            className="mb-1 block text-[11px] font-bold text-neutral-600"
                          >
                            Filter Users
                          </label>
                          <select
                            id="report-user-status"
                            value={reportUserStatus}
                            onChange={(e) =>
                              setReportUserStatus(
                                e.target.value as
                                  | "all"
                                  | "active"
                                  | "verified"
                                  | "suspended"
                              )
                            }
                            className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-xs font-bold text-neutral-900 outline-none focus:border-neutral-950"
                          >
                            <option value="all">All Users</option>
                            <option value="active">Active Only</option>
                            <option value="verified">Verified Only</option>
                            <option value="suspended">Suspended Only</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-4">
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() => void handleExportReport("users", "pdf")}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FCBC0C] px-3 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] disabled:opacity-60"
                        >
                          {exportingKey === "users-pdf" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() => void handleExportReport("users", "csv")}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60"
                        >
                          {exportingKey === "users-csv" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>CSV</span>
                        </button>
                      </div>
                    </article>

                    {/* 2. Payments Report Card */}
                    <article className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                            <CreditCard className="h-5 w-5" />
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-black tabular-nums text-neutral-900">
                            {reportPaymentsFiltered.length.toLocaleString()} rows
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-black text-neutral-950">
                          Payments Report
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                          Paystack references, customer details, payment purposes, amounts, channels, statuses, and timestamps.
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
                            {formatNaira(
                              reportPaymentsFiltered
                                .filter((p) => p.status === "success")
                                .reduce((s, p) => s + Number(p.amount || 0), 0)
                            )}{" "}
                            paid
                          </span>
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-900">
                            {reportPaymentsFiltered.filter((p) => p.status === "pending").length} pending
                          </span>
                        </div>

                        <div className="mt-4">
                          <label
                            htmlFor="report-payment-status"
                            className="mb-1 block text-[11px] font-bold text-neutral-600"
                          >
                            Filter Payments
                          </label>
                          <select
                            id="report-payment-status"
                            value={reportPaymentStatus}
                            onChange={(e) =>
                              setReportPaymentStatus(
                                e.target.value as
                                  | "all"
                                  | "success"
                                  | "pending"
                                  | "failed"
                              )
                            }
                            className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-xs font-bold text-neutral-900 outline-none focus:border-neutral-950"
                          >
                            <option value="all">All Payments</option>
                            <option value="success">Successful Only</option>
                            <option value="pending">Pending Only</option>
                            <option value="failed">Failed / Abandoned</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-4">
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("payments", "pdf")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FCBC0C] px-3 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] disabled:opacity-60"
                        >
                          {exportingKey === "payments-pdf" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("payments", "csv")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60"
                        >
                          {exportingKey === "payments-csv" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>CSV</span>
                        </button>
                      </div>
                    </article>

                    {/* 3. Subscriptions Report Card */}
                    <article className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-50 text-sky-700">
                            <BadgeCheck className="h-5 w-5" />
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-black tabular-nums text-neutral-900">
                            {reportSubsFiltered.length.toLocaleString()} rows
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-black text-neutral-950">
                          Subscriptions Report
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                          Subscriber identities, Jomvera Profile Premium, AI Plans &amp; Business tiers, billing cycles, amounts, start &amp; expiry dates.
                        </p>

                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-800">
                            {reportSubsFiltered.filter((s) => s.status === "active").length} active
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-neutral-700">
                            {formatNaira(
                              reportSubsFiltered.reduce(
                                (s, row) => s + Number(row.amount || 0),
                                0
                              )
                            )}{" "}
                            value
                          </span>
                        </div>

                        <div className="mt-4">
                          <label
                            htmlFor="report-sub-status"
                            className="mb-1 block text-[11px] font-bold text-neutral-600"
                          >
                            Filter Subscriptions
                          </label>
                          <select
                            id="report-sub-status"
                            value={reportSubStatus}
                            onChange={(e) =>
                              setReportSubStatus(
                                e.target.value as
                                  | "all"
                                  | "active"
                                  | "expired"
                                  | "cancelled"
                              )
                            }
                            className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-xs font-bold text-neutral-900 outline-none focus:border-neutral-950"
                          >
                            <option value="all">All Subscriptions</option>
                            <option value="active">Active Only</option>
                            <option value="expired">Expired Only</option>
                            <option value="cancelled">Cancelled Only</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-4">
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("subscriptions", "pdf")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FCBC0C] px-3 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] disabled:opacity-60"
                        >
                          {exportingKey === "subscriptions-pdf" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("subscriptions", "csv")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60"
                        >
                          {exportingKey === "subscriptions-csv" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>CSV</span>
                        </button>
                      </div>
                    </article>

                    {/* 4. Scholarships & Jomvera AI Report Card */}
                    <article className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-[#C98E00]">
                            <GraduationCap className="h-5 w-5" />
                          </span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[11px] font-black tabular-nums text-neutral-900">
                            {reportScholarshipsFiltered.length.toLocaleString()} opps
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-black text-neutral-950">
                          Scholarships Report
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                          Synced live with Jomvera AI &amp; Scholarships: summary KPIs, verified directory, and student applications.
                        </p>

                        <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px] font-bold">
                          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">
                            {resolvedReportScholarshipStats.openScholarships} Open Verified
                          </span>
                          <span className="rounded-lg bg-neutral-100 px-2 py-1 text-neutral-800">
                            {resolvedReportScholarshipStats.totalStudentProfiles} Profiles
                          </span>
                          <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-900">
                            {resolvedReportScholarshipStats.savedScholarships} Saved Opps
                          </span>
                          <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-800">
                            {resolvedReportScholarshipStats.totalApplications} Applications
                          </span>
                          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">
                            {resolvedReportScholarshipStats.submittedApplications} Submitted/Won
                          </span>
                          <span className="rounded-lg bg-neutral-100 px-2 py-1 text-neutral-800">
                            {resolvedReportScholarshipStats.totalDocuments} Vault Docs
                          </span>
                        </div>

                        <div className="mt-4">
                          <label
                            htmlFor="report-scholarship-status"
                            className="mb-1 block text-[11px] font-bold text-neutral-600"
                          >
                            Filter Scholarships
                          </label>
                          <select
                            id="report-scholarship-status"
                            value={reportScholarshipStatus}
                            onChange={(e) =>
                              setReportScholarshipStatus(
                                e.target.value as "all" | "open" | "closed"
                              )
                            }
                            className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-xs font-bold text-neutral-900 outline-none focus:border-neutral-950"
                          >
                            <option value="all">All Scholarships</option>
                            <option value="open">Open Verified Only</option>
                            <option value="closed">Closed / Archived</option>
                          </select>
                        </div>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-4">
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("scholarships", "pdf")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FCBC0C] px-3 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] disabled:opacity-60"
                        >
                          {exportingKey === "scholarships-pdf" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          disabled={exportingKey !== null}
                          onClick={() =>
                            void handleExportReport("scholarships", "csv")
                          }
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-60"
                        >
                          {exportingKey === "scholarships-csv" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                          )}
                          <span>CSV</span>
                        </button>
                      </div>
                    </article>
                  </div>

                  {/* Pure White-Theme Document Preview Sheet */}
                  <section className="jomvera-admin-panel-light overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4 sm:px-6">
                      {/* Upper-Left Jomvera Wordmark Matching Exported PDF */}
                      <div>
                        <div className="text-2xl font-black leading-none tracking-tight">
                          <span className="text-[#F5B800]">Jom</span>
                          <span className="jomvera-logo-vera-dark text-neutral-950">
                            vera.
                          </span>
                        </div>
                        <p className="jomvera-admin-muted mt-1 text-[10px] font-extrabold uppercase tracking-widest text-neutral-500">
                          White-Theme PDF Preview · Website Font (Nunito)
                        </p>
                      </div>

                      <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-100 p-1 text-xs font-extrabold">
                        {(
                          [
                            { id: "users", label: "Users" },
                            { id: "payments", label: "Payments" },
                            { id: "subscriptions", label: "Subscriptions" },
                            { id: "scholarships", label: "Scholarships & AI" },
                            { id: "investor", label: "Investor & Retention" },
                          ] as const
                        ).map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setReportPreviewTab(tab.id)}
                            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                              reportPreviewTab === tab.id
                                ? "bg-[#FCBC0C] text-neutral-950 shadow-2xs"
                                : "text-neutral-600 hover:text-neutral-950"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="h-1 w-32 bg-[#F5B800]" />

                    <div className="jomvera-report-preview-scroll overflow-x-auto bg-white">
                      {reportPreviewTab === "users" && (
                        <table className="w-full min-w-[700px] text-left text-xs text-neutral-900">
                          <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                            <tr>
                              <th className="px-4 py-3">Full Name</th>
                              <th className="px-4 py-3">Username</th>
                              <th className="px-4 py-3">Email</th>
                              <th className="px-4 py-3">Campus</th>
                              <th className="px-4 py-3">Tier</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3">Joined</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200 bg-white">
                            {reportUsersFiltered.slice(0, 8).map((u) => (
                              <tr key={u.id} className="bg-white">
                                <td className="px-4 py-2.5 font-extrabold text-neutral-950">
                                  {u.full_name || "Unnamed"}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-700">
                                  @{u.handle || "-"}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-600">
                                  {u.email || "-"}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-600">
                                  {u.campus || "-"}
                                </td>
                                <td className="px-4 py-2.5 font-bold text-neutral-800">
                                  {u.subscription_tier}
                                </td>
                                <td
                                  className={`px-4 py-2.5 font-bold capitalize ${
                                    u.status === "suspended"
                                      ? "text-rose-700"
                                      : "text-emerald-700"
                                  }`}
                                >
                                  {u.status}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-500">
                                  {formatDateTime(u.created_at)}
                                </td>
                              </tr>
                            ))}
                            {reportUsersFiltered.length === 0 && (
                              <tr>
                                <td
                                  colSpan={7}
                                  className="px-4 py-8 text-center text-neutral-500"
                                >
                                  No users match the selected date/status filters.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      )}

                      {reportPreviewTab === "payments" && (
                        <table className="w-full min-w-[700px] text-left text-xs text-neutral-900">
                          <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                            <tr>
                              <th className="px-4 py-3">Reference</th>
                              <th className="px-4 py-3">Customer</th>
                              <th className="px-4 py-3">Purpose</th>
                              <th className="px-4 py-3">Amount</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200 bg-white">
                            {reportPaymentsFiltered.slice(0, 8).map((p) => (
                              <tr key={p.id} className="bg-white">
                                <td className="px-4 py-2.5 font-mono text-[11px] text-neutral-700">
                                  {p.reference}
                                </td>
                                <td className="px-4 py-2.5 font-extrabold text-neutral-950">
                                  {p.user?.full_name || p.user?.handle || p.user_id.slice(0, 8)}
                                </td>
                                <td className="px-4 py-2.5 capitalize text-neutral-700">
                                  {p.purpose.replace(/_/g, " ")}
                                </td>
                                <td className="px-4 py-2.5 font-black text-neutral-950">
                                  {formatNaira(p.amount)}
                                </td>
                                <td
                                  className={`px-4 py-2.5 font-bold capitalize ${
                                    p.status === "success"
                                      ? "text-emerald-700"
                                      : p.status === "pending"
                                        ? "text-amber-700"
                                        : "text-rose-700"
                                  }`}
                                >
                                  {p.status}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-500">
                                  {formatDateTime(p.paid_at || p.created_at)}
                                </td>
                              </tr>
                            ))}
                            {reportPaymentsFiltered.length === 0 && (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="px-4 py-8 text-center text-neutral-500"
                                >
                                  No payments match the selected date/status filters.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      )}

                      {reportPreviewTab === "subscriptions" && (
                        <table className="w-full min-w-[700px] text-left text-xs text-neutral-900">
                          <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                            <tr>
                              <th className="px-4 py-3">Subscriber</th>
                              <th className="px-4 py-3">Plan Tier</th>
                              <th className="px-4 py-3">Cycle</th>
                              <th className="px-4 py-3">Amount</th>
                              <th className="px-4 py-3">Status</th>
                              <th className="px-4 py-3">Expires</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-200 bg-white">
                            {reportSubsFiltered.slice(0, 8).map((s) => (
                              <tr key={s.id} className="bg-white">
                                <td className="px-4 py-2.5 font-extrabold text-neutral-950">
                                  {s.user?.full_name || s.user?.handle || s.user_id.slice(0, 8)}
                                </td>
                                <td className="px-4 py-2.5 font-bold text-neutral-800">
                                  {s.plan_tier === "CREATOR_PRO"
                                    ? "Jomvera Profile Premium"
                                    : s.plan_tier === "AI_BASIC"
                                      ? "Jomvera AI Basic"
                                      : s.plan_tier === "AI_PREMIUM"
                                        ? "Jomvera AI Premium"
                                        : s.plan_tier === "AI_SPRINT_7D"
                                          ? "7-Day Sprint Pass"
                                          : s.plan_tier === "BUSINESS"
                                            ? "Business Profile"
                                            : s.plan_tier.replace(/_/g, " ")}
                                </td>
                                <td className="px-4 py-2.5 capitalize text-neutral-600">
                                  {s.billing_cycle || "monthly"}
                                </td>
                                <td className="px-4 py-2.5 font-black text-neutral-950">
                                  {formatNaira(s.amount)}
                                </td>
                                <td
                                  className={`px-4 py-2.5 font-bold capitalize ${
                                    s.status === "active"
                                      ? "text-emerald-700"
                                      : s.status === "expired"
                                        ? "text-amber-700"
                                        : "text-rose-700"
                                  }`}
                                >
                                  {s.status}
                                </td>
                                <td className="px-4 py-2.5 text-neutral-500">
                                  {formatDateTime(s.expires_at)}
                                </td>
                              </tr>
                            ))}
                            {reportSubsFiltered.length === 0 && (
                              <tr>
                                <td
                                  colSpan={6}
                                  className="px-4 py-8 text-center text-neutral-500"
                                >
                                  No subscriptions match the selected date/status filters.
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      )}

                      {reportPreviewTab === "scholarships" && (
                        <div className="space-y-4 bg-white p-4">
                          {/* Table 1: Synced Jomvera AI & Scholarships Summary */}
                          <table className="w-full min-w-[600px] text-left text-xs text-neutral-900">
                            <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                              <tr>
                                <th className="px-4 py-2.5">Metric</th>
                                <th className="px-4 py-2.5 text-right">Count</th>
                                <th className="px-4 py-2.5">Description</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200 bg-white">
                              {[
                                {
                                  label: "Open Verified",
                                  value: resolvedReportScholarshipStats.openScholarships,
                                  desc: `Verified open scholarship listings (of ${resolvedReportScholarshipStats.totalScholarships} total)`,
                                },
                                {
                                  label: "Student Profiles",
                                  value: resolvedReportScholarshipStats.totalStudentProfiles,
                                  desc: "Registered Jomvera AI student eligibility profiles",
                                },
                                {
                                  label: "Saved Opps",
                                  value: resolvedReportScholarshipStats.savedScholarships,
                                  desc: "Scholarships bookmarked inside Jomvera AI",
                                },
                                {
                                  label: "Applications",
                                  value: resolvedReportScholarshipStats.totalApplications,
                                  desc: "Total student scholarship applications tracked",
                                },
                                {
                                  label: "Submitted / Won",
                                  value: resolvedReportScholarshipStats.submittedApplications,
                                  desc: "Applications marked Submitted, Interview, or Awarded",
                                },
                                {
                                  label: "Vault Docs",
                                  value: resolvedReportScholarshipStats.totalDocuments,
                                  desc: "Private transcripts, CVs & supporting docs uploaded",
                                },
                              ].map((row) => (
                                <tr key={row.label} className="bg-white">
                                  <td className="px-4 py-2 font-extrabold text-neutral-950">
                                    {row.label}
                                  </td>
                                  <td className="px-4 py-2 text-right font-black tabular-nums text-neutral-950">
                                    {row.value.toLocaleString()}
                                  </td>
                                  <td className="px-4 py-2 text-neutral-600">
                                    {row.desc}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          {/* Table 2: Verified Scholarships Directory Preview */}
                          <table className="w-full min-w-[700px] text-left text-xs text-neutral-900">
                            <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                              <tr>
                                <th className="px-4 py-2.5">Scholarship Title</th>
                                <th className="px-4 py-2.5">Sponsor</th>
                                <th className="px-4 py-2.5">Reward</th>
                                <th className="px-4 py-2.5">Location</th>
                                <th className="px-4 py-2.5">Deadline</th>
                                <th className="px-4 py-2.5">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200 bg-white">
                              {reportScholarshipsFiltered.slice(0, 8).map((o) => {
                                const closed = Boolean(o.archived_at) || o.status !== "open";
                                return (
                                  <tr key={o.id} className="bg-white">
                                    <td className="px-4 py-2 font-extrabold text-neutral-950">
                                      {o.title}
                                    </td>
                                    <td className="px-4 py-2 text-neutral-700">
                                      {o.sponsor || "-"}
                                    </td>
                                    <td className="px-4 py-2 text-neutral-700">
                                      {o.reward || "-"}
                                    </td>
                                    <td className="px-4 py-2 text-neutral-600">
                                      {o.location || "-"}
                                    </td>
                                    <td className="px-4 py-2 text-neutral-600">
                                      {o.deadline || "Check portal"}
                                    </td>
                                    <td
                                      className={`px-4 py-2 font-bold capitalize ${
                                        closed ? "text-rose-700" : "text-emerald-700"
                                      }`}
                                    >
                                      {closed ? "closed" : o.link_status || o.status}
                                    </td>
                                  </tr>
                                );
                              })}
                              {reportScholarshipsFiltered.length === 0 && (
                                <tr>
                                  <td
                                    colSpan={6}
                                    className="px-4 py-6 text-center text-neutral-500"
                                  >
                                    No scholarships match the selected filter.
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {reportPreviewTab === "investor" && (
                        <div className="space-y-4 bg-white p-4">
                          {!reportInvestorMetrics ? (
                            <p className="py-8 text-center text-xs text-neutral-500">
                              Loading live retention &amp; investor metrics...
                            </p>
                          ) : (
                            <>
                              {/* Table 1: Engagement & Live Revenue */}
                              <div className="grid gap-4 lg:grid-cols-2">
                                <table className="w-full text-left text-xs text-neutral-900">
                                  <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                                    <tr>
                                      <th className="px-4 py-2.5">Engagement Metric</th>
                                      <th className="px-4 py-2.5 text-right">Live Value</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-neutral-200 bg-white">
                                    {[
                                      ["Total Users", reportInvestorMetrics.engagement.totalUsers.toLocaleString()],
                                      ["DAU / WAU / MAU", `${reportInvestorMetrics.engagement.dau} / ${reportInvestorMetrics.engagement.wau} / ${reportInvestorMetrics.engagement.mau}`],
                                      ["DAU / MAU Stickiness", `${reportInvestorMetrics.engagement.stickinessPct.toFixed(1)}%`],
                                      ["Returning Users (2+ Days)", `${reportInvestorMetrics.engagement.returningUsers} (${reportInvestorMetrics.engagement.returningUsersPct.toFixed(1)}%)`],
                                      ["Repeat Jomvera AI Users", `${reportInvestorMetrics.engagement.repeatAiUsers} / ${reportInvestorMetrics.engagement.totalAiUsers} (${reportInvestorMetrics.engagement.repeatAiPct.toFixed(1)}%)`],
                                      ["D7 Retention", reportInvestorMetrics.engagement.d7RetentionPct !== null ? `${reportInvestorMetrics.engagement.d7RetentionPct.toFixed(1)}% (n=${reportInvestorMetrics.engagement.d7SampleSize})` : "Pending (< 7d old)"],
                                      ["D30 Retention", reportInvestorMetrics.engagement.d30RetentionPct !== null ? `${reportInvestorMetrics.engagement.d30RetentionPct.toFixed(1)}% (n=${reportInvestorMetrics.engagement.d30SampleSize})` : "Pending (< 30d old)"],
                                    ].map(([label, val]) => (
                                      <tr key={label}>
                                        <td className="px-4 py-2 font-bold text-neutral-800">{label}</td>
                                        <td className="px-4 py-2 text-right font-black tabular-nums text-neutral-950">{val}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>

                                <table className="w-full text-left text-xs text-neutral-900">
                                  <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                                    <tr>
                                      <th className="px-4 py-2.5">Revenue &amp; Pipeline</th>
                                      <th className="px-4 py-2.5 text-right">Live Value</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-neutral-200 bg-white">
                                    {[
                                      ["Live Confirmed Revenue", `${formatNaira(reportInvestorMetrics.revenue.liveRevenueNgn)} (${reportInvestorMetrics.revenue.livePaymentCount} paid)`],
                                      ["Live Paying Customers", reportInvestorMetrics.revenue.livePayingCustomers.toLocaleString()],
                                      ["Estimated MRR", `${formatNaira(reportInvestorMetrics.revenue.estimatedMrrNgn)} (${reportInvestorMetrics.revenue.activePaidSubscriptions} active)`],
                                      ["Test Payments Excluded", `${reportInvestorMetrics.revenue.testPaymentCount} tx (${formatNaira(reportInvestorMetrics.revenue.testRevenueNgn)})`],
                                      ["B2B Partner Inquiries", `${reportInvestorMetrics.revenue.partnerInquiriesTotal} (${reportInvestorMetrics.revenue.partnerInquiriesNew} new · ${reportInvestorMetrics.revenue.partnerInquiriesClosed} closed)`],
                                      ["Listed Campus Businesses", reportInvestorMetrics.revenue.totalBusinesses.toLocaleString()],
                                    ].map(([label, val]) => (
                                      <tr key={label}>
                                        <td className="px-4 py-2 font-bold text-neutral-800">{label}</td>
                                        <td className="px-4 py-2 text-right font-black tabular-nums text-neutral-950">{val}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              {/* Table 2: Weekly Cohort Retention */}
                              <table className="w-full min-w-[650px] text-left text-xs text-neutral-900">
                                <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                                  <tr>
                                    <th className="px-4 py-2.5">Signup Cohort</th>
                                    <th className="px-4 py-2.5 text-right">Signups</th>
                                    <th className="px-4 py-2.5 text-center">D1 Retention</th>
                                    <th className="px-4 py-2.5 text-center">D7 Retention</th>
                                    <th className="px-4 py-2.5 text-center">D30 Retention</th>
                                    <th className="px-4 py-2.5 text-right">Active Last 7d</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-200 bg-white">
                                  {reportInvestorMetrics.cohorts.map((c) => (
                                    <tr key={c.weekKey}>
                                      <td className="px-4 py-2 font-extrabold text-neutral-950">{c.label}</td>
                                      <td className="px-4 py-2 text-right tabular-nums">{c.signups}</td>
                                      <td className="px-4 py-2 text-center tabular-nums">
                                        {c.d1Pct !== null ? `${c.d1Pct.toFixed(1)}% (${c.d1Returned}/${c.d1Eligible})` : "Pending"}
                                      </td>
                                      <td className="px-4 py-2 text-center tabular-nums">
                                        {c.d7Pct !== null ? `${c.d7Pct.toFixed(1)}% (${c.d7Returned}/${c.d7Eligible})` : "Pending"}
                                      </td>
                                      <td className="px-4 py-2 text-center tabular-nums">
                                        {c.d30Pct !== null ? `${c.d30Pct.toFixed(1)}% (${c.d30Returned}/${c.d30Eligible})` : "Pending"}
                                      </td>
                                      <td className="px-4 py-2 text-right font-bold tabular-nums">
                                        {c.activeLast7d} ({c.activeLast7dPct.toFixed(1)}%)
                                      </td>
                                    </tr>
                                  ))}
                                  {reportInvestorMetrics.cohorts.length === 0 && (
                                    <tr>
                                      <td colSpan={6} className="px-4 py-6 text-center text-neutral-500">
                                        No signup cohorts recorded yet.
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>

                              {/* Table 3: Scholarship & Jomvera AI Conversion Funnel */}
                              <table className="w-full min-w-[500px] text-left text-xs text-neutral-900">
                                <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                                  <tr>
                                    <th className="px-4 py-2.5">Funnel Stage</th>
                                    <th className="px-4 py-2.5 text-right">Unique Users</th>
                                    <th className="px-4 py-2.5 text-right">% of Signups</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-neutral-200 bg-white">
                                  {reportInvestorMetrics.funnel.map((f) => (
                                    <tr key={f.stage}>
                                      <td className="px-4 py-2 font-bold text-neutral-900">{f.stage}</td>
                                      <td className="px-4 py-2 text-right font-black tabular-nums">{f.users.toLocaleString()}</td>
                                      <td className="px-4 py-2 text-right tabular-nums text-neutral-600">{f.pctOfSignups.toFixed(1)}%</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {/* ===================== 10. PLATFORM CONTROLS & AUDIT LOG ===================== */}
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
            {/* Cover Banner — full clarity with View Cover link */}
            <div className="relative h-40 bg-neutral-900 sm:h-48">
              {inspectedUser.banner_url ? (
                <a
                  href={inspectedUser.banner_url}
                  target="_blank"
                  rel="noreferrer"
                  title="Open full cover photo"
                  className="block h-full w-full"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={inspectedUser.banner_url}
                    alt="User cover photo"
                    className="h-full w-full object-cover"
                  />
                </a>
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs font-bold text-neutral-500">
                  No cover photo uploaded
                </div>
              )}
              {inspectedUser.banner_url && (
                <a
                  href={inspectedUser.banner_url}
                  target="_blank"
                  rel="noreferrer"
                  className="absolute bottom-2.5 right-3 inline-flex items-center gap-1 rounded-full bg-neutral-950/75 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs transition hover:bg-neutral-950"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>Full Cover</span>
                </a>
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
              <div className="-mt-12 flex items-end justify-between gap-3">
                {inspectedUser.avatar_url ? (
                  <a
                    href={inspectedUser.avatar_url}
                    target="_blank"
                    rel="noreferrer"
                    title="Open full profile photo"
                    className="relative z-10 rounded-full transition hover:opacity-95"
                  >
                    <UserAvatar
                      src={inspectedUser.avatar_url}
                      name={inspectedUser.full_name || "User"}
                      handle={inspectedUser.handle || "user"}
                      className="h-24 w-24 ring-4 ring-white shadow-lg"
                    />
                  </a>
                ) : (
                  <UserAvatar
                    src={inspectedUser.avatar_url}
                    name={inspectedUser.full_name || "User"}
                    handle={inspectedUser.handle || "user"}
                    className="relative z-10 h-24 w-24 ring-4 ring-white shadow-lg"
                  />
                )}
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
