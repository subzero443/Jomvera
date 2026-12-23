"use client";

import {
  INITIAL_CREATORS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SOCIAL_POSTS,
  CreatorSummary,
  SocialNotification,
  SocialPost,
} from "./jomvera-social";
import {
  INITIAL_BUSINESSES,
  INITIAL_CAMPUS_EVENTS,
  BusinessProfile,
  CampusEventItem,
} from "./jomvera-businesses";

import type { SubscriptionTier } from "@/types/database";

export interface UserSettingsState {
  currentUsername: string;
  displayName: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  isVerified: boolean;
  subscriptionTier?: SubscriptionTier;
  businessCategory?: string;
  bio: string;
  campus: string;
  website: string;
  avatarUrl?: string;
  bannerUrl?: string;
  isPrivate: boolean;
  notificationPrefs: {
    follow: boolean;
    like: boolean;
    comment: boolean;
    repost: boolean;
    mention: boolean;
  };
  blockedUsernames: string[];
  accountDeleted: boolean;
}

const KEYS = {
  posts: "jomvera_social_posts_v2",
  liked: "jomvera_liked_posts_v1",
  reposted: "jomvera_reposted_posts_v1",
  savedPosts: "jomvera_saved_posts_v1",
  savedOpps: "jomvera_saved_opps_v1",
  oppStatuses: "jomvera_opp_statuses_v1",
  aiOppProfile: "jomvera_ai_opp_profile_v1",
  hidden: "jomvera_hidden_posts_v1",
  following: "jomvera_following_v1",
  creators: "jomvera_creators_v1",
  businesses: "jomvera_businesses_v1",
  events: "jomvera_events_v1",
  notifications: "jomvera_notifications_v1",
  settings: "jomvera_settings_v1",
  draft: "jomvera_create_draft_v1",
};

export const DEFAULT_SETTINGS: UserSettingsState = {
  currentUsername: "member",
  displayName: "Jomvera Member",
  email: "",
  isVerified: false,
  subscriptionTier: "STANDARD",
  businessCategory: "",
  bio: "",
  campus: "",
  website: "",
  avatarUrl: "",
  bannerUrl: "",
  isPrivate: false,
  notificationPrefs: {
    follow: true,
    like: true,
    comment: true,
    repost: true,
    mention: true,
  },
  blockedUsernames: [],
  accountDeleted: false,
};

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export const socialStore = {
  getPosts(): SocialPost[] {
    return readJson<SocialPost[]>(KEYS.posts, INITIAL_SOCIAL_POSTS).filter(
      (p) => !p.deletedAt
    );
  },
  savePosts(posts: SocialPost[]) {
    writeJson(KEYS.posts, posts);
  },
  getLikedIds(): string[] {
    return readJson<string[]>(KEYS.liked, []);
  },
  saveLikedIds(ids: string[]) {
    writeJson(KEYS.liked, ids);
  },
  getRepostedIds(): string[] {
    return readJson<string[]>(KEYS.reposted, []);
  },
  saveRepostedIds(ids: string[]) {
    writeJson(KEYS.reposted, ids);
  },
  getSavedPostIds(): string[] {
    return readJson<string[]>(KEYS.savedPosts, ["sp-2"]);
  },
  saveSavedPostIds(ids: string[]) {
    writeJson(KEYS.savedPosts, ids);
  },
  getSavedOppIds(): string[] {
    return readJson<string[]>(KEYS.savedOpps, ["canada-scholarship"]);
  },
  saveSavedOppIds(ids: string[]) {
    writeJson(KEYS.savedOpps, ids);
  },
  getBusinesses(): BusinessProfile[] {
    return readJson<BusinessProfile[]>(KEYS.businesses, INITIAL_BUSINESSES);
  },
  saveBusinesses(items: BusinessProfile[]) {
    writeJson(KEYS.businesses, items);
  },
  getEvents(): CampusEventItem[] {
    return readJson<CampusEventItem[]>(KEYS.events, INITIAL_CAMPUS_EVENTS);
  },
  saveEvents(items: CampusEventItem[]) {
    writeJson(KEYS.events, items);
  },
  getHiddenIds(): string[] {
    return readJson<string[]>(KEYS.hidden, []);
  },
  saveHiddenIds(ids: string[]) {
    writeJson(KEYS.hidden, ids);
  },
  getFollowing(): string[] {
    return readJson<string[]>(KEYS.following, ["jomvera_opps", "amara_designs"]);
  },
  saveFollowing(handles: string[]) {
    writeJson(KEYS.following, handles);
  },
  getCreators(): CreatorSummary[] {
    return readJson<CreatorSummary[]>(KEYS.creators, INITIAL_CREATORS);
  },
  saveCreators(creators: CreatorSummary[]) {
    writeJson(KEYS.creators, creators);
  },
  getNotifications(): SocialNotification[] {
    return readJson<SocialNotification[]>(
      KEYS.notifications,
      INITIAL_NOTIFICATIONS
    );
  },
  saveNotifications(items: SocialNotification[]) {
    writeJson(KEYS.notifications, items);
  },
  getSettings(): UserSettingsState {
    const settings = readJson<UserSettingsState>(KEYS.settings, DEFAULT_SETTINGS);
    if (
      settings.currentUsername?.toLowerCase() === "tobi_unilag" &&
      settings.email?.toLowerCase() === "tobi@unilag.edu.ng"
    ) {
      writeJson(KEYS.settings, DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    return settings;
  },
  saveSettings(settings: UserSettingsState) {
    writeJson(KEYS.settings, settings);
  },
  getDraft<T>(fallback: T): T {
    return readJson<T>(KEYS.draft, fallback);
  },
  saveDraft<T>(draft: T) {
    writeJson(KEYS.draft, draft);
  },
  clearDraft() {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(KEYS.draft);
    }
  },
  getOppStatuses(): Record<string, "not_applied" | "saved" | "in_progress" | "applied"> {
    return readJson<Record<string, "not_applied" | "saved" | "in_progress" | "applied">>(
      KEYS.oppStatuses,
      {}
    );
  },
  saveOppStatuses(
    statuses: Record<string, "not_applied" | "saved" | "in_progress" | "applied">
  ) {
    writeJson(KEYS.oppStatuses, statuses);
  },
  getAiOppProfile<T>(fallback: T): T {
    return readJson<T>(KEYS.aiOppProfile, fallback);
  },
  saveAiOppProfile<T>(profile: T) {
    writeJson(KEYS.aiOppProfile, profile);
  },
};

export interface AuthenticatedProfile {
  full_name: string | null;
  handle: string | null;
  email: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  is_verified: boolean | null;
  subscription_tier?: SubscriptionTier | null;
  business_category?: string | null;
  bio: string | null;
  campus: string | null;
  website_url: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
  is_private: boolean | null;
}

export function mergeAuthenticatedProfile(
  settings: UserSettingsState,
  profile: AuthenticatedProfile
): UserSettingsState {
  const nextUsername =
    profile.handle || profile.email?.split("@")[0] || "member";
  const isDifferentAccount =
    settings.currentUsername.toLowerCase() !== nextUsername.toLowerCase();

  return {
    ...settings,
    currentUsername: nextUsername,
    displayName: profile.full_name || "Jomvera Member",
    email: profile.email || "",
    phone:
      profile.phone !== undefined
        ? profile.phone || ""
        : isDifferentAccount
          ? ""
          : settings.phone || "",
    dateOfBirth:
      profile.date_of_birth !== undefined
        ? profile.date_of_birth || ""
        : isDifferentAccount
          ? ""
          : settings.dateOfBirth || "",
    isVerified: Boolean(profile.is_verified),
    subscriptionTier:
      profile.subscription_tier !== undefined &&
      profile.subscription_tier !== null
        ? profile.subscription_tier
        : isDifferentAccount
          ? "STANDARD"
          : settings.subscriptionTier || "STANDARD",
    businessCategory:
      profile.business_category !== undefined
        ? profile.business_category || ""
        : isDifferentAccount
          ? ""
          : settings.businessCategory || "",
    bio: profile.bio || "",
    campus: profile.campus || "",
    website: profile.website_url || "",
    avatarUrl:
      profile.avatar_url !== undefined
        ? profile.avatar_url || ""
        : isDifferentAccount
          ? ""
          : settings.avatarUrl || "",
    bannerUrl:
      profile.banner_url !== undefined
        ? profile.banner_url || ""
        : isDifferentAccount
          ? ""
          : settings.bannerUrl || "",
    isPrivate: Boolean(profile.is_private),
  };
}
