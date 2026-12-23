"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import DiscoverBusinessesContent from "@/components/jomvera/DiscoverBusinessesContent";
import {
  FEED_POST_CATEGORIES,
  FEED_POST_CATEGORY_MAP,
  detectPostCategory,
  type FeedPostCategoryId,
} from "@/lib/posts/post-categories";
import HomeComposeDialog from "@/components/jomvera/HomeComposeDialog";
import PostCard from "@/components/jomvera/PostCard";
import UserAvatar from "@/components/jomvera/UserAvatar";
import SuggestedCampusPanel from "@/components/jomvera/SuggestedCampusPanel";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import type { ActivePublicProfile } from "@/app/api/profiles/route";
import { MEDIA_CONFIG } from "@/lib/media-config";
import { SocialPost } from "@/lib/jomvera-social";
import { isPostExpired } from "@/lib/media/video-expiry-helpers";
import {
  mergeAuthenticatedProfile,
  socialStore,
  DEFAULT_SETTINGS,
} from "@/lib/jomvera-store";
import { performClientLogout } from "@/lib/auth/client-logout";
import {
  Flag,
  X,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogOut,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Cake,
} from "lucide-react";

const REPORT_REASONS = [
  "Spam or scam link",
  "Harassment or hate speech",
  "Misleading scholarship or job offer",
  "Inappropriate or explicit media",
  "Other policy violation",
];

const VERIFIED_CREATOR_BANNER_DISMISSED_KEY =
  "jomvera_verified_creator_banner_dismissed";
const CAMPUS_PROMPT_DISMISSED_KEY = "jomvera_campus_prompt_dismissed";
const WHATSAPP_PROMPT_DISMISSED_KEY = "jomvera_whatsapp_prompt_dismissed";
const DOB_PROMPT_DISMISSED_KEY = "jomvera_dob_prompt_dismissed";
const CAMPUS_PROMPT_OPTIONS = [
  "FUTA",
  "OAU",
  "UNILAG",
  "UI",
  "UNIBEN",
] as const;

const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

type FeedPostRow = {
  id: string;
  author_id: string;
  pillar: SocialPost["pillar"];
  content_type: SocialPost["contentType"];
  content: string;
  hashtags: string[] | null;
  mentions: string[] | null;
  media_items: SocialPost["media"] | null;
  likes_count: number;
  comments_count: number;
  reposts_count: number;
  shares_count: number;
  views_count?: number;
  created_at: string;
  deleted_at: string | null;
  expires_at?: string | null;
  expired_at?: string | null;
  storage_provider?: string | null;
  storage_path?: string | null;
  deletion_status?: SocialPost["deletionStatus"] | null;
  is_sponsored?: boolean;
  target_campus?: string | null;
  sponsor_meta?: Record<string, unknown> | null;
  comments?: Array<{
    id: string;
    content: string;
    likes_count?: number;
    parent_comment_id?: string | null;
    created_at: string;
    author?: {
      full_name?: string | null;
      handle?: string | null;
      avatar_url?: string | null;
    } | null;
  }>;
  author?: {
    full_name: string | null;
    handle: string | null;
    avatar_url: string | null;
    is_verified: boolean;
    subscription_tier?: string | null;
    campus: string | null;
    is_private: boolean;
  } | null;
};

function formatCommentTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso || "Just now";
  const ageSeconds = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (ageSeconds < 60) return "Just now";
  if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m`;
  if (ageSeconds < 86400) return `${Math.floor(ageSeconds / 3600)}h`;
  return `${Math.floor(ageSeconds / 86400)}d`;
}

function mapFeedPost(row: FeedPostRow): SocialPost {
  const ageSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.created_at).getTime()) / 1000)
  );
  const timestampLabel =
    ageSeconds < 3600
      ? `${Math.max(1, Math.floor(ageSeconds / 60))}m`
      : ageSeconds < 86400
      ? `${Math.floor(ageSeconds / 3600)}h`
      : `${Math.floor(ageSeconds / 86400)}d`;

  const rawMeta =
    row.sponsor_meta && typeof row.sponsor_meta === "object"
      ? row.sponsor_meta
      : null;
  const sponsorMeta =
    row.is_sponsored &&
    rawMeta &&
    typeof rawMeta.ctaLabel === "string" &&
    typeof rawMeta.ctaHref === "string"
      ? {
          campaignId:
            typeof rawMeta.campaignId === "string"
              ? rawMeta.campaignId
              : undefined,
          adFormat: (rawMeta.adFormat === "Promotional Video" ||
          rawMeta.adFormat === "Campus Campaign" ||
          rawMeta.adFormat === "Event Promotion"
            ? rawMeta.adFormat
            : "Sponsored Post") as
            | "Sponsored Post"
            | "Promotional Video"
            | "Campus Campaign"
            | "Event Promotion",
          ctaLabel: rawMeta.ctaLabel,
          ctaHref: rawMeta.ctaHref,
          destinationType: (rawMeta.destinationType === "website" ||
          rawMeta.destinationType === "whatsapp" ||
          rawMeta.destinationType === "contact"
            ? rawMeta.destinationType
            : undefined) as "website" | "whatsapp" | "contact" | undefined,
          durationDays:
            typeof rawMeta.durationDays === "number"
              ? rawMeta.durationDays
              : undefined,
          targetCampuses: Array.isArray(rawMeta.targetCampuses)
            ? rawMeta.targetCampuses.filter(
                (c): c is string => typeof c === "string"
              )
            : row.target_campus
              ? [row.target_campus]
              : [],
        }
      : undefined;

  return {
    id: row.id,
    authorId: row.author_id,
    authorName: row.author?.full_name || row.author?.handle || "Jomvera member",
    authorHandle: row.author?.handle || "member",
    authorAvatar: row.author?.avatar_url || "",
    authorBadge: row.author?.is_verified
      ? row.author.subscription_tier === "BUSINESS"
        ? "Business"
        : "Verified"
      : null,
    authorCampus: row.author?.campus || row.target_campus || undefined,
    isPrivateAuthor: row.author?.is_private,
    isSponsored: row.is_sponsored,
    sponsorMeta,
    pillar: row.pillar,
    contentType: row.content_type,
    caption: row.content,
    hashtags: (row.hashtags || []).filter(
      (tag) => !tag.startsWith("campus:") && !tag.startsWith("audience:")
    ),
    selectedCampuses: (row.hashtags || [])
      .filter((tag) => tag.startsWith("campus:"))
      .map((tag) => tag.slice("campus:".length).toUpperCase()),
    audience: (row.hashtags || []).some((tag) => tag.startsWith("campus:"))
      ? "selected_campuses"
      : (row.hashtags || []).includes("audience:followers")
        ? "followers"
        : "everyone",
    mentions: row.mentions || [],
    media: row.media_items || [],
    likesCount: row.likes_count || 0,
    commentsCount: row.comments_count || 0,
    repostsCount: row.reposts_count || 0,
    sharesCount: row.shares_count || 0,
    viewsCount: Number(row.views_count || 0),
    createdAtIso: row.created_at,
    timestampLabel,
    deletedAt: row.deleted_at,
    expiresAt: row.expires_at ?? null,
    expiredAt: row.expired_at ?? null,
    storageProvider: row.storage_provider ?? null,
    storagePath: row.storage_path ?? null,
    deletionStatus: row.deletion_status ?? "active",
    comments: Array.isArray(row.comments)
      ? row.comments.map((c) => ({
          id: c.id,
          authorName:
            c.author?.full_name || c.author?.handle || "Jomvera member",
          authorHandle: c.author?.handle || "member",
          authorAvatar: c.author?.avatar_url || "",
          content: c.content,
          createdAt: formatCommentTimestamp(c.created_at),
          likesCount: Number(c.likes_count || 0),
        }))
      : [],
  };
}

export default function HomeFeedPage() {
  const isClientReady = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot
  );
  const [feedTab, setFeedTab] = useState<"foryou" | "following" | "discover">(
    "foryou"
  );
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<
    "all" | FeedPostCategoryId
  >("all");
  const [composeInitialCategory, setComposeInitialCategory] =
    useState<FeedPostCategoryId>("knowledge");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>(() => socialStore.getPosts());
  const [likedIds, setLikedIds] = useState<string[]>(() =>
    socialStore.getLikedIds()
  );
  const [repostedIds, setRepostedIds] = useState<string[]>(() =>
    socialStore.getRepostedIds()
  );
  const [savedPostIds, setSavedPostIds] = useState<string[]>(() =>
    socialStore.getSavedPostIds()
  );
  const [hiddenIds, setHiddenIds] = useState<string[]>(() =>
    socialStore.getHiddenIds()
  );
  const [following, setFollowing] = useState<string[]>(() =>
    socialStore.getFollowing()
  );
  const [followingProfiles, setFollowingProfiles] = useState<
    Array<{
      handle: string;
      fullName: string;
      avatarUrl?: string;
      isVerified: boolean;
    }>
  >([]);
  const [settings, setSettings] = useState(() => socialStore.getSettings());
  const [unreadCount] = useState(
    () => socialStore.getNotifications().filter((n) => !n.isRead).length
  );
  const [remoteFeedLoaded, setRemoteFeedLoaded] = useState(false);
  const [serverPage, setServerPage] = useState(1);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [signedInProfileSynced, setSignedInProfileSynced] = useState(false);
  const [verifiedBannerDismissed, setVerifiedBannerDismissed] = useState(false);
  const [campusPromptDismissed, setCampusPromptDismissed] = useState(false);
  const [savingCampus, setSavingCampus] = useState<string | null>(null);
  const [whatsappPromptDismissed, setWhatsappPromptDismissed] = useState(false);
  const [whatsappInput, setWhatsappInput] = useState("");
  const [savingWhatsapp, setSavingWhatsapp] = useState(false);
  const [whatsappError, setWhatsappError] = useState("");
  const [dobPromptDismissed, setDobPromptDismissed] = useState(false);
  const [dobInput, setDobInput] = useState("");
  const [savingDob, setSavingDob] = useState(false);
  const [dobError, setDobError] = useState("");

  useEffect(() => {
    try {
      if (
        window.sessionStorage.getItem(VERIFIED_CREATOR_BANNER_DISMISSED_KEY) ===
        "1"
      ) {
        setVerifiedBannerDismissed(true);
      }
      if (window.sessionStorage.getItem(CAMPUS_PROMPT_DISMISSED_KEY) === "1") {
        setCampusPromptDismissed(true);
      }
      if (window.sessionStorage.getItem(WHATSAPP_PROMPT_DISMISSED_KEY) === "1") {
        setWhatsappPromptDismissed(true);
      }
      if (window.sessionStorage.getItem(DOB_PROMPT_DISMISSED_KEY) === "1") {
        setDobPromptDismissed(true);
      }
    } catch {
      // Ignore storage restrictions
    }
    const handleDismissSync = () => setVerifiedBannerDismissed(true);
    window.addEventListener(
      "jomvera:verified-banner-dismissed",
      handleDismissSync
    );
    return () => {
      window.removeEventListener(
        "jomvera:verified-banner-dismissed",
        handleDismissSync
      );
    };
  }, []);

  const handleDismissVerifiedBanner = () => {
    setVerifiedBannerDismissed(true);
    try {
      window.sessionStorage.setItem(
        VERIFIED_CREATOR_BANNER_DISMISSED_KEY,
        "1"
      );
    } catch {
      // Ignore storage restrictions
    }
    window.dispatchEvent(new CustomEvent("jomvera:verified-banner-dismissed"));
  };

  const handleDismissCampusPrompt = () => {
    setCampusPromptDismissed(true);
    try {
      window.sessionStorage.setItem(CAMPUS_PROMPT_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleDismissWhatsappPrompt = () => {
    setWhatsappPromptDismissed(true);
    try {
      window.sessionStorage.setItem(WHATSAPP_PROMPT_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleDismissDobPrompt = () => {
    setDobPromptDismissed(true);
    try {
      window.sessionStorage.setItem(DOB_PROMPT_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
  };

  const handleSaveDobFromPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDob) return;
    const trimmed = dobInput.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      setDobError("Please select a valid date of birth.");
      return;
    }
    setDobError("");
    setSavingDob(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date_of_birth: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDobError(
          data?.error || "Unable to save your date of birth right now."
        );
        return;
      }
      const savedDob =
        typeof data?.date_of_birth === "string" ? data.date_of_birth : trimmed;
      const nextSettings = { ...settings, dateOfBirth: savedDob };
      setSettings(nextSettings);
      socialStore.saveSettings(nextSettings);
      window.dispatchEvent(
        new CustomEvent("jomvera:profile-updated", {
          detail: { date_of_birth: savedDob },
        })
      );
      setDobPromptDismissed(true);
      try {
        window.sessionStorage.setItem(DOB_PROMPT_DISMISSED_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
      setPublishedToast("Date of birth saved to your Settings!");
      window.setTimeout(() => setPublishedToast(null), 3500);
    } catch {
      setDobError("Unable to save your date of birth. Please try again.");
    } finally {
      setSavingDob(false);
    }
  };

  const handleSaveWhatsappFromPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingWhatsapp) return;
    const trimmed = whatsappInput.trim();
    if (trimmed.length < 7 || trimmed.length > 24 || !/^[+()\d\s-]+$/.test(trimmed)) {
      setWhatsappError("Please enter a valid WhatsApp phone number.");
      return;
    }
    setWhatsappError("");
    setSavingWhatsapp(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setWhatsappError(
          data?.error || "Unable to save your WhatsApp contact right now."
        );
        return;
      }
      const savedPhone = typeof data?.phone === "string" ? data.phone : trimmed;
      const nextSettings = { ...settings, phone: savedPhone };
      setSettings(nextSettings);
      socialStore.saveSettings(nextSettings);
      window.dispatchEvent(
        new CustomEvent("jomvera:profile-updated", {
          detail: { phone: savedPhone },
        })
      );
      setWhatsappPromptDismissed(true);
      try {
        window.sessionStorage.setItem(WHATSAPP_PROMPT_DISMISSED_KEY, "1");
      } catch {
        // Ignore storage restrictions
      }
      setPublishedToast("WhatsApp contact saved privately to your Settings!");
      window.setTimeout(() => setPublishedToast(null), 3500);
    } catch {
      setWhatsappError("Unable to save your WhatsApp contact. Please try again.");
    } finally {
      setSavingWhatsapp(false);
    }
  };

  const handleSelectCampusFromPrompt = async (campusCode: string) => {
    if (savingCampus) return;
    setSavingCampus(campusCode);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campus: campusCode }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setPublishedToast(err?.error || "Unable to save campus right now.");
        window.setTimeout(() => setPublishedToast(null), 3000);
        return;
      }
      const nextSettings = { ...settings, campus: campusCode };
      setSettings(nextSettings);
      socialStore.saveSettings(nextSettings);
      window.dispatchEvent(
        new CustomEvent("jomvera:profile-updated", {
          detail: { campus: campusCode },
        })
      );
      setCampusPromptDismissed(true);
      setPublishedToast(`Campus saved: ${campusCode}`);
      window.setTimeout(() => setPublishedToast(null), 3000);
    } catch {
      setPublishedToast("Unable to save campus. Please try again.");
      window.setTimeout(() => setPublishedToast(null), 3000);
    } finally {
      setSavingCampus(null);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await performClientLogout();
  };
  const [activeProfiles, setActiveProfiles] = useState<ActivePublicProfile[]>(
    []
  );
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [profilesRefreshing, setProfilesRefreshing] = useState(false);
  const [pendingFollowHandles, setPendingFollowHandles] = useState<string[]>(
    []
  );
  const [composeOpen, setComposeOpen] = useState(false);
  const [publishedToast, setPublishedToast] = useState<string | null>(null);
  const [interactionToast, setInteractionToast] = useState<{
    message: string;
    href?: string;
    actionLabel?: string;
  } | null>(null);
  const interactionToastTimerRef = useRef<number | null>(null);

  const showInteractionToast = useCallback(
    (message: string, href?: string, actionLabel?: string) => {
      setInteractionToast({ message, href, actionLabel });
      if (interactionToastTimerRef.current) {
        window.clearTimeout(interactionToastTimerRef.current);
      }
      interactionToastTimerRef.current = window.setTimeout(() => {
        setInteractionToast(null);
      }, 3200);
    },
    []
  );
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handlePostPublished = (createdPost: SocialPost) => {
    setPosts((prev) => {
      const next = [createdPost, ...prev.filter((p) => p.id !== createdPost.id)];
      socialStore.savePosts(next);
      return next;
    });
    setFeedTab("foryou");
    setSearchQuery("");
    setPublishedToast("Your post is live on Jomvera!");
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setPublishedToast(null);
    }, 3500);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleRefreshProfiles = useCallback(async () => {
    setProfilesRefreshing(true);
    try {
      const res = await fetch("/api/profiles?limit=30", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json: { profiles?: ActivePublicProfile[] } = await res.json();
      if (Array.isArray(json.profiles)) {
        setActiveProfiles(json.profiles);
      }
    } catch {
      // Ignore quietly if offline
    } finally {
      setProfilesRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadActiveProfiles = async () => {
      try {
        const res = await fetch("/api/profiles?limit=30", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json: { profiles?: ActivePublicProfile[] } = await res.json();
        if (active && Array.isArray(json.profiles)) {
          setActiveProfiles(json.profiles);
        }
      } catch {
        // Ignore quietly if offline
      } finally {
        if (active) {
          setProfilesLoading(false);
        }
      }
    };
    void loadActiveProfiles();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadFeed = async () => {
      try {
        const response = await fetch(
          `/api/posts?page=1&limit=${MEDIA_CONFIG.feed.pageSize}`,
          { cache: "no-store" }
        );
        const result: {
          posts?: FeedPostRow[];
          likedPostIds?: string[];
          repostedPostIds?: string[];
          followingHandles?: string[];
          hasMore?: boolean;
          error?: string;
        } = await response.json();
        if (!response.ok || !result.posts) {
          throw new Error(result.error || "Unable to load the campus feed.");
        }
        if (!active) return;

        setPosts(result.posts.map(mapFeedPost));
        setLikedIds(result.likedPostIds || []);
        setRepostedIds(result.repostedPostIds || []);
        setFollowing(result.followingHandles || []);
        setServerHasMore(Boolean(result.hasMore));
        setRemoteFeedLoaded(true);
      } catch {
        // Keep local feed fallback quietly without top alert banners
      }
    };

    void loadFeed();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const syncProfile = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        if (response.status === 401) return;

        const result: {
          profile?: Parameters<typeof mergeAuthenticatedProfile>[1];
          error?: string;
        } = await response.json();

        if (!response.ok || !result.profile) {
          throw new Error(result.error || "Unable to load your profile.");
        }

        if (!active) return;

        const updatedSettings = mergeAuthenticatedProfile(
          socialStore.getSettings(),
          result.profile
        );
        socialStore.saveSettings(updatedSettings);
        setSettings(updatedSettings);
        setSignedInProfileSynced(true);

        // Sync real accepted Following list from Supabase so Following tab always reflects live follows
        const resolvedHandle = String(
          result.profile.handle || updatedSettings.currentUsername || ""
        )
          .trim()
          .toLowerCase();
        if (resolvedHandle && resolvedHandle !== "member") {
          const followRes = await fetch(
            `/api/profiles/${encodeURIComponent(resolvedHandle)}/connections?type=following`,
            { cache: "no-store" }
          ).catch(() => null);
          if (followRes && followRes.ok && active) {
            const followJson = await followRes.json().catch(() => null);
            const list = Array.isArray(followJson?.users)
              ? followJson.users
              : [];
            const mapped = list
              .map((u: Record<string, unknown>) => ({
                handle: String(u.handle || u.username || "")
                  .trim()
                  .toLowerCase(),
                fullName: String(
                  u.full_name || u.displayName || u.handle || u.username || ""
                ).trim(),
                avatarUrl:
                  typeof (u.avatar_url || u.avatarUrl) === "string"
                    ? String(u.avatar_url || u.avatarUrl)
                    : undefined,
                isVerified: Boolean(u.is_verified || u.isVerified),
              }))
              .filter((p: { handle: string }) => Boolean(p.handle));
            const remoteHandles = mapped.map(
              (p: { handle: string }) => p.handle
            );
            setFollowingProfiles(mapped);
            setFollowing(remoteHandles);
            socialStore.saveFollowing(remoteHandles);
          }
        }
      } catch {
        // Ignore transient profile sync errors on home feed
      }
    };

    void syncProfile();
    return () => {
      active = false;
    };
  }, []);

  // Pagination: strictly limit initial render to MEDIA_CONFIG.feed.pageSize
  const [visibleCount, setVisibleCount] = useState<number>(
    MEDIA_CONFIG.feed.pageSize
  );

  // Report Modal State
  const [reportingPost, setReportingPost] = useState<SocialPost | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportSuccess, setReportSuccess] = useState(false);

  const currentUsername =
    settings.currentUsername || DEFAULT_SETTINGS.currentUsername;

  const avatarByHandle = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of activeProfiles) {
      if (p.avatarUrl) {
        map.set(p.username.toLowerCase(), p.avatarUrl);
      }
    }
    return map;
  }, [activeProfiles]);

  const visiblePosts = useMemo(() => {
    return posts.filter((post) => {
      if (post.deletedAt) return false;
      if (isPostExpired(post)) return false;
      if (!post.isSponsored && post.contentType === "long_video") {
        return false;
      }
      if (hiddenIds.includes(post.id)) return false;
      if (settings.blockedUsernames.includes(post.authorHandle)) return false;

      const followingLowerSet = new Set(
        following.map((h) => h.trim().toLowerCase())
      );
      const authorLower = post.authorHandle.trim().toLowerCase();

      // Never expose private account posts to unauthorized viewers
      if (
        post.isPrivateAuthor &&
        authorLower !== currentUsername.toLowerCase() &&
        !followingLowerSet.has(authorLower)
      ) {
        return false;
      }

      if (feedTab === "following") {
        if (!followingLowerSet.has(authorLower)) {
          return false;
        }
      }

      if (activeCategoryFilter !== "all" && !post.isSponsored) {
        if (detectPostCategory(post).id !== activeCategoryFilter) {
          return false;
        }
      }

      const trimmedQuery = searchQuery.trim().toLowerCase();
      if (trimmedQuery) {
        const matchesCaption = post.caption.toLowerCase().includes(trimmedQuery);
        const matchesAuthor =
          post.authorName.toLowerCase().includes(trimmedQuery) ||
          post.authorHandle.toLowerCase().includes(trimmedQuery) ||
          `@${post.authorHandle}`.toLowerCase().includes(trimmedQuery);
        const matchesCampus = (post.authorCampus || "")
          .toLowerCase()
          .includes(trimmedQuery);
        const matchesHashtag = post.hashtags.some((tag) =>
          tag.toLowerCase().includes(trimmedQuery)
        );
        if (
          !matchesCaption &&
          !matchesAuthor &&
          !matchesCampus &&
          !matchesHashtag
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    posts,
    hiddenIds,
    settings.blockedUsernames,
    currentUsername,
    following,
    feedTab,
    activeCategoryFilter,
    searchQuery,
  ]);

  const paginatedPosts = useMemo(
    () => visiblePosts.slice(0, visibleCount),
    [visiblePosts, visibleCount]
  );

  const hasMore = remoteFeedLoaded
    ? serverHasMore
    : visiblePosts.length > visibleCount;

  const handleLoadMore = async () => {
    if (!remoteFeedLoaded) {
      setVisibleCount((previous) => previous + MEDIA_CONFIG.feed.pageSize);
      return;
    }

    setLoadingMore(true);
    try {
      const nextPage = serverPage + 1;
      const response = await fetch(
        `/api/posts?page=${nextPage}&limit=${MEDIA_CONFIG.feed.pageSize}`,
        { cache: "no-store" }
      );
      const result: {
        posts?: FeedPostRow[];
        hasMore?: boolean;
        error?: string;
      } = await response.json();
      if (!response.ok || !result.posts) {
        throw new Error(result.error || "Unable to load more posts.");
      }

      setPosts((previous) => [
        ...previous,
        ...result.posts!.map(mapFeedPost).filter(
          (post) => !previous.some((existing) => existing.id === post.id)
        ),
      ]);
      setServerPage(nextPage);
      setServerHasMore(Boolean(result.hasMore));
      setVisibleCount((previous) => previous + MEDIA_CONFIG.feed.pageSize);
    } catch {
      // Ignore load-more errors silently
    } finally {
      setLoadingMore(false);
    }
  };

  const suggestedCampusPeople = useMemo(() => {
    const blocked = new Set(
      settings.blockedUsernames.map((b) => b.toLowerCase())
    );
    return [...activeProfiles]
      .filter(
        (person) =>
          !person.isCurrentUser &&
          person.username.toLowerCase() !== currentUsername.toLowerCase() &&
          !blocked.has(person.username.toLowerCase())
      )
      .sort((a, b) => {
        if (b.followersCount !== a.followersCount) {
          return b.followersCount - a.followersCount;
        }
        const tieA = (a.isVerified ? 2 : 0) + (a.avatarUrl ? 1 : 0);
        const tieB = (b.isVerified ? 2 : 0) + (b.avatarUrl ? 1 : 0);
        return tieB - tieA;
      });
  }, [activeProfiles, currentUsername, settings.blockedUsernames]);

  const saveInteraction = async (
    postId: string,
    action: "like" | "repost" | "comment",
    values: { enabled?: boolean; content?: string }
  ) => {
    const response = await fetch(
      `/api/posts/${encodeURIComponent(postId)}/interactions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...values }),
      }
    );
    const result: {
      likesCount?: number;
      repostsCount?: number;
      comment?: {
        id: string;
        content: string;
        created_at: string;
        author?: {
          full_name: string | null;
          handle: string | null;
          avatar_url: string | null;
        } | null;
      };
      error?: string;
    } = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Unable to update post.");
    }
    return result;
  };

  const handleToggleLike = (postId: string) => {
    const isLiking = !likedIds.includes(postId);
    const nextLikedIds = isLiking
      ? Array.from(new Set([...likedIds, postId]))
      : likedIds.filter((id) => id !== postId);
    setLikedIds(nextLikedIds);
    socialStore.saveLikedIds(nextLikedIds);
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              likesCount: Math.max(0, post.likesCount + (isLiking ? 1 : -1)),
            }
          : post
      )
    );

    const likesTabHref =
      currentUsername && currentUsername !== "member"
        ? `/${encodeURIComponent(currentUsername.toLowerCase())}/profile?tab=likes`
        : undefined;

    showInteractionToast(
      isLiking
        ? "Liked! Added to your Profile Likes"
        : "Removed from your Likes",
      isLiking ? likesTabHref : undefined,
      isLiking && likesTabHref ? "View" : undefined
    );

    if (!remoteFeedLoaded) {
      return;
    }

    void saveInteraction(postId, "like", { enabled: isLiking })
      .then((res: { likesCount?: number }) => {
        if (typeof res?.likesCount === "number") {
          const exact = res.likesCount;
          setPosts((prev) =>
            prev.map((post) =>
              post.id === postId ? { ...post, likesCount: exact } : post
            )
          );
        }
      })
      .catch(() => {
        setLikedIds((prev) =>
          isLiking ? prev.filter((id) => id !== postId) : [...prev, postId]
        );
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  likesCount: Math.max(
                    0,
                    post.likesCount + (isLiking ? -1 : 1)
                  ),
                }
              : post
          )
        );
        showInteractionToast("Sign in to save likes to your profile.");
      });
  };

  const handleToggleRepost = (postId: string) => {
    const isReposting = !repostedIds.includes(postId);
    const nextRepostedIds = isReposting
      ? Array.from(new Set([...repostedIds, postId]))
      : repostedIds.filter((id) => id !== postId);
    setRepostedIds(nextRepostedIds);
    socialStore.saveRepostedIds(nextRepostedIds);
    setPosts((prev) =>
      prev.map((post) =>
        post.id === postId
          ? {
              ...post,
              repostsCount: Math.max(
                0,
                post.repostsCount + (isReposting ? 1 : -1)
              ),
            }
          : post
      )
    );

    const repostsTabHref =
      currentUsername && currentUsername !== "member"
        ? `/${encodeURIComponent(currentUsername.toLowerCase())}/profile?tab=reposts`
        : undefined;

    showInteractionToast(
      isReposting
        ? "Reposted! Added to your Profile Reposts"
        : "Removed from your Reposts",
      isReposting ? repostsTabHref : undefined,
      isReposting && repostsTabHref ? "View" : undefined
    );

    if (!remoteFeedLoaded) {
      return;
    }

    void saveInteraction(postId, "repost", { enabled: isReposting })
      .then((res: { repostsCount?: number }) => {
        if (typeof res?.repostsCount === "number") {
          const exact = res.repostsCount;
          setPosts((prev) =>
            prev.map((post) =>
              post.id === postId ? { ...post, repostsCount: exact } : post
            )
          );
        }
      })
      .catch(() => {
        setRepostedIds((prev) =>
          isReposting ? prev.filter((id) => id !== postId) : [...prev, postId]
        );
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  repostsCount: Math.max(
                    0,
                    post.repostsCount + (isReposting ? -1 : 1)
                  ),
                }
              : post
          )
        );
        showInteractionToast("Sign in to repost to your profile.");
      });
  };

  const handleToggleSave = (postId: string) => {
    const wasSaved = savedPostIds.includes(postId);
    setSavedPostIds((prev) => {
      const next = prev.includes(postId)
        ? prev.filter((id) => id !== postId)
        : [...prev, postId];
      socialStore.saveSavedPostIds(next);
      return next;
    });
    showInteractionToast(
      wasSaved ? "Removed from Saved." : "Saved to your profile."
    );
  };

  const handleToggleFollow = (handle: string) => {
    const handleLower = handle.toLowerCase();
    if (pendingFollowHandles.includes(handleLower)) return;

    const isFollowing = following.some((h) => h.toLowerCase() === handleLower);
    setFollowing((prev) => {
      const next = isFollowing
        ? prev.filter((h) => h.toLowerCase() !== handleLower)
        : [...prev.filter((h) => h.toLowerCase() !== handleLower), handle];
      if (!remoteFeedLoaded) socialStore.saveFollowing(next);
      return next;
    });

    if (remoteFeedLoaded) {
      setPendingFollowHandles((prev) => [...prev, handleLower]);
      void (async () => {
        try {
          const response = await fetch("/api/follows", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: handle, enabled: !isFollowing }),
          });
          const result: {
            error?: string;
            following?: boolean;
            followersCount?: number;
          } = await response.json();
          if (!response.ok) {
            throw new Error(result.error || "Unable to update follow.");
          }
          if (typeof result.followersCount === "number") {
            const nextCount = result.followersCount;
            const nextFollowing = Boolean(result.following);
            setActiveProfiles((prev) =>
              prev.map((p) =>
                p.username.toLowerCase() === handleLower
                  ? {
                      ...p,
                      followersCount: nextCount,
                      isFollowing: nextFollowing,
                    }
                  : p
              )
            );
          }
        } catch {
          setFollowing((prev) =>
            isFollowing
              ? [...prev.filter((h) => h.toLowerCase() !== handleLower), handle]
              : prev.filter((item) => item.toLowerCase() !== handleLower)
          );
        } finally {
          setPendingFollowHandles((prev) =>
            prev.filter((h) => h !== handleLower)
          );
        }
      })();
    }
  };

  const handleAddComment = async (postId: string, content: string) => {
    if (remoteFeedLoaded) {
      try {
        const result = await saveInteraction(postId, "comment", { content });
        if (!result.comment) {
          throw new Error("The comment was not saved.");
        }
        const author = result.comment.author;
        const comment = {
          id: result.comment.id,
          authorName: author?.full_name || author?.handle || settings.displayName,
          authorHandle: author?.handle || currentUsername,
          authorAvatar: author?.avatar_url || settings.avatarUrl || "",
          content: result.comment.content,
          createdAt: "Just now",
          likesCount: 0,
        };
        setPosts((prev) =>
          prev.map((post) =>
            post.id === postId
              ? {
                  ...post,
                  commentsCount: Math.max(
                    post.commentsCount + 1,
                    post.comments.length + 1
                  ),
                  comments: post.comments.some((c) => c.id === comment.id)
                    ? post.comments
                    : [...post.comments, comment],
                }
              : post
          )
        );
      } catch {
        // Ignore comment submission error silently
      }
      return;
    }

    setPosts((prev) => {
      const next = prev.map((post) => {
        if (post.id !== postId) return post;
        const newComment = {
          id: `c-${Date.now()}`,
          authorName: settings.displayName,
          authorHandle: currentUsername,
          authorAvatar: settings.avatarUrl || "",
          content,
          createdAt: "Just now",
        };
        return {
          ...post,
          commentsCount: post.commentsCount + 1,
          comments: [...post.comments, newComment],
        };
      });
      socialStore.savePosts(next);
      return next;
    });
  };

  const handleHidePost = (postId: string) => {
    setHiddenIds((prev) => {
      const next = [...prev, postId];
      socialStore.saveHiddenIds(next);
      return next;
    });
  };

  const handleDeletePost = (postId: string) => {
    const deletedPost = posts.find((post) => post.id === postId);
    setPosts((prev) => {
      const next = prev.filter((p) => p.id !== postId);
      if (!remoteFeedLoaded) socialStore.savePosts(next);
      return next;
    });

    if (remoteFeedLoaded) {
      void (async () => {
        try {
          const response = await fetch(
            `/api/posts?id=${encodeURIComponent(postId)}`,
            { method: "DELETE" }
          );
          const result: { error?: string } = await response.json();
          if (!response.ok) {
            throw new Error(result.error || "Unable to delete post.");
          }
        } catch {
          if (deletedPost) {
            setPosts((prev) => [deletedPost, ...prev]);
          }
        }
      })();
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingPost || reportSubmitting) return;

    setReportError("");
    setReportSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "post",
          targetId: reportingPost.id,
          reason: reportReason,
          details: reportDetails.trim() || undefined,
        }),
      });
      const json: { error?: string } = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Unable to submit report.");
      }

      setReportSuccess(true);
      setReportDetails("");
      window.setTimeout(() => {
        setReportingPost(null);
        setReportSuccess(false);
      }, 1400);
    } catch (err: unknown) {
      setReportError(
        err instanceof Error ? err.message : "Unable to submit report."
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  const handleToggleFollowQuick = handleToggleFollow;
  void handleToggleFollowQuick;

  if (!isClientReady) {
    return (
      <AppShell currentUsername="member" unreadNotifications={0}>
        <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
          <div className="h-16 animate-pulse rounded-2xl bg-neutral-100" />
          <div className="h-40 animate-pulse rounded-3xl bg-neutral-100" />
          <div className="h-64 animate-pulse rounded-3xl bg-neutral-100" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      unreadNotifications={unreadCount}
      currentUsername={currentUsername}
    >
      {feedTab !== "discover" && (
        <button
          type="button"
          onClick={() => setComposeOpen(true)}
          aria-label="Create post"
          title="Create post"
          className="fixed bottom-24 right-4 z-20 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950 shadow-xl shadow-neutral-950/20 ring-2 ring-white/80 transition hover:scale-105 hover:bg-[#eab00a] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:right-6 sm:h-13 sm:w-auto sm:gap-2 sm:px-5 lg:bottom-8 lg:right-8"
        >
          <Plus aria-hidden="true" className="h-6 w-6 stroke-[2.6]" />
          <span className="hidden text-sm font-black tracking-tight sm:inline">
            Post
          </span>
        </button>
      )}

      {publishedToast && (
        <div
          role="status"
          className="fixed left-1/2 top-16 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#FCBC0C]/40 bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white shadow-2xl lg:top-5"
        >
          <CheckCircle2 className="h-4 w-4 text-[#FCBC0C]" />
          <span>{publishedToast}</span>
        </div>
      )}

      {interactionToast && !publishedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2.5 rounded-full border border-[#FCBC0C]/45 bg-neutral-950/95 px-4 py-2 text-xs font-extrabold text-white shadow-2xl backdrop-blur-md lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FCBC0C]" />
          <span className="truncate">{interactionToast.message}</span>
          {interactionToast.href && interactionToast.actionLabel && (
            <Link
              href={interactionToast.href}
              className="shrink-0 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[11px] font-black text-neutral-950 transition hover:bg-[#eab00a]"
            >
              {interactionToast.actionLabel}
            </Link>
          )}
        </div>
      )}

      <HomeComposeDialog
        key={`${composeInitialCategory}-${composeOpen ? "open" : "closed"}`}
        isOpen={composeOpen}
        onClose={() => setComposeOpen(false)}
        settings={settings}
        currentUsername={currentUsername}
        initialCategory={composeInitialCategory}
        onPostPublished={handlePostPublished}
      />
      {/* Segmented Workspace Switcher (distinct from Twitter underline tabs) */}
      <div className="sticky top-12 z-20 border-b border-neutral-200/80 bg-[#FAFAF8]/95 px-3 py-2.5 backdrop-blur-md sm:px-5 lg:top-0">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2.5">
          <div className="inline-grid flex-1 grid-cols-3 gap-1 rounded-2xl border border-neutral-200 bg-white p-1 shadow-2xs sm:max-w-md">
            <button
              type="button"
              onClick={() => {
                setFeedTab("foryou");
                setVisibleCount(MEDIA_CONFIG.feed.pageSize);
              }}
              className={`cursor-pointer rounded-xl py-2 text-xs font-black tracking-tight transition sm:text-[13px] ${
                feedTab === "foryou"
                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
              }`}
            >
              Feed
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedTab("following");
                setVisibleCount(MEDIA_CONFIG.feed.pageSize);
              }}
              className={`cursor-pointer rounded-xl py-2 text-xs font-black tracking-tight transition sm:text-[13px] ${
                feedTab === "following"
                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
              }`}
            >
              Following
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedTab("discover");
                setSearchOpen(false);
                setSearchQuery("");
              }}
              className={`cursor-pointer rounded-xl py-2 text-xs font-black tracking-tight transition sm:text-[13px] ${
                feedTab === "discover"
                  ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
              }`}
            >
              Discover
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle variant="compact" />
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    window.setTimeout(() => searchInputRef.current?.focus(), 40);
                  } else {
                    setSearchQuery("");
                  }
                  return next;
                });
              }}
              aria-expanded={searchOpen}
              aria-label={searchOpen ? "Close search" : "Search Jomvera"}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-extrabold transition sm:px-3.5 ${
                searchOpen || searchQuery.trim()
                  ? "border-neutral-950 bg-neutral-950 text-white"
                  : "border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-neutral-400 hover:bg-white hover:text-neutral-950"
              }`}
            >
              {searchOpen ? (
                <X className="h-4 w-4 shrink-0" />
              ) : (
                <Search className="h-4 w-4 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {searchOpen ? "Close" : "Search"}
              </span>
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              aria-label={loggingOut ? "Logging out..." : "Log out"}
              title={loggingOut ? "Logging out..." : "Log out"}
              className="hidden md:inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-900 bg-neutral-950 px-3.5 text-xs font-extrabold text-[#FCBC0C] shadow-xs transition hover:border-[#FCBC0C] hover:bg-[#FCBC0C] hover:text-neutral-950 active:scale-95 disabled:pointer-events-none disabled:opacity-60"
            >
              {loggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>{loggingOut ? "Logging out..." : "Log out"}</span>
            </button>
          </div>
        </div>

        {searchOpen && feedTab !== "discover" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
            }}
            className="border-t border-neutral-100 bg-[#FAFAF8]/95 px-3 py-2.5 sm:px-4"
          >
            <div className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 shadow-2xs focus-within:border-neutral-950">
              <Search className="h-4 w-4 shrink-0 text-neutral-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(MEDIA_CONFIG.feed.pageSize);
                }}
                placeholder="Search posts, @people, #hashtags, or campus..."
                className="min-w-0 flex-1 bg-transparent py-1 text-xs text-neutral-950 outline-none placeholder:text-neutral-400 sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="rounded-full p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {feedTab === "discover" ? (
        <DiscoverBusinessesContent embedded />
      ) : (
        <>
      {/* Value-First Campus Commons Share Hub (beyond Twitter/IG/FB feeds) */}
      <div className="mx-auto max-w-6xl px-3 pt-3 sm:px-5">
        <div className="rounded-3xl border border-amber-200/80 bg-gradient-to-br from-amber-50/75 via-white to-[#FAFAF8] p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#A36D00]">
                Campus Commons · Connect · Collaborate · Grow
              </p>
              <p className="mt-0.5 text-sm font-black tracking-tight text-neutral-950">
                Share projects, opportunities, knowledge &amp; wins
              </p>
              <p className="text-[11px] font-medium text-neutral-500">
                A structured space to build together across universities — not
                just another meme feed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setComposeInitialCategory("collaboration");
                setComposeOpen(true);
              }}
              className="shrink-0 cursor-pointer rounded-full bg-neutral-950 px-3.5 py-2 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
            >
              Contribute
            </button>
          </div>
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: "opportunity", label: "🎓 Share Opportunity" },
                { id: "project", label: "🚀 Showcase Project" },
                { id: "collaboration", label: "🤝 Find Collaborator" },
                { id: "knowledge", label: "💡 Share Knowledge" },
                { id: "achievement", label: "🏆 Celebrate a Win" },
              ] as const
            ).map((action) => (
              <button
                key={action.id}
                type="button"
                onClick={() => {
                  setComposeInitialCategory(action.id);
                  setComposeOpen(true);
                }}
                className="shrink-0 cursor-pointer rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1.5 text-[11px] font-bold text-neutral-800 transition hover:border-[#FCBC0C] hover:bg-amber-50"
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Purposeful Feed Category Filter Strip */}
      <div className="mx-auto max-w-6xl px-3 pt-2.5 pb-1 sm:px-5">
        <div
          role="group"
          aria-label="Filter feed by category"
          className="flex gap-1.5 overflow-x-auto pb-1"
        >
          <button
            type="button"
            aria-pressed={activeCategoryFilter === "all"}
            onClick={() => {
              setActiveCategoryFilter("all");
              setVisibleCount(MEDIA_CONFIG.feed.pageSize);
            }}
            className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
              activeCategoryFilter === "all"
                ? "bg-neutral-950 text-[#FCBC0C]"
                : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C]"
            }`}
          >
            All Posts
          </button>
          {FEED_POST_CATEGORIES.map((cat) => {
            const active = activeCategoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveCategoryFilter(cat.id);
                  setVisibleCount(MEDIA_CONFIG.feed.pageSize);
                }}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                  active
                    ? "bg-[#FCBC0C] text-neutral-950 shadow-2xs"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C] hover:bg-amber-50"
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal "Peers & Builders to Connect With" Strip (replaces Twitter right sidebar) */}
      {suggestedCampusPeople.length > 0 && (
        <div className="mx-auto max-w-6xl px-3 pt-2.5 sm:px-5">
          <div className="rounded-2xl border border-neutral-200/80 bg-white p-3 shadow-2xs">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-700">
                Peers &amp; Builders Across Campuses
              </p>
              <button
                type="button"
                disabled={profilesRefreshing}
                onClick={() => void handleRefreshProfiles()}
                className="cursor-pointer rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-0.5 text-[10px] font-extrabold text-neutral-700 hover:border-[#FCBC0C] disabled:opacity-50"
              >
                {profilesRefreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {suggestedCampusPeople.slice(0, 8).map((person) => {
                const isFollowingPerson = following.some(
                  (h) => h.toLowerCase() === person.username.toLowerCase()
                );
                const isPending = pendingFollowHandles.includes(
                  person.username.toLowerCase()
                );
                return (
                  <div
                    key={person.username}
                    className="flex w-44 shrink-0 items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#FAFAF8] p-2"
                  >
                    <Link
                      href={`/${encodeURIComponent(person.username)}/profile`}
                      className="flex min-w-0 items-center gap-2"
                    >
                      <UserAvatar
                        src={person.avatarUrl}
                        name={person.displayName || person.username}
                        handle={person.username}
                        className="h-8 w-8 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-black text-neutral-950">
                          {person.displayName || person.username}
                        </p>
                        <p className="truncate text-[10px] font-semibold text-neutral-500">
                          {person.campus || `@${person.username}`}
                        </p>
                      </div>
                    </Link>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleFollow(person.username)}
                      className={`shrink-0 cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                        isFollowingPerson
                          ? "border border-neutral-300 bg-white text-neutral-700"
                          : "bg-neutral-950 text-[#FCBC0C] hover:bg-neutral-800"
                      }`}
                    >
                      {isFollowingPerson ? "Connected" : "Connect"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Optional One-Tap Campus Prompt (for users with no campus saved yet, dismissible with X) */}
      {signedInProfileSynced &&
        !settings.campus?.trim() &&
        !campusPromptDismissed && (
          <div className="px-3 pt-3 sm:px-4">
            <div className="relative rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs">
              <div className="pr-7">
                <p className="text-xs font-extrabold text-neutral-950">
                  What campus are you in?{" "}
                  <span className="font-semibold text-neutral-400">
                    (Optional)
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Pick your university to personalize your feed. You can skip
                  this anytime.
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {CAMPUS_PROMPT_OPTIONS.map((campusCode) => (
                  <button
                    key={campusCode}
                    type="button"
                    disabled={savingCampus !== null}
                    onClick={() => void handleSelectCampusFromPrompt(campusCode)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-950 transition hover:bg-[#FCBC0C] disabled:opacity-60"
                  >
                    {savingCampus === campusCode ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : null}
                    <span>{campusCode}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleDismissCampusPrompt}
                aria-label="Close campus prompt"
                title="Skip"
                className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Become a Verified Creator Banner (always shows on sign-in for unverified users, dismissible with X) */}
      {signedInProfileSynced &&
        !settings.isVerified &&
        !verifiedBannerDismissed && (
          <div className="px-3 pt-3 sm:px-4">
            <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/75 p-4 shadow-2xs">
              <div className="min-w-0 flex-1 pr-7">
                <p className="text-xs font-extrabold text-neutral-950">
                  Become a Verified Creator
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
                  Get verified with the Yellow badge, get more followers, and
                  become a creator on Jomvera with Creator Pro (₦1,500/mo).
                </p>
              </div>
              <Link
                href="/subscriptions"
                className="shrink-0 rounded-full bg-neutral-950 px-4 py-2 text-[11px] font-bold text-white transition hover:bg-neutral-800"
              >
                Get Verified
              </Link>
              <button
                type="button"
                onClick={handleDismissVerifiedBanner}
                aria-label="Close verified creator banner"
                title="Dismiss"
                className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-amber-200/80 bg-white/90 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Your Network Strip (shown inside the Following tab) */}
      {feedTab === "following" && (
        <div className="border-b border-neutral-200/80 bg-white px-3 py-3 sm:px-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-950">
                Your Network ({followingProfiles.length})
              </p>
              <p className="text-[11px] font-medium text-neutral-500">
                Projects, opportunities, collaborations &amp; insights from
                students, builders, and businesses you connect with.
              </p>
            </div>
          </div>
          {followingProfiles.length > 0 && (
            <div className="mt-2.5 flex gap-3 overflow-x-auto pb-1">
              {followingProfiles.map((person) => (
                <Link
                  key={person.handle}
                  href={`/${encodeURIComponent(person.handle)}/profile`}
                  className="flex w-16 shrink-0 flex-col items-center gap-1 text-center transition hover:opacity-85"
                >
                  <UserAvatar
                    src={person.avatarUrl}
                    name={person.fullName || person.handle}
                    handle={person.handle}
                    className="h-12 w-12 ring-2 ring-[#FCBC0C]/60"
                  />
                  <span className="w-full truncate text-[10.5px] font-bold text-neutral-800">
                    {person.fullName.split(" ")[0] || person.handle}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Feed Stream */}
      {paginatedPosts.length === 0 ? (
        <div className="bg-white p-12 text-center">
          <p className="text-base font-extrabold text-neutral-950">
            {searchQuery.trim()
              ? `No posts in your feed match "${searchQuery.trim()}".`
              : activeCategoryFilter !== "all"
                ? `No ${FEED_POST_CATEGORY_MAP.get(activeCategoryFilter)?.label || "category"} posts yet.`
                : "No posts to show here yet."}
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            {searchQuery.trim()
              ? "Try a different keyword or clear the search filter."
              : activeCategoryFilter !== "all"
                ? "Start the conversation and share something valuable with students across Africa."
                : feedTab === "following"
                  ? "Connect with students, builders, and businesses to see their projects, opportunities, and insights here."
                  : "Be the first to share an opportunity, project, or insight."}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {searchQuery.trim() ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="rounded-full bg-[#FCBC0C] px-5 py-2 text-xs font-extrabold text-neutral-950"
              >
                Clear search
              </button>
            ) : activeCategoryFilter !== "all" ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setComposeInitialCategory(activeCategoryFilter);
                    setComposeOpen(true);
                  }}
                  className="cursor-pointer rounded-full bg-neutral-950 px-5 py-2 text-xs font-extrabold text-[#FCBC0C]"
                >
                  Share first{" "}
                  {FEED_POST_CATEGORY_MAP.get(activeCategoryFilter)?.shortLabel}{" "}
                  post
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCategoryFilter("all")}
                  className="cursor-pointer rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-neutral-700"
                >
                  Show all posts
                </button>
              </>
            ) : (
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2 text-xs font-extrabold text-neutral-950"
              >
                <span>Open Discover</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-6xl px-3 py-4 sm:px-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {paginatedPosts.map((post) => {
            const handleLower = post.authorHandle.toLowerCase();
            const isOwnPost = handleLower === currentUsername.toLowerCase();
            const liveProfileAvatar = avatarByHandle.get(handleLower);
            const resolvedAvatar =
              post.authorAvatar ||
              liveProfileAvatar ||
              (isOwnPost ? settings.avatarUrl || "" : "");
            const resolvedPost =
              resolvedAvatar !== post.authorAvatar
                ? { ...post, authorAvatar: resolvedAvatar }
                : post;
            return (
              <PostCard
                key={post.id}
                post={resolvedPost}
                isLiked={likedIds.includes(post.id)}
                isReposted={repostedIds.includes(post.id)}
                isSaved={savedPostIds.includes(post.id)}
                isFollowing={following.some(
                  (h) => h.toLowerCase() === handleLower
                )}
                isOwner={isOwnPost}
                onToggleLike={handleToggleLike}
                onToggleRepost={handleToggleRepost}
                onToggleSave={handleToggleSave}
                onToggleFollow={handleToggleFollow}
                onAddComment={handleAddComment}
                onHidePost={handleHidePost}
                onReportPost={(target) => {
                  setReportError("");
                  setReportDetails("");
                  setReportSuccess(false);
                  setReportingPost(target);
                }}
                onDeletePost={handleDeletePost}
              />
            );
          })}

          {/* Explicit Pagination Control */}
          <div className="rounded-3xl border border-neutral-200/80 bg-white px-4 py-5 text-center shadow-2xs lg:col-span-2">
            {hasMore ? (
              <button
                type="button"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="rounded-full border border-neutral-300 bg-[#FAFAF8] px-6 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950"
              >
                {loadingMore
                  ? "Loading..."
                  : remoteFeedLoaded
                  ? "Load more contributions"
                  : `Load more (${visiblePosts.length - visibleCount} remaining)`}
              </button>
            ) : (
              <p className="text-xs font-semibold text-neutral-400">
                You&apos;re all caught up ({paginatedPosts.length} contributions loaded).
              </p>
            )}
          </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* Add WhatsApp Contact Pop-Up Card (for existing users without a saved phone) */}
      {signedInProfileSynced &&
        !settings.phone?.trim() &&
        !whatsappPromptDismissed && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsapp-contact-prompt-title"
          >
            <div
              className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C]/20 text-neutral-950">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                      Action Needed
                    </p>
                    <h3
                      id="whatsapp-contact-prompt-title"
                      className="text-base font-extrabold text-neutral-950"
                    >
                      Add Your WhatsApp Contact
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDismissWhatsappPrompt}
                  aria-label="Close WhatsApp contact prompt"
                  className="rounded-full bg-neutral-100 p-1.5 text-neutral-500 transition hover:bg-neutral-200 hover:text-neutral-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                Please add your WhatsApp phone number — this is{" "}
                <span className="font-bold text-neutral-900">very important</span>{" "}
                for keeping your Jomvera account reachable for critical updates.
              </p>

              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 text-[11px] font-semibold text-emerald-900">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                  Strictly private — your WhatsApp number will never appear on
                  your public profile page. You can view or edit it anytime in
                  Settings.
                </span>
              </div>

              <form
                onSubmit={(e) => void handleSaveWhatsappFromPrompt(e)}
                className="mt-4 space-y-3"
              >
                <div>
                  <label
                    htmlFor="whatsapp-prompt-input"
                    className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700"
                  >
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="whatsapp-prompt-input"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={whatsappInput}
                      onChange={(e) => {
                        setWhatsappInput(e.target.value);
                        if (whatsappError) setWhatsappError("");
                      }}
                      placeholder="WhatsApp"
                      className="w-full rounded-xl border border-neutral-300 bg-[#FAFAF8] py-2.5 pl-10 pr-3.5 text-sm font-semibold text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>

                {whatsappError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800"
                  >
                    {whatsappError}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingWhatsapp}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#e8ac09] disabled:opacity-60"
                  >
                    {savingWhatsapp ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save WhatsApp Number</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissWhatsappPrompt}
                    className="cursor-pointer rounded-full border border-neutral-200 px-4 py-2.5 text-xs font-bold text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-900"
                  >
                    Later
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* Add Date of Birth Pop-Up Card (for new & existing users without a saved DOB) */}
      {signedInProfileSynced &&
        Boolean(settings.phone?.trim() || whatsappPromptDismissed) &&
        !settings.dateOfBirth?.trim() &&
        !dobPromptDismissed && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dob-prompt-title"
          >
            <div
              className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C]/20 text-neutral-950">
                    <Cake className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">
                      Complete Your Profile
                    </p>
                    <h3
                      id="dob-prompt-title"
                      className="text-base font-extrabold text-neutral-950"
                    >
                      Add Your Date of Birth
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDismissDobPrompt}
                  aria-label="Close date of birth prompt"
                  className="rounded-full bg-neutral-100 p-1.5 text-neutral-500 transition hover:bg-neutral-200 hover:text-neutral-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                Add your date of birth so it&apos;s saved securely in your{" "}
                <span className="font-bold text-neutral-900">Settings</span>.
              </p>

              <div className="mt-3 flex items-start gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-3 py-2.5 text-[11px] font-semibold text-emerald-900">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>
                  Strictly private — your date of birth will never appear on
                  your public profile page. Only visible in your Settings.
                </span>
              </div>

              <form
                onSubmit={(e) => void handleSaveDobFromPrompt(e)}
                className="mt-4 space-y-3"
              >
                <div>
                  <label
                    htmlFor="dob-prompt-input"
                    className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-neutral-700"
                  >
                    Date of Birth
                  </label>
                  <input
                    id="dob-prompt-input"
                    type="date"
                    required
                    value={dobInput}
                    onChange={(e) => {
                      setDobInput(e.target.value);
                      if (dobError) setDobError("");
                    }}
                    className="w-full rounded-xl border border-neutral-300 bg-[#FAFAF8] px-3.5 py-2.5 text-sm font-semibold text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                  />
                </div>

                {dobError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800"
                  >
                    {dobError}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingDob}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#e8ac09] disabled:opacity-60"
                  >
                    {savingDob ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Date of Birth</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissDobPrompt}
                    className="cursor-pointer rounded-full border border-neutral-200 px-4 py-2.5 text-xs font-bold text-neutral-600 transition hover:border-neutral-400 hover:text-neutral-900"
                  >
                    Later
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* Report Content Modal */}
      {reportingPost && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
          onClick={() => setReportingPost(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                <Flag className="h-4 w-4 text-rose-600" />
                <span>Report Post</span>
              </h3>
              <button
                type="button"
                onClick={() => setReportingPost(null)}
                className="rounded-full bg-neutral-100 p-1.5 text-neutral-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reportSuccess ? (
              <div className="mt-5 rounded-2xl bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600" />
                <p className="mt-2 text-sm font-bold text-emerald-950">
                  Report submitted for review
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => void handleSubmitReport(e)}
                className="mt-4 space-y-3"
              >
                <p className="text-xs text-neutral-500">
                  Tell our moderation team why @{reportingPost.authorHandle}
                  &apos;s post violates guidelines:
                </p>

                {reportError && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800"
                  >
                    {reportError}
                  </p>
                )}

                <div className="space-y-2">
                  {REPORT_REASONS.map((reason) => (
                    <label
                      key={reason}
                      className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                    >
                      <input
                        type="radio"
                        name="report_reason"
                        checked={reportReason === reason}
                        onChange={() => setReportReason(reason)}
                      />
                      <span>{reason}</span>
                    </label>
                  ))}
                </div>

                <textarea
                  rows={2}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  maxLength={600}
                  placeholder="Optional details for our moderation team..."
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                />

                <button
                  type="submit"
                  disabled={reportSubmitting}
                  className="mt-2 w-full cursor-pointer rounded-full bg-rose-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {reportSubmitting ? "Submitting..." : "Submit Report"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
