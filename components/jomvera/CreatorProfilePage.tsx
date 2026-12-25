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
import Image from "next/image";
import { useRouter } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import PostCard from "@/components/jomvera/PostCard";
import ProfileMediaEditor from "@/components/jomvera/ProfileMediaEditor";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import ShareProfileModal from "@/components/jomvera/ShareProfileModal";
import {
  mergeAuthenticatedProfile,
  socialStore,
} from "@/lib/jomvera-store";
import { isPostExpired } from "@/lib/media/video-expiry-helpers";
import { detectPostCategory } from "@/lib/posts/post-categories";
import type { SocialPost } from "@/lib/jomvera-social";
import { OPPORTUNITIES } from "@/lib/jomvera-data";
import { BUSINESS_PROFILE_CATEGORIES } from "@/types/database";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Globe,
  Lock,
  MapPin,
  X,
  Edit3,
  MessageCircle,
  Send,
  Loader2,
  Search,
  UserPlus,
  UserCheck,
  Users,
  Clock,
  Trash2,
  BarChart3,
  Share2,
  GraduationCap,
  Sparkles,
} from "lucide-react";

interface ExpiredDeletedPostNotice {
  id: string;
  caption: string;
  authorName: string;
  authorHandle: string;
  expiresAt: string | null;
  deletedAt: string | null;
}

interface ConnectionCardUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  campus: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  isFollowingByViewer: boolean;
  isCurrentUser: boolean;
}

interface DirectMessageItem {
  id: string;
  fromMe: boolean;
  content: string;
  createdAt: string;
}

interface InboxConversation {
  username: string;
  displayName: string;
  avatarUrl: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  lastMessage: string;
  lastMessageAt: string;
  fromMe: boolean;
  unreadCount: number;
}

type ProfileTab = "posts" | "about" | "reposts" | "likes" | "saved";

const VERIFIED_CREATOR_BANNER_DISMISSED_KEY =
  "jomvera_verified_creator_banner_dismissed";

const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

interface CreatorProfilePageProps {
  username: string;
  viewerUsername: string;
}

function CreatorProfileContent({
  username,
  viewerUsername,
}: CreatorProfilePageProps) {
  const router = useRouter();
  const [activeUsername, setActiveUsername] = useState(() =>
    username.toLowerCase()
  );
  useEffect(() => {
    setActiveUsername(username.toLowerCase());
  }, [username]);
  const rawUsername = activeUsername;

  const isClientReady = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot
  );
  const [settings, setSettings] = useState(() => ({
    ...socialStore.getSettings(),
    currentUsername: viewerUsername,
  }));
  const [creators, setCreators] = useState(() => socialStore.getCreators());
  const [posts, setPosts] = useState(() => socialStore.getPosts());
  const [expiredDeletedNotices, setExpiredDeletedNotices] = useState<
    ExpiredDeletedPostNotice[]
  >([]);
  const [dismissingNoticeId, setDismissingNoticeId] = useState<string | null>(
    null
  );
  const [remoteProfilePosts, setRemoteProfilePosts] = useState<SocialPost[]>(
    []
  );
  const [remoteLikedPosts, setRemoteLikedPosts] = useState<SocialPost[]>([]);
  const [remoteRepostedPosts, setRemoteRepostedPosts] = useState<SocialPost[]>(
    []
  );
  const [interactionToast, setInteractionToast] = useState<string | null>(null);
  const interactionToastTimerRef = useRef<number | null>(null);

  const showInteractionToast = useCallback((message: string) => {
    setInteractionToast(message);
    if (interactionToastTimerRef.current) {
      window.clearTimeout(interactionToastTimerRef.current);
    }
    interactionToastTimerRef.current = window.setTimeout(() => {
      setInteractionToast(null);
    }, 3000);
  }, []);
  const [following, setFollowing] = useState(() => socialStore.getFollowing());
  const [likedIds, setLikedIds] = useState(() => socialStore.getLikedIds());
  const [repostedIds, setRepostedIds] = useState(() =>
    socialStore.getRepostedIds()
  );
  const [savedPostIds, setSavedPostIds] = useState(() =>
    socialStore.getSavedPostIds()
  );
  const [savedOppIds] = useState(() => socialStore.getSavedOppIds());
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [editOpen, setEditOpen] = useState(false);
  const [shareProfileOpen, setShareProfileOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [verifiedBannerDismissed, setVerifiedBannerDismissed] = useState(false);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (
        tabParam === "posts" ||
        tabParam === "about" ||
        tabParam === "reposts" ||
        tabParam === "likes" ||
        tabParam === "saved"
      ) {
        setActiveTab(tabParam);
      }
    } catch {
      // Ignore invalid query string
    }
  }, []);

  useEffect(() => {
    try {
      if (
        window.sessionStorage.getItem(VERIFIED_CREATOR_BANNER_DISMISSED_KEY) ===
        "1"
      ) {
        setVerifiedBannerDismissed(true);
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

  const [profileSyncError, setProfileSyncError] = useState("");
  const [databaseVerified, setDatabaseVerified] = useState(false);
  const [databaseSubscriptionTier, setDatabaseSubscriptionTier] = useState<
    string | null
  >(null);
  const [databaseBusinessCategory, setDatabaseBusinessCategory] = useState<
    string | null
  >(null);
  const [remoteMedia, setRemoteMedia] = useState<{
    handle: string | null;
    avatarUrl: string | null;
    bannerUrl: string | null;
    fullName: string | null;
    bio: string | null;
    campus: string | null;
    websiteUrl: string | null;
    isPrivate: boolean | null;
    followersCount: number | null;
    followingCount: number | null;
  }>({
    handle: null,
    avatarUrl: null,
    bannerUrl: null,
    fullName: null,
    bio: null,
    campus: null,
    websiteUrl: null,
    isPrivate: null,
    followersCount: null,
    followingCount: null,
  });

  // Direct Message Modal state (supports both 1-on-1 chat & Owner Inbox)
  const [messageOpen, setMessageOpen] = useState(false);
  const [activeChatPeer, setActiveChatPeer] = useState<{
    username: string;
    displayName: string;
    avatarUrl: string;
    isBusinessVerified?: boolean;
  } | null>(null);
  const [inboxConversations, setInboxConversations] = useState<
    InboxConversation[]
  >([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [newChatUsername, setNewChatUsername] = useState("");
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messageSending, setMessageSending] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [activePhotoCard, setActivePhotoCard] = useState<
    null | "avatar" | "cover"
  >(null);

  // Live follow state from database (prevents double-counting followersCount)
  const [remoteFollowLoaded, setRemoteFollowLoaded] = useState(false);
  const [remoteIsFollowing, setRemoteIsFollowing] = useState(false);
  const [remoteIsPendingFollow, setRemoteIsPendingFollow] = useState(false);

  // Followers / Following Card Modal state
  const [connectionsModalTab, setConnectionsModalTab] = useState<
    null | "followers" | "following"
  >(null);
  const [connectionsUsers, setConnectionsUsers] = useState<
    ConnectionCardUser[]
  >([]);
  const [connectionsLoading, setConnectionsLoading] = useState(false);
  const [connectionsRestricted, setConnectionsRestricted] = useState(false);
  const [connectionsError, setConnectionsError] = useState("");
  const [connectionsQuery, setConnectionsQuery] = useState("");
  const [followBusyHandle, setFollowBusyHandle] = useState<string | null>(null);
  const postsSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activePhotoCard && !connectionsModalTab) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActivePhotoCard(null);
        setConnectionsModalTab(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePhotoCard, connectionsModalTab]);

  const isOwner = rawUsername === settings.currentUsername.toLowerCase();

  const profile = useMemo(() => {
    const found = creators.find(
      (c) => c.username.toLowerCase() === rawUsername
    );
    const ownerTier = databaseSubscriptionTier || settings.subscriptionTier;
    const isOwnerBusiness = ownerTier === "BUSINESS";
    if (found && isOwner) {
      return {
        ...found,
        username: settings.currentUsername || rawUsername,
        avatar: settings.avatarUrl || remoteMedia.avatarUrl || found.avatar,
        banner: settings.bannerUrl || remoteMedia.bannerUrl || found.banner,
        displayName: settings.displayName,
        bio: settings.bio,
        campus: settings.campus,
        website: settings.website,
        badge: null,
        isPrivate: settings.isPrivate,
        isVerified: settings.isVerified || databaseVerified,
        isBusinessVerified:
          (settings.isVerified || databaseVerified) && isOwnerBusiness,
        businessCategory:
          settings.businessCategory || databaseBusinessCategory || "",
      };
    }
    if (found) {
      const verified = databaseVerified || Boolean(found.isVerified);
      return {
        ...found,
        username: remoteMedia.handle || found.username,
        displayName: remoteMedia.fullName || found.displayName,
        bio: remoteMedia.bio ?? found.bio,
        campus: remoteMedia.campus || found.campus,
        website: remoteMedia.websiteUrl ?? found.website,
        isPrivate: remoteMedia.isPrivate ?? found.isPrivate,
        followersCount: remoteMedia.followersCount ?? found.followersCount,
        followingCount: remoteMedia.followingCount ?? found.followingCount,
        avatar: remoteMedia.avatarUrl || found.avatar,
        banner: remoteMedia.bannerUrl || found.banner,
        isVerified: verified,
        isBusinessVerified:
          (verified || Boolean(found.badge)) &&
          (databaseSubscriptionTier === "BUSINESS" ||
            found.badge === "Business"),
        businessCategory: databaseBusinessCategory || "",
      };
    }
    const verified = isOwner
      ? settings.isVerified || databaseVerified
      : databaseVerified;
    return {
      id: "user-unknown",
      username: isOwner
        ? settings.currentUsername || rawUsername
        : remoteMedia.handle || rawUsername,
      displayName: isOwner
        ? settings.displayName
        : remoteMedia.fullName || `@${rawUsername}`,
      avatar:
        (isOwner ? settings.avatarUrl : "") || remoteMedia.avatarUrl || "",
      banner:
        (isOwner ? settings.bannerUrl : "") ||
        remoteMedia.bannerUrl ||
        "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=1200&q=80",
      bio: isOwner ? settings.bio : remoteMedia.bio || "Jomvera creator.",
      campus: isOwner
        ? settings.campus
        : remoteMedia.campus || "Jomvera Network",
      website: isOwner ? settings.website : remoteMedia.websiteUrl || "",
      badge: null,
      isVerified: verified,
      isBusinessVerified:
        verified &&
        (isOwner ? isOwnerBusiness : databaseSubscriptionTier === "BUSINESS"),
      businessCategory: isOwner
        ? settings.businessCategory || databaseBusinessCategory || ""
        : databaseBusinessCategory || "",
      isPrivate: isOwner ? settings.isPrivate : Boolean(remoteMedia.isPrivate),
      followersCount: remoteMedia.followersCount ?? 0,
      followingCount: remoteMedia.followingCount ?? 0,
      interests: [],
    };
  }, [
    creators,
    rawUsername,
    isOwner,
    settings,
    databaseVerified,
    databaseSubscriptionTier,
    databaseBusinessCategory,
    remoteMedia,
  ]);

  const isFollowing = remoteFollowLoaded
    ? remoteIsFollowing
    : following.includes(profile.username);
  // Strict privacy guard: private account content is hidden unless viewer is owner or accepted follower
  const canViewContent = !profile.isPrivate || isOwner || isFollowing;

  const userPosts = useMemo(() => {
    if (!canViewContent) return [];
    const livePosts = remoteProfilePosts
      .filter(
        (p) =>
          !p.deletedAt &&
          !isPostExpired(p) &&
          p.contentType !== "long_video"
      )
      .map((p) => ({
        ...p,
        authorAvatar: p.authorAvatar || profile.avatar || "",
      }));
    const liveIds = new Set(livePosts.map((p) => p.id));
    const localMatches = posts
      .filter(
        (p) =>
          !liveIds.has(p.id) &&
          !p.deletedAt &&
          !isPostExpired(p) &&
          p.contentType !== "long_video" &&
          p.authorHandle.toLowerCase() === profile.username.toLowerCase()
      )
      .map((p) => ({
        ...p,
        authorAvatar: p.authorAvatar || profile.avatar || "",
      }));
    return [...livePosts, ...localMatches];
  }, [
    remoteProfilePosts,
    posts,
    profile.username,
    profile.avatar,
    canViewContent,
  ]);

  const tabPosts = useMemo(() => {
    const isAllowedPost = (p: (typeof posts)[number]) =>
      !p.deletedAt && !isPostExpired(p) && p.contentType !== "long_video";

    if (activeTab === "reposts") {
      if (!canViewContent) return [];
      const liveReposts = remoteRepostedPosts.filter(
        (p) =>
          isAllowedPost(p) && (!isOwner || repostedIds.includes(p.id))
      );
      const seen = new Set(liveReposts.map((p) => p.id));
      const localReposts = isOwner
        ? posts.filter(
            (p) =>
              isAllowedPost(p) &&
              repostedIds.includes(p.id) &&
              !seen.has(p.id)
          )
        : [];
      return [...liveReposts, ...localReposts];
    }
    if (activeTab === "likes") {
      if (!canViewContent) return [];
      const liveLikes = remoteLikedPosts.filter(
        (p) => isAllowedPost(p) && (!isOwner || likedIds.includes(p.id))
      );
      const seen = new Set(liveLikes.map((p) => p.id));
      const localLikes = isOwner
        ? posts.filter(
            (p) =>
              isAllowedPost(p) && likedIds.includes(p.id) && !seen.has(p.id)
          )
        : [];
      return [...liveLikes, ...localLikes];
    }
    if (activeTab === "saved") {
      return isOwner
        ? posts.filter((p) => isAllowedPost(p) && savedPostIds.includes(p.id))
        : [];
    }
    return userPosts;
  }, [
    userPosts,
    remoteLikedPosts,
    remoteRepostedPosts,
    posts,
    likedIds,
    repostedIds,
    savedPostIds,
    isOwner,
    canViewContent,
    activeTab,
  ]);

  // Edit profile local form
  const [editName, setEditName] = useState(profile.displayName);
  const [editUsername, setEditUsername] = useState(profile.username);
  const [editBio, setEditBio] = useState(profile.bio);
  const [editWebsite, setEditWebsite] = useState(profile.website || "");
  const [editBusinessCategory, setEditBusinessCategory] = useState(
    profile.businessCategory || ""
  );
  const [editPrivate, setEditPrivate] = useState(profile.isPrivate);

  useEffect(() => {
    let active = true;

    const loadPublicVerification = async () => {
      try {
        const response = await fetch(
          `/api/profiles/${encodeURIComponent(rawUsername)}`,
          { cache: "no-store" }
        );
        if (response.status === 404) {
          if (active) {
            setDatabaseVerified(false);
            setDatabaseSubscriptionTier(null);
          }
          return;
        }

        const result = await response.json();
        if (!response.ok || typeof result.isVerified !== "boolean") {
          throw new Error(result.error || "Unable to load verification status.");
        }

        if (active) {
          setDatabaseVerified(result.isVerified);
          setDatabaseSubscriptionTier(
            typeof result.subscriptionTier === "string"
              ? result.subscriptionTier
              : null
          );
          setDatabaseBusinessCategory(
            typeof result.businessCategory === "string"
              ? result.businessCategory
              : null
          );
          if (typeof result.isFollowing === "boolean") {
            setRemoteFollowLoaded(true);
            setRemoteIsFollowing(result.isFollowing);
            setRemoteIsPendingFollow(Boolean(result.isPendingFollow));
          }
          setRemoteMedia({
            handle:
              typeof result.handle === "string"
                ? result.handle.trim().toLowerCase()
                : null,
            avatarUrl: result.avatarUrl ?? null,
            bannerUrl: result.bannerUrl ?? null,
            fullName: typeof result.fullName === "string" ? result.fullName : null,
            bio: typeof result.bio === "string" ? result.bio : null,
            campus: typeof result.campus === "string" ? result.campus : null,
            websiteUrl:
              typeof result.websiteUrl === "string" ? result.websiteUrl : null,
            isPrivate:
              typeof result.isPrivate === "boolean" ? result.isPrivate : null,
            followersCount:
              typeof result.followersCount === "number"
                ? result.followersCount
                : null,
            followingCount:
              typeof result.followingCount === "number"
                ? result.followingCount
                : null,
          });
        }
      } catch (error: unknown) {
        if (active) {
          setProfileSyncError(
            error instanceof Error
              ? error.message
              : "Unable to load verification status."
          );
        }
      }
    };

    void loadPublicVerification();
    return () => {
      active = false;
    };
  }, [rawUsername]);

  // Fetch this user's live authored, liked, and reposted posts from Supabase
  useEffect(() => {
    let active = true;

    type RemotePostApiRow = {
      id: string;
      author_id: string;
      pillar: SocialPost["pillar"];
      content_type: SocialPost["contentType"];
      content: string;
      media_items?: SocialPost["media"];
      hashtags?: string[];
      mentions?: string[];
      likes_count?: number;
      comments_count?: number;
      reposts_count?: number;
      shares_count?: number;
      is_sponsored?: boolean;
      created_at: string;
      deleted_at?: string | null;
      expires_at?: string | null;
      expired_at?: string | null;
      storage_provider?: SocialPost["storageProvider"];
      storage_path?: string | null;
      deletion_status?: SocialPost["deletionStatus"];
      comments?: Array<{
        id: string;
        content: string;
        likes_count?: number;
        created_at: string;
        author?: {
          full_name?: string | null;
          handle?: string | null;
          avatar_url?: string | null;
        } | null;
      }>;
      author?: {
        full_name?: string | null;
        handle?: string | null;
        avatar_url?: string | null;
        is_verified?: boolean | null;
        subscription_tier?: string | null;
        campus?: string | null;
        is_private?: boolean | null;
      } | null;
    };

    const mapRemoteRows = (rows: RemotePostApiRow[]): SocialPost[] =>
      rows.map((row) => {
        const ageMinutes = Math.max(
          0,
          Math.floor((Date.now() - new Date(row.created_at).getTime()) / 60000)
        );
        const timestampLabel =
          ageMinutes < 1
            ? "Just now"
            : ageMinutes < 60
              ? `${ageMinutes}m`
              : ageMinutes < 1440
                ? `${Math.floor(ageMinutes / 60)}h`
                : `${Math.floor(ageMinutes / 1440)}d`;
        return {
          id: row.id,
          authorId: row.author_id,
          authorName:
            row.author?.full_name || row.author?.handle || `@${rawUsername}`,
          authorHandle: row.author?.handle || rawUsername,
          authorAvatar: row.author?.avatar_url || "",
          authorBadge: row.author?.is_verified
            ? row.author.subscription_tier === "BUSINESS"
              ? "Business"
              : "Verified"
            : null,
          authorCampus: row.author?.campus || undefined,
          isPrivateAuthor: Boolean(row.author?.is_private),
          isSponsored: Boolean(row.is_sponsored),
          pillar: row.pillar || "entertainment",
          contentType: row.content_type,
          caption: row.content || "",
          hashtags: row.hashtags || [],
          mentions: row.mentions || [],
          media: row.media_items || [],
          likesCount: row.likes_count || 0,
          commentsCount: row.comments_count || 0,
          repostsCount: row.reposts_count || 0,
          sharesCount: row.shares_count || 0,
          createdAtIso: row.created_at,
          timestampLabel,
          deletedAt: row.deleted_at ?? null,
          expiresAt: row.expires_at ?? null,
          expiredAt: row.expired_at ?? null,
          storageProvider: row.storage_provider ?? null,
          storagePath: row.storage_path ?? null,
          deletionStatus: row.deletion_status ?? "active",
          comments: Array.isArray(row.comments)
            ? row.comments.map((c) => {
                const cAge = Math.max(
                  0,
                  Math.floor(
                    (Date.now() - new Date(c.created_at).getTime()) / 60000
                  )
                );
                const cTime =
                  cAge < 1
                    ? "Just now"
                    : cAge < 60
                      ? `${cAge}m`
                      : cAge < 1440
                        ? `${Math.floor(cAge / 60)}h`
                        : `${Math.floor(cAge / 1440)}d`;
                return {
                  id: c.id,
                  authorName:
                    c.author?.full_name ||
                    c.author?.handle ||
                    "Jomvera member",
                  authorHandle: c.author?.handle || "member",
                  authorAvatar: c.author?.avatar_url || "",
                  content: c.content,
                  createdAt: cTime,
                  likesCount: Number(c.likes_count || 0),
                };
              })
            : [],
        };
      });

    const loadProfilePosts = async () => {
      try {
        const [authoredRes, likedRes, repostedRes] = await Promise.all([
          fetch(
            `/api/posts?author=${encodeURIComponent(rawUsername)}&limit=20&includeExpiredNotices=1`,
            { cache: "no-store" }
          ),
          fetch(
            `/api/posts?likedBy=${encodeURIComponent(rawUsername)}&limit=50`,
            { cache: "no-store" }
          ),
          fetch(
            `/api/posts?repostedBy=${encodeURIComponent(rawUsername)}&limit=50`,
            { cache: "no-store" }
          ),
        ]);

        const mergedLikedIds = new Set<string>();
        const mergedRepostedIds = new Set<string>();

        if (authoredRes.ok) {
          const json: {
            expiredDeletedNotices?: ExpiredDeletedPostNotice[];
            likedPostIds?: string[];
            repostedPostIds?: string[];
            posts?: RemotePostApiRow[];
          } = await authoredRes.json();

          if (active && Array.isArray(json.posts)) {
            if (Array.isArray(json.expiredDeletedNotices)) {
              setExpiredDeletedNotices(json.expiredDeletedNotices);
            }
            (json.likedPostIds || []).forEach((id) => mergedLikedIds.add(id));
            (json.repostedPostIds || []).forEach((id) =>
              mergedRepostedIds.add(id)
            );
            setRemoteProfilePosts(mapRemoteRows(json.posts));
          }
        }

        if (likedRes.ok) {
          const likedJson: {
            likedPostIds?: string[];
            repostedPostIds?: string[];
            posts?: RemotePostApiRow[];
          } = await likedRes.json();
          if (active && Array.isArray(likedJson.posts)) {
            const mappedLikes = mapRemoteRows(likedJson.posts);
            setRemoteLikedPosts(mappedLikes);
            (likedJson.likedPostIds || []).forEach((id) =>
              mergedLikedIds.add(id)
            );
            (likedJson.repostedPostIds || []).forEach((id) =>
              mergedRepostedIds.add(id)
            );
            if (isOwner) {
              mappedLikes.forEach((p) => mergedLikedIds.add(p.id));
            }
          }
        }

        if (repostedRes.ok) {
          const repostedJson: {
            likedPostIds?: string[];
            repostedPostIds?: string[];
            posts?: RemotePostApiRow[];
          } = await repostedRes.json();
          if (active && Array.isArray(repostedJson.posts)) {
            const mappedReposts = mapRemoteRows(repostedJson.posts);
            setRemoteRepostedPosts(mappedReposts);
            (repostedJson.likedPostIds || []).forEach((id) =>
              mergedLikedIds.add(id)
            );
            (repostedJson.repostedPostIds || []).forEach((id) =>
              mergedRepostedIds.add(id)
            );
            if (isOwner) {
              mappedReposts.forEach((p) => mergedRepostedIds.add(p.id));
            }
          }
        }

        if (active) {
          setLikedIds((prev) =>
            Array.from(new Set([...mergedLikedIds, ...prev.filter((id) => !id.includes("-"))]))
          );
          setRepostedIds((prev) =>
            Array.from(new Set([...mergedRepostedIds, ...prev.filter((id) => !id.includes("-"))]))
          );
        }
      } catch {
        // Keep local fallback quietly
      }
    };
    void loadProfilePosts();
    return () => {
      active = false;
    };
  }, [rawUsername, isOwner]);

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
        setEditName(updatedSettings.displayName);
        setEditUsername(updatedSettings.currentUsername);
        setEditBio(updatedSettings.bio);
        setEditWebsite(updatedSettings.website);
        setEditBusinessCategory(updatedSettings.businessCategory || "");
        setEditPrivate(updatedSettings.isPrivate);
      } catch (error: unknown) {
        if (active) {
          setProfileSyncError(
            error instanceof Error ? error.message : "Unable to load your profile."
          );
        }
      }
    };

    void syncProfile();
    return () => {
      active = false;
    };
  }, []);

  const saveOwnerMedia = async (partial: {
    avatarUrl?: string;
    bannerUrl?: string;
  }) => {
    setEditError("");
    const updatedSettings = {
      ...settings,
      ...partial,
    };
    setSettings(updatedSettings);
    socialStore.saveSettings(updatedSettings);

    const updatedCreators = creators.map((c) =>
      c.username.toLowerCase() === rawUsername
        ? {
            ...c,
            avatar: partial.avatarUrl || c.avatar,
            banner:
              partial.bannerUrl !== undefined
                ? partial.bannerUrl || c.banner
                : c.banner,
          }
        : c
    );
    setCreators(updatedCreators);
    socialStore.saveCreators(updatedCreators);

    const payload: Record<string, string | null> = {};
    if ("avatarUrl" in partial) {
      payload.avatar_url = partial.avatarUrl ? partial.avatarUrl : null;
    }
    if ("bannerUrl" in partial) {
      payload.banner_url = partial.bannerUrl ? partial.bannerUrl : null;
    }

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Unable to save image to profile.");
      }
      setRemoteMedia((prev) => ({
        ...prev,
        avatarUrl:
          "avatarUrl" in partial
            ? partial.avatarUrl || null
            : prev.avatarUrl,
        bannerUrl:
          "bannerUrl" in partial
            ? partial.bannerUrl || null
            : prev.bannerUrl,
      }));
    } catch (err: unknown) {
      setEditError(
        err instanceof Error ? err.message : "Unable to save image to profile."
      );
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError("");

    const previousHandle = (settings.currentUsername || rawUsername)
      .trim()
      .toLowerCase();
    const normalizedHandle = editUsername
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(normalizedHandle)) {
      setEditError(
        "Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores."
      );
      return;
    }

    const nextDisplayName = editName.trim() || settings.displayName;
    const nextBio = editBio.trim();
    const nextWebsite = editWebsite.trim();
    const nextBusinessCategory = editBusinessCategory.trim();
    const handleChanged = normalizedHandle !== previousHandle;

    setEditSaving(true);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: normalizedHandle,
          full_name: nextDisplayName,
          bio: nextBio,
          website_url: nextWebsite,
          ...(profile.isBusinessVerified
            ? { business_category: nextBusinessCategory || null }
            : {}),
          is_private: editPrivate,
        }),
      });
      const result: {
        error?: string;
        profile?: {
          handle?: string | null;
          full_name?: string | null;
          bio?: string | null;
          website_url?: string | null;
          is_private?: boolean | null;
          business_category?: string | null;
        };
      } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Unable to update profile.");
      }

      const savedHandle = (result.profile?.handle || normalizedHandle)
        .trim()
        .toLowerCase();
      const savedDisplayName = result.profile?.full_name || nextDisplayName;

      const updatedSettings = {
        ...settings,
        currentUsername: savedHandle,
        displayName: savedDisplayName,
        bio: nextBio,
        website: nextWebsite,
        businessCategory: nextBusinessCategory,
        isPrivate: editPrivate,
      };
      setSettings(updatedSettings);
      socialStore.saveSettings(updatedSettings);
      setActiveUsername(savedHandle);
      setEditUsername(savedHandle);
      setRemoteMedia((prev) => ({
        ...prev,
        handle: savedHandle,
        fullName: savedDisplayName,
        bio: nextBio,
        websiteUrl: nextWebsite || null,
        isPrivate: editPrivate,
      }));

      const updatedCreators = creators.map((c) =>
        c.username.toLowerCase() === previousHandle ||
        c.username.toLowerCase() === rawUsername
          ? {
              ...c,
              username: savedHandle,
              displayName: savedDisplayName,
              bio: nextBio,
              website: nextWebsite,
              isPrivate: editPrivate,
            }
          : c
      );
      setCreators(updatedCreators);
      socialStore.saveCreators(updatedCreators);

      const updatePostAuthor = (list: SocialPost[]) =>
        list.map((item) =>
          item.authorHandle.toLowerCase() === previousHandle ||
          item.authorHandle.toLowerCase() === rawUsername
            ? {
                ...item,
                authorHandle: savedHandle,
                authorName: savedDisplayName,
              }
            : item
        );

      setPosts((prev) => {
        const nextPosts = updatePostAuthor(prev);
        socialStore.savePosts(nextPosts);
        return nextPosts;
      });
      setRemoteProfilePosts(updatePostAuthor);
      setRemoteLikedPosts(updatePostAuthor);
      setRemoteRepostedPosts(updatePostAuthor);

      window.dispatchEvent(
        new CustomEvent("jomvera:profile-updated", {
          detail: {
            handle: savedHandle,
            oldHandle: previousHandle,
            displayName: savedDisplayName,
          },
        })
      );

      setEditOpen(false);
      showInteractionToast(
        handleChanged
          ? `Username updated to @${savedHandle}`
          : "Profile updated."
      );

      if (savedHandle !== username.toLowerCase()) {
        router.replace(`/${encodeURIComponent(savedHandle)}/profile`);
      }
    } catch (err: unknown) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update profile."
      );
    } finally {
      setEditSaving(false);
    }
  };

  const toggleFollow = useCallback(
    async (handle: string) => {
      const normalized = handle.trim().toLowerCase();
      if (!normalized || normalized === settings.currentUsername.toLowerCase()) {
        return;
      }

      const isTargetProfile =
        normalized === profile.username.toLowerCase();
      const currentlyFollowing = isTargetProfile
        ? isFollowing
        : following.some((h) => h.toLowerCase() === normalized);
      const nextEnabled = !currentlyFollowing;

      setFollowBusyHandle(normalized);

      // Optimistic local state update
      setFollowing((prev) => {
        const filtered = prev.filter((h) => h.toLowerCase() !== normalized);
        const next = nextEnabled ? [...filtered, normalized] : filtered;
        socialStore.saveFollowing(next);
        return next;
      });
      if (isTargetProfile && remoteFollowLoaded) {
        setRemoteIsFollowing(nextEnabled);
        setRemoteMedia((prev) => ({
          ...prev,
          followersCount:
            typeof prev.followersCount === "number"
              ? Math.max(0, prev.followersCount + (nextEnabled ? 1 : -1))
              : prev.followersCount,
        }));
      }
      setConnectionsUsers((prev) =>
        prev.map((u) =>
          u.username.toLowerCase() === normalized
            ? { ...u, isFollowingByViewer: nextEnabled }
            : u
        )
      );

      try {
        const res = await fetch("/api/follows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: normalized,
            enabled: nextEnabled,
          }),
        });
        const data: {
          following?: boolean;
          pending?: boolean;
          followersCount?: number;
          followingCount?: number;
        } = await res.json().catch(() => ({}));

        if (res.ok) {
          const confirmedFollowing =
            typeof data.following === "boolean"
              ? data.following
              : nextEnabled && !data.pending;

          if (isTargetProfile) {
            setRemoteFollowLoaded(true);
            setRemoteIsFollowing(confirmedFollowing);
            setRemoteIsPendingFollow(Boolean(data.pending));
            setRemoteMedia((prev) => ({
              ...prev,
              followersCount:
                typeof data.followersCount === "number"
                  ? data.followersCount
                  : prev.followersCount,
              followingCount:
                typeof data.followingCount === "number"
                  ? data.followingCount
                  : prev.followingCount,
            }));
          }

          setConnectionsUsers((prev) =>
            prev.map((u) =>
              u.username.toLowerCase() === normalized
                ? { ...u, isFollowingByViewer: confirmedFollowing }
                : u
            )
          );
        }
      } catch {
        // Keep optimistic local follow state if offline or viewing sample creator
      } finally {
        setFollowBusyHandle(null);
      }
    },
    [
      following,
      isFollowing,
      profile.username,
      remoteFollowLoaded,
      settings.currentUsername,
    ]
  );

  const loadConnections = useCallback(
    async (tab: "followers" | "following") => {
      setConnectionsModalTab(tab);
      setConnectionsQuery("");
      setConnectionsError("");
      setConnectionsRestricted(false);
      setConnectionsLoading(true);

      try {
        const res = await fetch(
          `/api/profiles/${encodeURIComponent(profile.username)}/connections?type=${tab}`,
          { cache: "no-store" }
        );

        if (res.status === 404) {
          // Sample/demo creator not in Supabase yet: show directory fallback cards
          const fallbackUsers: ConnectionCardUser[] = creators
            .filter(
              (c) =>
                c.username.toLowerCase() !== profile.username.toLowerCase()
            )
            .slice(0, tab === "followers" ? 6 : 4)
            .map((c) => ({
              id: c.username,
              username: c.username.toLowerCase(),
              displayName: c.displayName,
              avatarUrl: c.avatar || null,
              bio: c.bio || "",
              campus: c.campus || "",
              isVerified: Boolean(c.isVerified),
              isBusinessVerified: false,
              isFollowingByViewer: following.some(
                (h) => h.toLowerCase() === c.username.toLowerCase()
              ),
              isCurrentUser:
                c.username.toLowerCase() ===
                settings.currentUsername.toLowerCase(),
            }));
          setConnectionsUsers(fallbackUsers);
          return;
        }

        const data: {
          restricted?: boolean;
          users?: ConnectionCardUser[];
          followersCount?: number;
          followingCount?: number;
          error?: string;
        } = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Unable to load connections.");
        }

        setConnectionsRestricted(Boolean(data.restricted));
        setConnectionsUsers(Array.isArray(data.users) ? data.users : []);
        if (
          typeof data.followersCount === "number" ||
          typeof data.followingCount === "number"
        ) {
          setRemoteMedia((prev) => ({
            ...prev,
            followersCount:
              typeof data.followersCount === "number"
                ? data.followersCount
                : prev.followersCount,
            followingCount:
              typeof data.followingCount === "number"
                ? data.followingCount
                : prev.followingCount,
          }));
        }
      } catch (err: unknown) {
        setConnectionsError(
          err instanceof Error ? err.message : "Unable to load connections."
        );
      } finally {
        setConnectionsLoading(false);
      }
    },
    [creators, following, profile.username, settings.currentUsername]
  );

  const handleJumpToPosts = () => {
    setActiveTab("posts");
    postsSectionRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const filteredConnections = useMemo(() => {
    const q = connectionsQuery.trim().toLowerCase();
    if (!q) return connectionsUsers;
    return connectionsUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.campus.toLowerCase().includes(q)
    );
  }, [connectionsUsers, connectionsQuery]);

  const loadThreadForPeer = async (peer: {
    username: string;
    displayName: string;
    avatarUrl: string;
    isBusinessVerified?: boolean;
  }) => {
    setActiveChatPeer(peer);
    setMessageError("");
    setMessagesLoading(true);
    try {
      const response = await fetch(
        `/api/messages?with=${encodeURIComponent(peer.username)}`,
        { cache: "no-store" }
      );
      const data: { messages?: DirectMessageItem[]; error?: string } =
        await response.json();
      if (response.ok && Array.isArray(data.messages)) {
        setMessages(data.messages);
      } else if (response.status === 401) {
        setMessageError("Sign in to send and save direct messages.");
      }
    } catch {
      // Keep local messages if offline
    } finally {
      setMessagesLoading(false);
    }
  };

  const loadInboxConversations = async () => {
    setActiveChatPeer(null);
    setMessageError("");
    setInboxLoading(true);
    try {
      const response = await fetch("/api/messages", { cache: "no-store" });
      const data: { conversations?: InboxConversation[]; error?: string } =
        await response.json();
      if (response.ok && Array.isArray(data.conversations)) {
        setInboxConversations(data.conversations);
      } else if (response.status === 401) {
        setMessageError("Sign in to view and send direct messages.");
      }
    } catch {
      // Ignore transient offline error
    } finally {
      setInboxLoading(false);
    }
  };

  const handleOpenMessages = async () => {
    const myHandle =
      settings.currentUsername && settings.currentUsername !== "member"
        ? settings.currentUsername.toLowerCase()
        : "";
    const baseMessagesPath = myHandle
      ? `/${encodeURIComponent(myHandle)}/messages`
      : "/messages";

    if (isOwner) {
      router.push(baseMessagesPath);
      return;
    }

    router.push(
      `${baseMessagesPath}?with=${encodeURIComponent(profile.username)}`
    );
  };

  const handleStartNewChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChatUsername.trim().replace(/^@/, "").toLowerCase();
    if (!cleaned) return;
    if (cleaned === settings.currentUsername.toLowerCase()) {
      setMessageError("Enter another user's @username to start a conversation.");
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(cleaned)) {
      setMessageError("Enter a valid username (3–24 letters, numbers, or underscores).");
      return;
    }
    setNewChatUsername("");
    const existingConv = inboxConversations.find(
      (c) => c.username.toLowerCase() === cleaned
    );
    await loadThreadForPeer({
      username: cleaned,
      displayName: existingConv?.displayName || `@${cleaned}`,
      avatarUrl: existingConv?.avatarUrl || "",
      isBusinessVerified: existingConv?.isBusinessVerified,
    });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = messageDraft.trim();
    const targetUsername = activeChatPeer?.username || profile.username;
    if (!content || messageSending || !targetUsername) return;

    setMessageSending(true);
    setMessageError("");

    const optimistic: DirectMessageItem = {
      id: `local-${Date.now()}`,
      fromMe: true,
      content,
      createdAt: new Date().toISOString(),
    };

    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toUsername: targetUsername,
          content,
        }),
      });
      const data: { message?: DirectMessageItem; error?: string } =
        await response.json();

      if (response.ok && data.message) {
        setMessages((prev) => [...prev, data.message!]);
        setMessageDraft("");
      } else if (response.status === 401) {
        setMessageError("Please sign in to message this user.");
      } else if (response.status === 404 || response.status === 400) {
        setMessageError(data.error || "Unable to deliver message to this username.");
      } else {
        setMessages((prev) => [...prev, optimistic]);
        setMessageDraft("");
      }
    } catch {
      setMessages((prev) => [...prev, optimistic]);
      setMessageDraft("");
    } finally {
      setMessageSending(false);
    }
  };

  if (!isClientReady) {
    return (
      <AppShell currentUsername="member">
        <div className="mx-auto min-h-screen max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
          <div className="h-40 animate-pulse rounded-[1.75rem] bg-neutral-200 sm:h-56" />
          <div className="mx-2 -mt-9 space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:mx-5 sm:-mt-14 sm:p-6">
            <div className="h-20 w-20 animate-pulse rounded-2xl bg-neutral-200" />
            <div className="h-5 w-40 animate-pulse rounded bg-neutral-200" />
            <div className="h-4 w-56 animate-pulse rounded bg-neutral-100" />
            <div className="grid grid-cols-3 gap-2.5">
              <div className="h-16 animate-pulse rounded-2xl bg-neutral-100" />
              <div className="h-16 animate-pulse rounded-2xl bg-neutral-100" />
              <div className="h-16 animate-pulse rounded-2xl bg-neutral-100" />
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto min-h-screen max-w-5xl bg-[#FAFAF8] px-3 py-4 sm:px-6 sm:py-6">
        {profileSyncError ? (
          <p
            role="alert"
            className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
          >
            {profileSyncError}
          </p>
        ) : null}

        <div
          role="button"
          tabIndex={0}
          aria-label={`View ${profile.displayName}'s cover photo`}
          onClick={() => setActivePhotoCard("cover")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setActivePhotoCard("cover");
            }
          }}
          className="group relative w-full aspect-[3/1] min-h-36 max-h-80 cursor-pointer overflow-hidden rounded-[2.25rem] bg-neutral-900 shadow-sm sm:rounded-[2.5rem]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile.banner}
            alt="Profile banner"
            className="absolute inset-0 h-full w-full object-cover object-center transition duration-300 group-hover:scale-[1.015]"
          />
          <div className="pointer-events-none absolute -right-10 -top-14 h-48 w-48 rounded-full bg-[#FCBC0C]/20 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-neutral-950/55 via-neutral-950/10 to-[#FCBC0C]/25" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-neutral-950/45 to-transparent" />
          <div
            className={`pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur-sm sm:bottom-5 sm:left-6 ${
              profile.isBusinessVerified
                ? "border-blue-300/50 bg-[#2563EB]/85"
                : "border-white/25 bg-neutral-950/35"
            }`}
          >
            {profile.isBusinessVerified ? (
              <>
                <BriefcaseBusiness className="h-3.5 w-3.5 text-white" />
                <span>Business Profile</span>
              </>
            ) : (
              <>
                <GraduationCap className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>{profile.isVerified ? "Creator Pro" : "Jomvera Profile"}</span>
              </>
            )}
          </div>
        </div>

        <section className="jomvera-profile-header-card relative mx-2 -mt-10 overflow-hidden rounded-3xl border border-neutral-200/90 bg-white p-4 shadow-[0_8px_28px_-16px_rgba(10,10,13,0.14)] sm:mx-5 sm:-mt-12 sm:p-6">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[#FCBC0C]"
          />
          <div className="flex items-center justify-between gap-3">
            {/* Square-rounded brand avatar for Verified Business Profiles (X / Moniepoint style), circle for personal/creator accounts */}
            <button
              type="button"
              onClick={() => setActivePhotoCard("avatar")}
              aria-label={`View ${profile.displayName}'s profile photo`}
              className={`group relative -mt-12 flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center p-1.5 shadow-xl backdrop-blur-xl transition hover:scale-[1.03] sm:-mt-14 sm:h-28 sm:w-28 ${
                profile.isBusinessVerified
                  ? "rounded-[1.6rem] border-2 border-blue-200 bg-white/90"
                  : "rounded-full border border-white/80 bg-white/45"
              }`}
            >
              {profile.avatar ? (
                <Image
                  src={profile.avatar}
                  alt={profile.displayName}
                  width={96}
                  height={96}
                  unoptimized
                  className={`h-full w-full border border-white/80 bg-white object-cover transition group-hover:brightness-95 ${
                    profile.isBusinessVerified
                      ? "rounded-[1.25rem]"
                      : "rounded-full"
                  }`}
                />
              ) : (
                <UserAvatar
                  src={null}
                  name={profile.displayName}
                  handle={profile.username}
                  shape={profile.isBusinessVerified ? "business" : "circle"}
                  className="h-full w-full"
                />
              )}
            </button>

            <div className="flex min-w-0 shrink-0 items-center justify-end gap-1.5 self-end pb-1 sm:gap-2">
              {isOwner ? (
                <>
                  <Link
                    href={`/${encodeURIComponent(profile.username.toLowerCase())}/creator-studio`}
                    className="hidden h-9 shrink-0 items-center gap-1.5 rounded-xl bg-neutral-950 px-3 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 sm:inline-flex sm:h-10 sm:px-3.5"
                  >
                    <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                    <span>Studio</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShareProfileOpen(true)}
                    aria-label="Share profile link"
                    title="Share profile link"
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-extrabold text-neutral-950 transition hover:border-[#FCBC0C] hover:bg-amber-50 sm:h-10 sm:px-3.5"
                  >
                    <Share2 className="h-3.5 w-3.5 shrink-0 text-[#C98E00]" />
                    <span>Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditName(profile.displayName);
                      setEditUsername(profile.username);
                      setEditBio(profile.bio);
                      setEditWebsite(profile.website || "");
                      setEditBusinessCategory(profile.businessCategory || "");
                      setEditPrivate(profile.isPrivate);
                      setEditError("");
                      setEditOpen(true);
                    }}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-extrabold text-neutral-950 transition hover:bg-neutral-50 sm:h-10 sm:px-4"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit profile</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setShareProfileOpen(true)}
                    aria-label="Share profile link"
                    title="Share profile link"
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-white px-2.5 text-xs font-extrabold text-neutral-950 transition hover:border-[#FCBC0C] hover:bg-amber-50 sm:h-10 sm:px-3.5"
                  >
                    <Share2 className="h-3.5 w-3.5 shrink-0 text-[#C98E00]" />
                    <span className="hidden sm:inline">Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenMessages()}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 text-xs font-extrabold text-neutral-950 transition hover:bg-neutral-50 sm:h-10 sm:px-4"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      followBusyHandle === profile.username.toLowerCase()
                    }
                    onClick={() => void toggleFollow(profile.username)}
                    className={`inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-xs font-extrabold transition disabled:opacity-60 sm:h-10 sm:px-5 ${
                      isFollowing || remoteIsPendingFollow
                        ? "border border-neutral-300 bg-white text-neutral-950 hover:bg-neutral-50"
                        : "bg-neutral-950 text-white hover:bg-neutral-800"
                    }`}
                  >
                    {remoteIsPendingFollow
                      ? "Requested"
                      : isFollowing
                        ? "Following"
                        : "Follow"}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-black tracking-tight text-neutral-950 sm:text-2xl">
                {profile.displayName}
              </h1>
              {(profile.isVerified || profile.badge) && (
                <VerifiedTick
                  variant={profile.isBusinessVerified ? "business" : "creator"}
                  className="h-[22px] w-[22px]"
                  label={
                    profile.isBusinessVerified
                      ? "Verified Business"
                      : "Verified account"
                  }
                />
              )}
              {profile.isPrivate && (
                <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700">
                  <Lock className="h-3 w-3" />
                  <span>Private</span>
                </span>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-0.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1 text-xs font-extrabold tracking-tight text-neutral-900">
                <span className="text-[#C98E00]">@</span>
                <span>{profile.username}</span>
              </span>
              {profile.campus && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/80 bg-amber-50/70 px-3 py-1 text-[11px] font-bold text-amber-950">
                  <MapPin className="h-3 w-3 text-[#E5A00D]" />
                  <span>{profile.campus}</span>
                </span>
              )}
              {isClientReady &&
                isOwner &&
                (() => {
                  const aiProf = socialStore.getAiOppProfile<{
                    institution?: string;
                    academicLevel?: string;
                    course?: string;
                    interests?: string;
                  } | null>(null);
                  if (!aiProf?.course && !aiProf?.academicLevel) return null;
                  return (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                      <GraduationCap className="h-3 w-3" />
                      <span>
                        {[aiProf.academicLevel, aiProf.course]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  );
                })()}
            </div>
          </div>

          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-700">
            {profile.bio}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-neutral-500">
            {profile.isBusinessVerified && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
                <BriefcaseBusiness className="h-3.5 w-3.5" />
                <span>{profile.businessCategory || "Business Account"}</span>
              </span>
            )}
            {profile.campus && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                <span>{profile.campus}</span>
              </span>
            )}
            {profile.website && (
              <a
                href={profile.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#C68400] hover:underline"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{profile.website.replace(/^https?:\/\//, "")}</span>
              </a>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs sm:gap-3">
            <button
              type="button"
              onClick={handleJumpToPosts}
              className="group inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/80 px-3 py-1.5 whitespace-nowrap transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <span className="font-black text-neutral-950 group-hover:text-[#FCBC0C]">
                {userPosts.length.toLocaleString()}
              </span>
              <span className="font-semibold text-neutral-600 group-hover:text-white">
                Posts
              </span>
            </button>

            <button
              type="button"
              onClick={() => void loadConnections("followers")}
              className="group inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/80 px-3 py-1.5 whitespace-nowrap transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <span className="font-black text-neutral-950 group-hover:text-[#FCBC0C]">
                {(remoteFollowLoaded
                  ? profile.followersCount
                  : profile.followersCount + (isFollowing && !isOwner ? 1 : 0)
                ).toLocaleString()}
              </span>
              <span className="font-semibold text-neutral-600 group-hover:text-white">
                Followers
              </span>
            </button>

            <button
              type="button"
              onClick={() => void loadConnections("following")}
              className="group inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/80 px-3 py-1.5 whitespace-nowrap transition hover:border-neutral-950 hover:bg-neutral-950 hover:text-white cursor-pointer"
            >
              <span className="font-black text-neutral-950 group-hover:text-[#FCBC0C]">
                {profile.followingCount.toLocaleString()}
              </span>
              <span className="font-semibold text-neutral-600 group-hover:text-white">
                Following
              </span>
            </button>
          </div>

          {isOwner && (profile.isVerified || !verifiedBannerDismissed) && (
            <div
              className={`relative mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                profile.isBusinessVerified
                  ? "border-blue-200 bg-blue-50/75"
                  : "border-amber-200 bg-amber-50/70"
              }`}
            >
              <div className={`min-w-0 flex-1 ${!profile.isVerified ? "pr-7" : ""}`}>
                <p className="text-xs font-extrabold text-neutral-950">
                  {profile.isBusinessVerified
                    ? "Verified Business Profile active"
                    : profile.isVerified
                      ? "Verified subscription active"
                      : "Become a Verified Creator"}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
                  {profile.isBusinessVerified
                    ? `Your account runs as a Verified Business Profile${profile.businessCategory ? ` (${profile.businessCategory})` : ""} with the square brand avatar & royal blue badge.`
                    : profile.isVerified
                      ? BUSINESS_SUBSCRIPTION_ENABLED
                        ? "Manage your Creator Pro renewal or convert your account to a Business Profile."
                        : "Manage your Jomvera Creator Pro subscription and renewal."
                      : BUSINESS_SUBSCRIPTION_ENABLED
                        ? "Upgrade to Creator Pro (₦1,500/mo) for a premium verified profile, higher visibility & wider reach when sharing scholarships, grants & opportunities — or switch to a Business Profile (₦5,000/mo)."
                        : "Upgrade to Creator Pro (₦1,500/mo) for a premium verified Yellow badge profile, higher visibility & wider reach when posting scholarships, grants & engaging opportunities."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={
                    profile.isBusinessVerified || !BUSINESS_SUBSCRIPTION_ENABLED
                      ? "/subscriptions"
                      : "/subscriptions#business-profile"
                  }
                  className={`rounded-full px-4 py-2 text-[11px] font-bold text-white transition ${
                    profile.isBusinessVerified
                      ? "bg-[#2563EB] hover:bg-[#1D4ED8]"
                      : "bg-neutral-950 hover:bg-neutral-800"
                  }`}
                >
                  {profile.isVerified
                    ? "Manage subscriptions"
                    : BUSINESS_SUBSCRIPTION_ENABLED
                      ? "Turn into Business / Subscribe"
                      : "Get Verified"}
                </Link>
              </div>
              {!profile.isVerified && (
                <button
                  type="button"
                  onClick={handleDismissVerifiedBanner}
                  aria-label="Close verified creator banner"
                  title="Dismiss"
                  className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-amber-200/80 bg-white/90 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </section>

        {interactionToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-24 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-[#FCBC0C]/45 bg-neutral-950/95 px-4 py-2 text-xs font-extrabold text-white shadow-2xl backdrop-blur-md lg:bottom-6"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#FCBC0C]" />
            <span className="truncate">{interactionToast}</span>
          </div>
        )}

        {/* Clean One-Line Activity Summary (only shown when user has categorized posts) */}
        {(() => {
          const counts = new Map<string, { label: string; count: number }>();
          for (const post of userPosts) {
            const cat = detectPostCategory(post);
            if (cat.id === "campus") continue;
            const existing = counts.get(cat.id);
            counts.set(cat.id, {
              label: cat.shortLabel,
              count: (existing?.count || 0) + 1,
            });
          }
          const summary = Array.from(counts.values());
          if (summary.length === 0) return null;
          return (
            <div className="mt-3 flex flex-wrap items-center gap-2 px-1 text-xs font-bold text-neutral-600">
              {summary.map((item) => (
                <span
                  key={item.label}
                  className="rounded-full border border-neutral-200 bg-white px-3 py-1"
                >
                  <strong className="text-neutral-950">{item.count}</strong>{" "}
                  {item.label}
                </span>
              ))}
            </div>
          );
        })()}

        {/* Clean Zainab-style Profile Tabs */}
        <div
          ref={postsSectionRef}
          role="tablist"
          aria-label="Profile content sections"
          className="mt-4 scroll-mt-20 grid grid-cols-5 gap-1 rounded-xl bg-neutral-100 p-1"
        >
          {(
            [
              { id: "posts", label: "Posts" },
              { id: "about", label: "About" },
              { id: "reposts", label: "Reposts" },
              { id: "likes", label: "Likes" },
              { id: "saved", label: "Saved" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-w-0 cursor-pointer items-center justify-center rounded-lg px-1.5 py-2 text-[11px] font-extrabold tracking-tight transition-all duration-150 sm:px-2 sm:text-xs ${
                  active
                    ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                    : "text-neutral-500 hover:text-neutral-950"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content Area with Private Account Protection */}
        {activeTab === "about" && canViewContent ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-3xl border border-neutral-200/90 bg-white p-5 shadow-2xs sm:p-6">
              <h2 className="text-xs font-black uppercase tracking-wider text-neutral-500">
                {profile.isBusinessVerified
                  ? "Business Overview"
                  : "Profile Snapshot"}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-neutral-800">
                {profile.bio ||
                  "No bio added yet. Share what you're studying, building, or looking to collaborate on."}
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5">
                  <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                    Campus / Location
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-neutral-950">
                    <MapPin className="h-3.5 w-3.5 text-[#E5A00D]" />
                    <span>{profile.campus || "Not specified"}</span>
                  </p>
                </div>

                {profile.website && (
                  <div className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                      Website / Portfolio
                    </p>
                    <a
                      href={profile.website}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1.5 truncate text-sm font-bold text-[#A36D00] hover:underline"
                    >
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {profile.website.replace(/^https?:\/\//, "")}
                      </span>
                    </a>
                  </div>
                )}

                {isClientReady &&
                  isOwner &&
                  (() => {
                    const aiProf = socialStore.getAiOppProfile<{
                      institution?: string;
                      academicLevel?: string;
                      course?: string;
                      interests?: string;
                    } | null>(null);
                    if (!aiProf) return null;
                    return (
                      <>
                        {aiProf.institution && (
                          <div className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5">
                            <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                              Institution
                            </p>
                            <p className="mt-1 text-sm font-bold text-neutral-950">
                              {aiProf.institution}
                            </p>
                          </div>
                        )}
                        {(aiProf.course || aiProf.academicLevel) && (
                          <div className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5">
                            <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                              Field &amp; Level
                            </p>
                            <p className="mt-1 text-sm font-bold text-neutral-950">
                              {[aiProf.course, aiProf.academicLevel]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                        )}
                        {aiProf.interests && (
                          <div className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5 sm:col-span-2">
                            <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                              Interests &amp; Goals
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {aiProf.interests
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-bold text-neutral-800"
                                  >
                                    {tag}
                                  </span>
                                ))}
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
              </div>

              {isOwner && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-[#FFFCF0] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-neutral-950">
                      Power your profile with Jomvera AI
                    </p>
                    <p className="text-[11px] font-medium text-neutral-600">
                      Update your academic details to unlock verified scholarship matches &amp; Auto-Hunt alerts.
                    </p>
                  </div>
                  <Link
                    href="/opportunities"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Open Jomvera AI</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        ) : !canViewContent ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100">
              <Lock className="h-5 w-5 text-neutral-700" />
            </div>
            <h2 className="mt-3 text-base font-extrabold text-neutral-950">
              This account is private
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Follow @{profile.username} to see their posts.
            </p>
          </div>
        ) : tabPosts.length === 0 &&
          !(activeTab === "posts" && isOwner && expiredDeletedNotices.length > 0) &&
          !(activeTab === "saved" && isOwner && savedOppIds.length > 0) ? (
          <div className="p-12 text-center text-xs text-neutral-500">
            {activeTab === "likes"
              ? "No liked posts yet."
              : activeTab === "saved"
                ? "Nothing saved yet."
                : `No ${activeTab} yet.`}
          </div>
        ) : (
          <div>
            {activeTab === "posts" &&
              isOwner &&
              expiredDeletedNotices.length > 0 && (
                <div className="border-b border-neutral-200 bg-[#FAFAF8] p-4 sm:px-6 space-y-2.5">
                  <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Auto-Deleted Expired Posts ({expiredDeletedNotices.length})
                    </span>
                  </p>
                  <div className="space-y-2">
                    {expiredDeletedNotices.map((notice) => {
                      const deletedDateLabel = notice.deletedAt
                        ? new Date(notice.deletedAt).toLocaleString("en-NG", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : "recently";
                      return (
                        <div
                          key={notice.id}
                          className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-xs text-rose-950"
                        >
                          <p className="min-w-0 flex-1 font-semibold leading-snug">
                            <strong>Post Deleted:</strong> Post &ldquo;
                            {notice.caption.slice(0, 72)}&rdquo; by{" "}
                            {notice.authorName} (@{notice.authorHandle}) reached
                            its duration time and was automatically deleted on{" "}
                            <span className="font-extrabold">
                              {deletedDateLabel}
                            </span>
                            .
                          </p>
                          <button
                            type="button"
                            disabled={dismissingNoticeId === notice.id}
                            onClick={async () => {
                              setDismissingNoticeId(notice.id);
                              try {
                                const res = await fetch(
                                  `/api/posts?id=${encodeURIComponent(notice.id)}&permanent=1`,
                                  { method: "DELETE" }
                                );
                                if (res.ok) {
                                  setExpiredDeletedNotices((prev) =>
                                    prev.filter((item) => item.id !== notice.id)
                                  );
                                }
                              } finally {
                                setDismissingNoticeId(null);
                              }
                            }}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-50"
                          >
                            {dismissingNoticeId === notice.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            <span>Delete Notice</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            {activeTab === "saved" && isOwner && savedOppIds.length > 0 && (
              <div className="border-b border-neutral-200 bg-[#FAFAF8] p-4 sm:px-6 space-y-2.5">
                <p className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                  Saved Opportunities ({savedOppIds.length})
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {OPPORTUNITIES.filter((o) => savedOppIds.includes(o.id)).map(
                    (opp) => (
                      <Link
                        key={opp.id}
                        href="/opportunities"
                        className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 hover:border-[#E5A00D]"
                      >
                        <span className="text-xl">{opp.emoji}</span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold text-neutral-950">
                            {opp.shortTitle}
                          </p>
                          <p className="text-[11px] font-bold text-emerald-700">
                            {opp.reward}
                          </p>
                        </div>
                      </Link>
                    )
                  )}
                </div>
              </div>
            )}
            {tabPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isLiked={likedIds.includes(post.id)}
                isReposted={repostedIds.includes(post.id)}
                isSaved={savedPostIds.includes(post.id)}
                isFollowing={isFollowing}
                isOwner={
                  isOwner &&
                  post.authorHandle.toLowerCase() === rawUsername
                }
                showVideoExpiry={
                  isOwner &&
                  post.authorHandle.toLowerCase() === rawUsername
                }
                showVideoDuration={
                  isOwner &&
                  post.authorHandle.toLowerCase() === rawUsername
                }
                onToggleLike={(id) => {
                  const wasLiked = likedIds.includes(id);
                  const next = wasLiked
                    ? likedIds.filter((i) => i !== id)
                    : Array.from(new Set([...likedIds, id]));
                  setLikedIds(next);
                  socialStore.saveLikedIds(next);

                  const delta = wasLiked ? -1 : 1;
                  const updateLikeCount = (list: SocialPost[]) =>
                    list.map((item) =>
                      item.id === id
                        ? {
                            ...item,
                            likesCount: Math.max(0, item.likesCount + delta),
                          }
                        : item
                    );
                  setRemoteProfilePosts(updateLikeCount);
                  setRemoteRepostedPosts(updateLikeCount);
                  setRemoteLikedPosts((prev) => {
                    if (wasLiked) {
                      return prev.filter((item) => item.id !== id);
                    }
                    const updatedPost = {
                      ...post,
                      likesCount: Math.max(0, post.likesCount + 1),
                    };
                    return prev.some((item) => item.id === id)
                      ? updateLikeCount(prev)
                      : [updatedPost, ...prev];
                  });
                  setPosts((prev) => {
                    const updated = updateLikeCount(prev);
                    socialStore.savePosts(updated);
                    return updated;
                  });

                  showInteractionToast(
                    wasLiked
                      ? "Removed from your Likes"
                      : "Liked! Added to your Likes tab"
                  );

                  void fetch(`/api/posts/${encodeURIComponent(id)}/interactions`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "like", enabled: !wasLiked }),
                  })
                    .then((res) => (res.ok ? res.json() : null))
                    .then((data: { likesCount?: number } | null) => {
                      if (data && typeof data.likesCount === "number") {
                        const exact = data.likesCount;
                        const syncExact = (list: SocialPost[]) =>
                          list.map((item) =>
                            item.id === id
                              ? { ...item, likesCount: exact }
                              : item
                          );
                        setRemoteProfilePosts(syncExact);
                        setRemoteLikedPosts(syncExact);
                        setRemoteRepostedPosts(syncExact);
                      }
                    })
                    .catch(() => {});
                }}
                onToggleRepost={(id) => {
                  const wasReposted = repostedIds.includes(id);
                  const next = wasReposted
                    ? repostedIds.filter((i) => i !== id)
                    : Array.from(new Set([...repostedIds, id]));
                  setRepostedIds(next);
                  socialStore.saveRepostedIds(next);

                  const delta = wasReposted ? -1 : 1;
                  const updateRepostCount = (list: SocialPost[]) =>
                    list.map((item) =>
                      item.id === id
                        ? {
                            ...item,
                            repostsCount: Math.max(
                              0,
                              item.repostsCount + delta
                            ),
                          }
                        : item
                    );
                  setRemoteProfilePosts(updateRepostCount);
                  setRemoteLikedPosts(updateRepostCount);
                  setRemoteRepostedPosts((prev) => {
                    if (wasReposted) {
                      return prev.filter((item) => item.id !== id);
                    }
                    const updatedPost = {
                      ...post,
                      repostsCount: Math.max(0, post.repostsCount + 1),
                    };
                    return prev.some((item) => item.id === id)
                      ? updateRepostCount(prev)
                      : [updatedPost, ...prev];
                  });
                  setPosts((prev) => {
                    const updated = updateRepostCount(prev);
                    socialStore.savePosts(updated);
                    return updated;
                  });

                  showInteractionToast(
                    wasReposted
                      ? "Removed from your Reposts"
                      : "Reposted! Added to your Reposts tab"
                  );

                  void fetch(`/api/posts/${encodeURIComponent(id)}/interactions`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "repost",
                      enabled: !wasReposted,
                    }),
                  })
                    .then((res) => (res.ok ? res.json() : null))
                    .then((data: { repostsCount?: number } | null) => {
                      if (data && typeof data.repostsCount === "number") {
                        const exact = data.repostsCount;
                        const syncExact = (list: SocialPost[]) =>
                          list.map((item) =>
                            item.id === id
                              ? { ...item, repostsCount: exact }
                              : item
                          );
                        setRemoteProfilePosts(syncExact);
                        setRemoteLikedPosts(syncExact);
                        setRemoteRepostedPosts(syncExact);
                      }
                    })
                    .catch(() => {});
                }}
                onToggleSave={(id) => {
                  const next = savedPostIds.includes(id)
                    ? savedPostIds.filter((i) => i !== id)
                    : [...savedPostIds, id];
                  setSavedPostIds(next);
                  socialStore.saveSavedPostIds(next);
                }}
                onToggleFollow={toggleFollow}
                onAddComment={(id, content) => {
                  const optimisticComment = {
                    id: `c-${Date.now()}`,
                    authorName: settings.displayName,
                    authorHandle: settings.currentUsername,
                    authorAvatar: settings.avatarUrl || "",
                    content,
                    createdAt: "Just now",
                  };
                  setRemoteProfilePosts((prev) =>
                    prev.map((p) =>
                      p.id === id
                        ? {
                            ...p,
                            commentsCount: (p.commentsCount || 0) + 1,
                            comments: [...p.comments, optimisticComment],
                          }
                        : p
                    )
                  );
                  setPosts((prev) => {
                    const updated = prev.map((p) =>
                      p.id === id
                        ? {
                            ...p,
                            commentsCount: (p.commentsCount || 0) + 1,
                            comments: [...p.comments, optimisticComment],
                          }
                        : p
                    );
                    socialStore.savePosts(updated);
                    return updated;
                  });

                  void fetch(`/api/posts/${encodeURIComponent(id)}/interactions`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "comment", content }),
                  })
                    .then((res) => (res.ok ? res.json() : null))
                    .then((data: { commentsCount?: number } | null) => {
                      if (data && typeof data.commentsCount === "number") {
                        const exact = data.commentsCount;
                        setRemoteProfilePosts((prev) =>
                          prev.map((item) =>
                            item.id === id
                              ? { ...item, commentsCount: exact }
                              : item
                          )
                        );
                      }
                    })
                    .catch(() => {});
                }}
                onHidePost={() => {}}
                onReportPost={() => {}}
                onDeletePost={(id) => {
                  const next = posts.filter((p) => p.id !== id);
                  setPosts(next);
                  socialStore.savePosts(next);
                  void fetch(`/api/posts?id=${encodeURIComponent(id)}`, {
                    method: "DELETE",
                  }).catch(() => {
                    // Best-effort remote post + storage media cleanup
                  });
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Share Profile Link Modal */}
      <ShareProfileModal
        isOpen={shareProfileOpen}
        onClose={() => setShareProfileOpen(false)}
        username={profile.username}
        displayName={profile.displayName}
        avatarUrl={profile.avatar}
        campus={profile.campus}
        isVerified={Boolean(profile.isVerified || profile.badge)}
        isBusinessVerified={Boolean(profile.isBusinessVerified)}
      />

      {/* Owner Edit Profile Modal */}
      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
          onClick={() => setEditOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-neutral-950">
                Edit Profile
              </h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="rounded-full bg-neutral-100 p-1.5 text-neutral-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProfileMediaEditor
              avatarUrl={settings.avatarUrl || ""}
              bannerUrl={settings.bannerUrl || ""}
              displayName={editName || settings.displayName}
              onChange={saveOwnerMedia}
              disabled={editSaving}
            />

            {editError && (
              <p
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
              >
                {editError}
              </p>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold text-neutral-700">
                Display Name
              </label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-neutral-700">
                Username
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-neutral-400">
                  @
                </span>
                <input
                  type="text"
                  maxLength={24}
                  value={editUsername}
                  onChange={(e) =>
                    setEditUsername(
                      e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "")
                    )
                  }
                  placeholder="your_username"
                  className="w-full rounded-xl border border-neutral-200 py-2.5 pl-8 pr-3.5 text-sm font-semibold"
                />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500">
                Shown on your profile as{" "}
                <span className="font-bold text-neutral-800">
                  @{editUsername || "username"}
                </span>{" "}
                (3–24 letters, numbers, or underscores).
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-neutral-700">
                Bio
              </label>
              <textarea
                rows={3}
                maxLength={280}
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-neutral-700">
                Website / Social Link
              </label>
              <input
                type="url"
                value={editWebsite}
                onChange={(e) => setEditWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            {profile.isBusinessVerified && (
              <div>
                <label className="mb-1 block text-xs font-bold text-neutral-700">
                  Business Category
                </label>
                <select
                  value={editBusinessCategory}
                  onChange={(e) => setEditBusinessCategory(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">Business Account</option>
                  {BUSINESS_PROFILE_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-4 py-3 text-xs font-bold">
              <span>Private Account (only followers view posts)</span>
              <button
                type="button"
                role="switch"
                aria-checked={editPrivate}
                aria-label="Private Account"
                onClick={() => setEditPrivate((prev) => !prev)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ${
                  editPrivate ? "bg-[#FCBC0C]" : "bg-neutral-300"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    editPrivate ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              disabled={editSaving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-neutral-950 py-3 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-60"
            >
              {editSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{editSaving ? "Saving..." : "Save Changes"}</span>
            </button>
          </form>
        </div>
      )}

      {/* Direct Message / Inbox Modal */}
      {messageOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
          onClick={() => setMessageOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[32rem] max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            {activeChatPeer ? (
              <>
                <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => void loadInboxConversations()}
                        aria-label="Back to messages inbox"
                        className="rounded-full bg-neutral-100 p-1.5 text-neutral-600 hover:text-neutral-950"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                    )}
                    <div
                      className={`relative h-9 w-9 shrink-0 overflow-hidden bg-neutral-100 ${
                        activeChatPeer.isBusinessVerified
                          ? "rounded-xl"
                          : "rounded-full"
                      }`}
                    >
                      <Image
                        src={activeChatPeer.avatarUrl}
                        alt={activeChatPeer.displayName}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-neutral-950">
                        {activeChatPeer.displayName}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-neutral-500">
                        @{activeChatPeer.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMessageOpen(false)}
                    aria-label="Close messages"
                    className="rounded-full bg-neutral-100 p-1.5 text-neutral-500 hover:text-neutral-950"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAFAF8] px-4 py-4">
                  {messageError && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                      {messageError}
                    </div>
                  )}

                  {messagesLoading ? (
                    <div className="flex h-full items-center justify-center text-xs font-semibold text-neutral-500">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading conversation...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-[#A36D00]">
                        <MessageCircle className="h-5 w-5" />
                      </div>
                      <p className="mt-3 text-sm font-extrabold text-neutral-950">
                        Say hello to {activeChatPeer.displayName}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Start a direct conversation about collaborations, campus
                        updates, or opportunities.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${msg.fromMe ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                            msg.fromMe
                              ? "rounded-br-sm bg-neutral-950 text-white"
                              : "rounded-bl-sm border border-neutral-200 bg-white text-neutral-900"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={(e) => void handleSendMessage(e)}
                  className="flex items-center gap-2 border-t border-neutral-200 bg-white px-4 py-3"
                >
                  <input
                    type="text"
                    value={messageDraft}
                    onChange={(e) => setMessageDraft(e.target.value)}
                    placeholder={`Message @${activeChatPeer.username}...`}
                    maxLength={1000}
                    className="flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-4 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    disabled={!messageDraft.trim() || messageSending}
                    aria-label="Send message"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-white transition hover:bg-neutral-800 disabled:opacity-40"
                  >
                    {messageSending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </form>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C]">
                      <MessageCircle className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-neutral-950">
                        Messages
                      </p>
                      <p className="text-[11px] font-medium text-neutral-500">
                        Direct messages for @{profile.username}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMessageOpen(false)}
                    aria-label="Close messages"
                    className="rounded-full bg-neutral-100 p-1.5 text-neutral-500 hover:text-neutral-950"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form
                  onSubmit={(e) => void handleStartNewChat(e)}
                  className="flex items-center gap-2 border-b border-neutral-200 bg-white px-4 py-3"
                >
                  <input
                    type="text"
                    value={newChatUsername}
                    onChange={(e) => setNewChatUsername(e.target.value)}
                    placeholder="Start new chat by @username..."
                    className="flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    className="rounded-full bg-neutral-950 px-3.5 py-2 text-[11px] font-extrabold text-white transition hover:bg-neutral-800"
                  >
                    Open
                  </button>
                </form>

                <div className="flex-1 space-y-2 overflow-y-auto bg-[#FAFAF8] p-4">
                  {messageError && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
                      {messageError}
                    </div>
                  )}

                  {inboxLoading ? (
                    <div className="flex h-full items-center justify-center text-xs font-semibold text-neutral-500">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading messages...
                    </div>
                  ) : inboxConversations.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-[#A36D00]">
                        <MessageCircle className="h-5 w-5" />
                      </div>
                      <p className="mt-3 text-sm font-extrabold text-neutral-950">
                        No messages yet
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Enter any Jomvera @username above or tap Message on any
                        profile card to start chatting.
                      </p>
                    </div>
                  ) : (
                    inboxConversations.map((conv) => (
                      <button
                        key={conv.username}
                        type="button"
                        onClick={() =>
                          void loadThreadForPeer({
                            username: conv.username,
                            displayName: conv.displayName,
                            avatarUrl: conv.avatarUrl,
                            isBusinessVerified: conv.isBusinessVerified,
                          })
                        }
                        className="flex w-full items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 text-left transition hover:border-neutral-400"
                      >
                        <div
                          className={`relative h-10 w-10 shrink-0 overflow-hidden bg-neutral-100 ${
                            conv.isBusinessVerified
                              ? "rounded-xl"
                              : "rounded-full"
                          }`}
                        >
                          <Image
                            src={conv.avatarUrl}
                            alt={conv.displayName}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="inline-flex min-w-0 items-center gap-1 truncate text-xs font-extrabold text-neutral-950">
                              <span className="truncate">
                                {conv.displayName}
                              </span>
                              {conv.isVerified && (
                                <VerifiedTick
                                  variant={
                                    conv.isBusinessVerified
                                      ? "business"
                                      : "creator"
                                  }
                                  className="h-3.5 w-3.5"
                                />
                              )}
                            </p>
                            {conv.unreadCount > 0 && (
                              <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[10px] font-extrabold text-white">
                                {conv.unreadCount}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                            {conv.fromMe ? "You: " : ""}
                            {conv.lastMessage}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Followers & Following User Cards Modal */}
      {connectionsModalTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${profile.displayName} ${connectionsModalTab}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/70 p-3 backdrop-blur-xs sm:p-4"
          onClick={() => setConnectionsModalTab(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="border-b border-neutral-200 px-4 pt-4 pb-3 sm:px-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-base font-black text-neutral-950">
                      {profile.displayName}
                    </h3>
                    {profile.isVerified && (
                      <VerifiedTick
                        variant={
                          profile.isBusinessVerified ? "business" : "creator"
                        }
                        className="h-4 w-4 shrink-0"
                      />
                    )}
                  </div>
                  <p className="truncate text-[11px] font-semibold text-neutral-500">
                    @{profile.username}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConnectionsModalTab(null)}
                  aria-label="Close followers and following card"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 transition hover:bg-neutral-950 hover:text-[#FCBC0C] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Followers / Following Switcher Tabs */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-1">
                <button
                  type="button"
                  onClick={() => void loadConnections("followers")}
                  className={`rounded-xl px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                    connectionsModalTab === "followers"
                      ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  Followers (
                  {(remoteFollowLoaded
                    ? profile.followersCount
                    : profile.followersCount +
                      (isFollowing && !isOwner ? 1 : 0)
                  ).toLocaleString()}
                  )
                </button>
                <button
                  type="button"
                  onClick={() => void loadConnections("following")}
                  className={`rounded-xl px-3 py-2 text-xs font-extrabold transition cursor-pointer ${
                    connectionsModalTab === "following"
                      ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  Following ({profile.followingCount.toLocaleString()})
                </button>
              </div>

              {/* Search Filter */}
              {!connectionsRestricted && connectionsUsers.length > 0 && (
                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={connectionsQuery}
                    onChange={(e) => setConnectionsQuery(e.target.value)}
                    placeholder={`Search ${connectionsModalTab}...`}
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2 pl-9 pr-3 text-xs text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white"
                  />
                </div>
              )}
            </div>

            {/* Connections List Cards */}
            <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#FAFAF8] p-3.5 sm:p-4">
              {connectionsError && (
                <p
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                >
                  {connectionsError}
                </p>
              )}

              {connectionsLoading ? (
                <div className="flex flex-col items-center justify-center py-12 text-xs font-semibold text-neutral-500">
                  <Loader2 className="h-5 w-5 animate-spin text-[#E5A00D]" />
                  <span className="mt-2">
                    Loading {connectionsModalTab}...
                  </span>
                </div>
              ) : connectionsRestricted ? (
                <div className="rounded-2xl border border-neutral-200 bg-white px-5 py-10 text-center">
                  <Lock className="mx-auto h-7 w-7 text-neutral-400" />
                  <p className="mt-2.5 text-sm font-extrabold text-neutral-950">
                    This account is private
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    Follow @{profile.username} to view their followers and
                    following list.
                  </p>
                </div>
              ) : filteredConnections.length === 0 ? (
                <div className="rounded-2xl border border-neutral-200 bg-white px-5 py-10 text-center">
                  <Users className="mx-auto h-7 w-7 text-neutral-400" />
                  <p className="mt-2.5 text-sm font-extrabold text-neutral-950">
                    {connectionsQuery.trim()
                      ? "No matching users found"
                      : connectionsModalTab === "followers"
                        ? "No followers yet"
                        : "Not following anyone yet"}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {connectionsQuery.trim()
                      ? "Try searching another name or @username."
                      : connectionsModalTab === "followers"
                        ? `People who follow @${profile.username} will appear here.`
                        : `Accounts @${profile.username} follows will appear here.`}
                  </p>
                </div>
              ) : (
                filteredConnections.map((person) => {
                  const personFollowing = person.isFollowingByViewer;
                  const isBusy =
                    followBusyHandle === person.username.toLowerCase();

                  return (
                    <div
                      key={person.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-2xs transition hover:border-neutral-300"
                    >
                      <Link
                        href={`/${encodeURIComponent(person.username)}/profile`}
                        onClick={() => setConnectionsModalTab(null)}
                        className="flex min-w-0 flex-1 items-center gap-3"
                      >
                        <UserAvatar
                          src={person.avatarUrl}
                          name={person.displayName}
                          handle={person.username}
                          shape={
                            person.isBusinessVerified ? "business" : "circle"
                          }
                          className="h-11 w-11 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <p className="truncate text-xs font-extrabold text-neutral-950 hover:underline sm:text-sm">
                              {person.displayName}
                            </p>
                            {person.isVerified && (
                              <VerifiedTick
                                variant={
                                  person.isBusinessVerified
                                    ? "business"
                                    : "creator"
                                }
                                className="h-3.5 w-3.5 shrink-0"
                              />
                            )}
                          </div>
                          <p className="truncate text-[11px] font-semibold text-neutral-500">
                            @{person.username}
                            {person.campus ? ` · ${person.campus}` : ""}
                          </p>
                          {person.bio && (
                            <p className="mt-0.5 truncate text-[11px] text-neutral-600">
                              {person.bio}
                            </p>
                          )}
                        </div>
                      </Link>

                      {!person.isCurrentUser && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void toggleFollow(person.username)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition cursor-pointer disabled:opacity-60 ${
                            personFollowing
                              ? "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100"
                              : "bg-neutral-950 text-[#FCBC0C] hover:bg-neutral-800"
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : personFollowing ? (
                            <UserCheck className="h-3 w-3" />
                          ) : (
                            <UserPlus className="h-3 w-3" />
                          )}
                          <span>
                            {personFollowing ? "Following" : "Follow"}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Profile Picture & Cover Picture Card Lightbox */}
      {activePhotoCard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            activePhotoCard === "avatar"
              ? `${profile.displayName} profile photo`
              : `${profile.displayName} cover photo`
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/85 p-3 backdrop-blur-md sm:p-6"
          onClick={() => setActivePhotoCard(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl transition-all ${
              activePhotoCard === "cover" ? "max-w-3xl" : "max-w-md"
            }`}
          >
            {/* Card Header */}
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-black text-neutral-950">
                    {profile.displayName}
                  </p>
                  {profile.isVerified && (
                    <VerifiedTick
                      variant={
                        profile.isBusinessVerified ? "business" : "creator"
                      }
                      className="h-4 w-4 shrink-0"
                    />
                  )}
                </div>
                <p className="truncate text-[11px] font-semibold text-neutral-500">
                  @{profile.username} ·{" "}
                  {activePhotoCard === "avatar"
                    ? "Profile Photo"
                    : "Cover Photo"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePhotoCard(null)}
                aria-label="Close photo card"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition hover:bg-neutral-950 hover:text-[#FCBC0C] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Full-Resolution Photo Stage */}
            <div className="flex items-center justify-center bg-neutral-950 p-3 sm:p-5">
              {activePhotoCard === "avatar" && !profile.avatar ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <UserAvatar
                    src={null}
                    name={profile.displayName}
                    handle={profile.username}
                    shape={profile.isBusinessVerified ? "business" : "circle"}
                    className="h-32 w-32"
                  />
                  <p className="mt-4 text-xs font-bold text-neutral-300">
                    No profile photo uploaded yet
                  </p>
                </div>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={
                    activePhotoCard === "avatar"
                      ? profile.avatar
                      : profile.banner
                  }
                  alt={
                    activePhotoCard === "avatar"
                      ? `${profile.displayName} profile photo`
                      : `${profile.displayName} cover photo`
                  }
                  className={`max-h-[68vh] w-full object-contain ${
                    activePhotoCard === "avatar"
                      ? "max-w-sm rounded-2xl"
                      : "rounded-xl"
                  }`}
                />
              )}
            </div>

            {/* Quick Switcher & Owner Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-[#FAFAF8] px-4 py-3 sm:px-5">
              <div className="inline-flex rounded-full border border-neutral-200 bg-white p-0.5 text-[11px] font-extrabold">
                <button
                  type="button"
                  onClick={() => setActivePhotoCard("avatar")}
                  className={`rounded-full px-3 py-1 transition cursor-pointer ${
                    activePhotoCard === "avatar"
                      ? "bg-neutral-950 text-[#FCBC0C]"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  Profile Pic
                </button>
                <button
                  type="button"
                  onClick={() => setActivePhotoCard("cover")}
                  className={`rounded-full px-3 py-1 transition cursor-pointer ${
                    activePhotoCard === "cover"
                      ? "bg-neutral-950 text-[#FCBC0C]"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  Cover Pic
                </button>
              </div>

              <div className="flex items-center gap-2">
                {isOwner && (
                  <Link
                    href="/settings"
                    onClick={() => setActivePhotoCard(null)}
                    className="rounded-full bg-[#FCBC0C] px-3.5 py-1.5 text-[11px] font-black text-neutral-950 transition hover:bg-[#eab008]"
                  >
                    Change Photo
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setActivePhotoCard(null)}
                  className="rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-800 transition hover:bg-neutral-100 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function CreatorProfilePage(props: CreatorProfilePageProps) {
  return <CreatorProfileContent {...props} />;
}
