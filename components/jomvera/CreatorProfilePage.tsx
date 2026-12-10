"use client";

import React, {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import Image from "next/image";
import AppShell from "@/components/jomvera/AppShell";
import PostCard from "@/components/jomvera/PostCard";
import ProfileMediaEditor from "@/components/jomvera/ProfileMediaEditor";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import {
  mergeAuthenticatedProfile,
  socialStore,
} from "@/lib/jomvera-store";
import { isPostExpired } from "@/lib/media/video-expiry-helpers";
import { OPPORTUNITIES } from "@/lib/jomvera-data";
import { BUSINESS_PROFILE_CATEGORIES } from "@/types/database";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Globe,
  Lock,
  MapPin,
  Settings,
  X,
  Edit3,
  MessageCircle,
  Send,
  Loader2,
} from "lucide-react";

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

type ProfileTab = "posts" | "reposts" | "likes" | "saved";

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
  const rawUsername = username.toLowerCase();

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
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [profileSyncError, setProfileSyncError] = useState("");
  const [databaseVerified, setDatabaseVerified] = useState(false);
  const [databaseSubscriptionTier, setDatabaseSubscriptionTier] = useState<
    string | null
  >(null);
  const [databaseBusinessCategory, setDatabaseBusinessCategory] = useState<
    string | null
  >(null);
  const [remoteMedia, setRemoteMedia] = useState<{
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
      username: rawUsername,
      displayName: isOwner
        ? settings.displayName
        : remoteMedia.fullName || `@${rawUsername}`,
      avatar:
        (isOwner ? settings.avatarUrl : "") ||
        remoteMedia.avatarUrl ||
        "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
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

  const isFollowing = following.includes(profile.username);
  // Strict privacy guard: private account content is hidden unless viewer is owner or accepted follower
  const canViewContent = !profile.isPrivate || isOwner || isFollowing;

  const userPosts = useMemo(() => {
    if (!canViewContent) return [];
    return posts.filter(
      (p) =>
        !p.deletedAt &&
        !isPostExpired(p) &&
        p.contentType !== "long_video" &&
        p.authorHandle.toLowerCase() === profile.username.toLowerCase()
    );
  }, [posts, profile.username, canViewContent]);

  const tabPosts = useMemo(() => {
    const isAllowedPost = (p: (typeof posts)[number]) =>
      !p.deletedAt && !isPostExpired(p) && p.contentType !== "long_video";

    if (activeTab === "reposts") {
      return isOwner
        ? posts.filter((p) => isAllowedPost(p) && repostedIds.includes(p.id))
        : [];
    }
    if (activeTab === "likes") {
      return isOwner
        ? posts.filter((p) => isAllowedPost(p) && likedIds.includes(p.id))
        : [];
    }
    if (activeTab === "saved") {
      return isOwner
        ? posts.filter((p) => isAllowedPost(p) && savedPostIds.includes(p.id))
        : [];
    }
    return userPosts;
  }, [
    userPosts,
    posts,
    likedIds,
    repostedIds,
    savedPostIds,
    isOwner,
    activeTab,
  ]);

  // Edit profile local form
  const [editName, setEditName] = useState(profile.displayName);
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
          setRemoteMedia({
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
    setEditSaving(true);
    setEditError("");

    const updatedSettings = {
      ...settings,
      displayName: editName.trim() || settings.displayName,
      bio: editBio.trim(),
      website: editWebsite.trim(),
      businessCategory: editBusinessCategory.trim(),
      isPrivate: editPrivate,
    };
    setSettings(updatedSettings);
    socialStore.saveSettings(updatedSettings);

    const updatedCreators = creators.map((c) =>
      c.username.toLowerCase() === rawUsername
        ? {
            ...c,
            displayName: updatedSettings.displayName,
            bio: updatedSettings.bio,
            website: updatedSettings.website,
            isPrivate: updatedSettings.isPrivate,
          }
        : c
    );
    setCreators(updatedCreators);
    socialStore.saveCreators(updatedCreators);

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: updatedSettings.displayName,
          bio: updatedSettings.bio,
          website_url: updatedSettings.website,
          ...(profile.isBusinessVerified
            ? { business_category: updatedSettings.businessCategory || null }
            : {}),
          is_private: updatedSettings.isPrivate,
        }),
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Unable to update profile.");
      }
      setEditOpen(false);
    } catch (err: unknown) {
      setEditError(
        err instanceof Error ? err.message : "Unable to update profile."
      );
    } finally {
      setEditSaving(false);
    }
  };

  const toggleFollow = (handle: string) => {
    setFollowing((prev) => {
      const next = prev.includes(handle)
        ? prev.filter((h) => h !== handle)
        : [...prev, handle];
      socialStore.saveFollowing(next);
      return next;
    });
  };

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
    setMessageOpen(true);
    if (isOwner) {
      await loadInboxConversations();
      return;
    }
    await loadThreadForPeer({
      username: profile.username,
      displayName: profile.displayName,
      avatarUrl: profile.avatar,
      isBusinessVerified: profile.isBusinessVerified,
    });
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
      avatarUrl:
        existingConv?.avatarUrl ||
        "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80",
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

        <div className="relative w-full aspect-[3/1] min-h-36 max-h-80 overflow-hidden rounded-[2.25rem] bg-neutral-900 shadow-sm sm:rounded-[2.5rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile.banner}
            alt="Profile banner"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute -right-10 -top-14 h-48 w-48 rounded-full bg-[#FCBC0C]/20 blur-3xl" />
          <div className="absolute inset-0 bg-gradient-to-br from-neutral-950/55 via-neutral-950/10 to-[#FCBC0C]/25" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-neutral-950/45 to-transparent" />
          <div
            className={`absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-white backdrop-blur-sm sm:bottom-5 sm:left-6 ${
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
                <MapPin className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>Campus profile</span>
              </>
            )}
          </div>
        </div>

        <section className="relative mx-2 -mt-12 rounded-[2rem] border border-white/75 bg-white/70 p-4 shadow-[0_24px_70px_rgba(15,23,42,0.14)] backdrop-blur-2xl sm:mx-5 sm:-mt-16 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            {/* Square-rounded brand avatar for Verified Business Profiles (X / Moniepoint style), circle for personal/creator accounts */}
            <div
              className={`relative -mt-12 flex h-24 w-24 shrink-0 items-center justify-center p-1.5 shadow-xl backdrop-blur-xl sm:-mt-14 sm:h-28 sm:w-28 ${
                profile.isBusinessVerified
                  ? "rounded-[1.6rem] border-2 border-blue-200 bg-white/90"
                  : "rounded-full border border-white/80 bg-white/45"
              }`}
            >
              <Image
                src={profile.avatar}
                alt={profile.displayName}
                width={96}
                height={96}
                unoptimized
                className={`h-full w-full border border-white/80 bg-white object-cover ${
                  profile.isBusinessVerified ? "rounded-[1.25rem]" : "rounded-full"
                }`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 self-end pb-1">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditName(profile.displayName);
                      setEditBio(profile.bio);
                      setEditWebsite(profile.website || "");
                      setEditBusinessCategory(profile.businessCategory || "");
                      setEditPrivate(profile.isPrivate);
                      setEditError("");
                      setEditOpen(true);
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-extrabold text-neutral-950 transition hover:bg-neutral-50 sm:px-4"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit profile</span>
                  </button>
                  <Link
                    href="/settings"
                    aria-label="Privacy and account settings"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 transition hover:bg-neutral-50"
                  >
                    <Settings className="h-4 w-4" />
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void handleOpenMessages()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-950 transition hover:bg-neutral-50"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFollow(profile.username)}
                    className={`rounded-full px-5 py-2 text-xs font-extrabold transition ${
                      isFollowing
                        ? "min-h-10 border border-neutral-300 bg-white px-5 text-neutral-950"
                        : "min-h-10 bg-neutral-950 px-5 text-white hover:bg-neutral-800"
                    }`}
                  >
                    {isFollowing ? "Following" : "Follow"}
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
            <p className="mt-1 text-xs font-semibold text-neutral-500">
              @{profile.username}
            </p>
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

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            {[
              { label: "Posts", value: userPosts.length },
              {
                label: "Followers",
                value: profile.followersCount + (isFollowing && !isOwner ? 1 : 0),
              },
              { label: "Following", value: profile.followingCount },
            ].map((stat) => (
              <p key={stat.label} className="whitespace-nowrap">
                <span className="font-black text-neutral-950">
                  {stat.value.toLocaleString()}
                </span>{" "}
                <span className="font-semibold text-neutral-500">
                  {stat.label}
                </span>
              </p>
            ))}
          </div>

          {isOwner && (
            <div
              className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                profile.isBusinessVerified
                  ? "border-blue-200 bg-blue-50/75"
                  : "border-amber-200 bg-amber-50/70"
              }`}
            >
              <div>
                <p className="text-xs font-extrabold text-neutral-950">
                  {profile.isBusinessVerified
                    ? "Verified Business Profile active"
                    : profile.isVerified
                      ? "Verified subscription active"
                      : "Upgrade your account"}
                </p>
                <p className="mt-1 text-[11px] text-neutral-600">
                  {profile.isBusinessVerified
                    ? `Your account runs as a Verified Business Profile${profile.businessCategory ? ` (${profile.businessCategory})` : ""} with the square brand avatar & royal blue badge.`
                    : profile.isVerified
                      ? BUSINESS_SUBSCRIPTION_ENABLED
                        ? "Manage your Creator Pro renewal or convert your account to a Business Profile."
                        : "Manage your Jomvera Creator Pro subscription and renewal."
                      : BUSINESS_SUBSCRIPTION_ENABLED
                        ? "Get Creator Pro (₦3,500/mo) or turn this normal account into a Verified Business Profile (₦5,000/mo)."
                        : "Subscribe to Jomvera Creator Pro (₦3,500/mo) to unlock the verified yellow badge and Creator Studio analytics."}
                </p>
              </div>
              <Link
                href={
                  profile.isBusinessVerified || !BUSINESS_SUBSCRIPTION_ENABLED
                    ? "/subscriptions"
                    : "/subscriptions#business-profile"
                }
                className={`rounded-full px-4 py-2 text-[11px] font-bold text-white ${
                  profile.isBusinessVerified
                    ? "bg-[#2563EB] hover:bg-[#1D4ED8]"
                    : "bg-neutral-950 hover:bg-neutral-800"
                }`}
              >
                {profile.isVerified
                  ? "Manage subscriptions"
                  : BUSINESS_SUBSCRIPTION_ENABLED
                    ? "Turn into Business / Subscribe"
                    : "Get Creator Pro"}
              </Link>
            </div>
          )}
        </section>

        {/* Content Tabs */}
        <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-sm sm:gap-2 sm:p-2">
          {(
            [
              { id: "posts", label: "Posts" },
              { id: "reposts", label: "Reposts" },
              { id: "likes", label: "Likes" },
              { id: "saved", label: "Saved" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={activeTab === tab.id}
              className={`min-h-10 min-w-0 whitespace-nowrap rounded-xl px-1.5 py-2.5 text-[10px] font-extrabold transition sm:px-3 sm:text-xs ${
                activeTab === tab.id
                  ? "bg-neutral-950 text-white shadow-sm"
                  : "text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Area with Private Account Protection */}
        {!canViewContent ? (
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
                onToggleLike={(id) => {
                  const next = likedIds.includes(id)
                    ? likedIds.filter((i) => i !== id)
                    : [...likedIds, id];
                  setLikedIds(next);
                  socialStore.saveLikedIds(next);
                }}
                onToggleRepost={(id) => {
                  const next = repostedIds.includes(id)
                    ? repostedIds.filter((i) => i !== id)
                    : [...repostedIds, id];
                  setRepostedIds(next);
                  socialStore.saveRepostedIds(next);
                  const isReposting = !repostedIds.includes(id);
                  const updatedPosts = posts.map((post) =>
                    post.id === id
                      ? {
                          ...post,
                          repostsCount: Math.max(
                            0,
                            post.repostsCount + (isReposting ? 1 : -1)
                          ),
                        }
                      : post
                  );
                  setPosts(updatedPosts);
                  socialStore.savePosts(updatedPosts);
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
                  const next = posts.map((p) =>
                    p.id === id
                      ? {
                          ...p,
                          comments: [
                            ...p.comments,
                            {
                              id: `c-${Date.now()}`,
                              authorName: settings.displayName,
                              authorHandle: settings.currentUsername,
                              authorAvatar: profile.avatar,
                              content,
                              createdAt: "Just now",
                            },
                          ],
                        }
                      : p
                  );
                  setPosts(next);
                  socialStore.savePosts(next);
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
    </AppShell>
  );
}

export default function CreatorProfilePage(props: CreatorProfilePageProps) {
  return <CreatorProfileContent {...props} />;
}
