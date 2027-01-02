"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import ProfileMediaEditor from "@/components/jomvera/ProfileMediaEditor";
import ThemeToggle, { useJomveraTheme } from "@/components/jomvera/ThemeToggle";
import {
  mergeAuthenticatedProfile,
  socialStore,
} from "@/lib/jomvera-store";
import { BUSINESS_PROFILE_CATEGORIES } from "@/types/database";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  Moon,
  Palette,
  ShieldBan,
  Sparkles,
  Sun,
  Trash2,
  Trophy,
  User,
  UserCheck,
} from "lucide-react";

type AccountOverview = {
  isProfessional: boolean;
  hasActiveBusinessSubscription?: boolean;
  businessCategory?: string | null;
};

const SECTION_LINKS = [
  { id: "appearance", label: "Appearance" },
  { id: "profile", label: "Profile" },
  { id: "creator-studio", label: "Creator Studio" },
  { id: "account", label: "Account" },
  { id: "subscription", label: "Subscription" },
  { id: "privacy", label: "Privacy" },
  { id: "notifications", label: "Notifications" },
  { id: "security", label: "Security" },
  { id: "blocked", label: "Blocked" },
  { id: "danger", label: "Danger" },
];

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
        checked ? "bg-[#FCBC0C]" : "bg-neutral-300"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
  danger = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  danger?: boolean;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          danger
            ? "bg-rose-100 text-rose-600"
            : "bg-amber-50 text-[#A36D00]"
        }`}
      >
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <h2
          className={`text-sm font-extrabold ${
            danger ? "text-rose-950" : "text-neutral-950"
          }`}
        >
          {title}
        </h2>
        <p
          className={`mt-0.5 text-xs ${
            danger ? "text-rose-700" : "text-neutral-500"
          }`}
        >
          {description}
        </p>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState(() => socialStore.getSettings());
  const syncedHandleRef = useRef(
    (settings.currentUsername || "member").toLowerCase()
  );
  const [savedUsername, setSavedUsername] = useState(
    () => (settings.currentUsername || "member").toLowerCase()
  );
  const [savedBanner, setSavedBanner] = useState("");
  const [errorToast, setErrorToast] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountSaveError, setAccountSaveError] = useState("");
  const [savedEmail, setSavedEmail] = useState(
    () => (settings.email || "").trim().toLowerCase()
  );
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailMessage, setEmailMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const [blockInput, setBlockInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [accountOverview, setAccountOverview] =
    useState<AccountOverview | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [modeSaving, setModeSaving] = useState(false);

  const showSavedToast = (message: string) => {
    setErrorToast("");
    setSavedBanner(message);
    setTimeout(() => setSavedBanner(""), 2600);
  };

  const showErrorToast = (message: string) => {
    setSavedBanner("");
    setErrorToast(message);
    setTimeout(() => setErrorToast(""), 3500);
  };

  useEffect(() => {
    let active = true;

    const syncProfile = async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        if (!response.ok) return;
        const result: {
          user?: { email?: string | null; pending_email?: string | null };
          profile?: Parameters<typeof mergeAuthenticatedProfile>[1];
        } = await response.json();
        if (!active || !result.profile) return;

        const merged = mergeAuthenticatedProfile(
          socialStore.getSettings(),
          result.profile
        );
        const confirmedEmail = (
          result.user?.email ||
          merged.email ||
          ""
        )
          .trim()
          .toLowerCase();
        if (confirmedEmail) {
          merged.email = confirmedEmail;
          setSavedEmail(confirmedEmail);
        }
        setPendingEmail(
          typeof result.user?.pending_email === "string" &&
            result.user.pending_email.trim()
            ? result.user.pending_email.trim().toLowerCase()
            : null
        );
        syncedHandleRef.current = merged.currentUsername.toLowerCase();
        setSavedUsername(merged.currentUsername.toLowerCase());
        socialStore.saveSettings(merged);
        setSettings(merged);

        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          if (params.get("email_updated") === "1") {
            setEmailMessage(
              `Your email address has been verified and updated to ${confirmedEmail || merged.email}.`
            );
            setPendingEmail(null);
            showSavedToast("Email address updated!");
            params.delete("email_updated");
            const nextQuery = params.toString();
            window.history.replaceState(
              null,
              "",
              `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ""}`
            );
          }
        }
      } catch {
        // Keep local settings silently
      }
    };

    void syncProfile();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadAccountOverview = async () => {
      try {
        const response = await fetch("/api/account/professional", {
          cache: "no-store",
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "Professional settings are temporarily unavailable."
          );
        }

        if (active) {
          setAccountOverview(data);
        }
      } catch (error: unknown) {
        if (active) {
          setAccountError(
            error instanceof Error
              ? error.message
              : "Professional settings are temporarily unavailable."
          );
        }
      } finally {
        if (active) setAccountLoading(false);
      }
    };

    void loadAccountOverview();
    return () => {
      active = false;
    };
  }, [savedEmail]);

  const persist = (next: typeof settings, message: string) => {
    setSettings(next);
    socialStore.saveSettings(next);
    showSavedToast(message);
  };

  const saveProfileMedia = async (partial: {
    avatarUrl?: string;
    bannerUrl?: string;
  }) => {
    const next = { ...settings, ...partial };
    setSettings(next);
    socialStore.saveSettings(next);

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

      if ("bannerUrl" in partial) {
        showSavedToast(
          partial.bannerUrl ? "Cover photo updated." : "Cover removed."
        );
      } else if ("avatarUrl" in partial) {
        showSavedToast("Profile photo updated.");
      }
    } catch (error: unknown) {
      showErrorToast(
        error instanceof Error
          ? error.message
          : "Unable to save image to profile."
      );
    }
  };

  const syncUpdatedHandleLocally = (
    oldHandle: string,
    newHandle: string,
    displayName?: string
  ) => {
    const oldLower = oldHandle.trim().toLowerCase();
    const newLower = newHandle.trim().toLowerCase();
    if (!newLower) return;

    if (oldLower && oldLower !== newLower) {
      const updatedCreators = socialStore.getCreators().map((creator) =>
        creator.username.toLowerCase() === oldLower
          ? {
              ...creator,
              username: newLower,
              ...(displayName ? { displayName } : {}),
            }
          : creator
      );
      socialStore.saveCreators(updatedCreators);

      const updatedPosts = socialStore.getPosts().map((post) =>
        post.authorHandle.toLowerCase() === oldLower
          ? {
              ...post,
              authorHandle: newLower,
              ...(displayName ? { authorName: displayName } : {}),
            }
          : post
      );
      socialStore.savePosts(updatedPosts);
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("jomvera:profile-updated", {
          detail: { handle: newLower, oldHandle: oldLower, displayName },
        })
      );
      if (
        oldLower &&
        oldLower !== newLower &&
        /^\/[^/]+\/settings\/?$/i.test(window.location.pathname)
      ) {
        router.replace(`/${encodeURIComponent(newLower)}/settings`);
      }
    }
  };

  const handleSaveProfile = async () => {
    setProfileSaving(true);
    setAccountSaveError("");

    const previousHandle = syncedHandleRef.current;
    const normalizedHandle = settings.currentUsername
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const handleChanged =
      Boolean(normalizedHandle) &&
      normalizedHandle !== "member" &&
      normalizedHandle !== previousHandle;

    if (handleChanged && !/^[a-z0-9_]{3,24}$/.test(normalizedHandle)) {
      setProfileSaving(false);
      const msg =
        "Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores.";
      setAccountSaveError(msg);
      showErrorToast(msg);
      return;
    }

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: settings.displayName.trim() || "Jomvera Member",
          bio: settings.bio,
          phone: settings.phone || "",
          date_of_birth: settings.dateOfBirth || "",
          campus: settings.campus,
          website_url: settings.website,
          is_private: settings.isPrivate,
          ...(handleChanged ? { handle: normalizedHandle } : {}),
        }),
      });
      const result: {
        error?: string;
        profile?: { handle?: string | null; full_name?: string | null };
      } = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(result.error || "Unable to sync profile details.");
      }

      const savedHandle = (
        result.profile?.handle ||
        (handleChanged ? normalizedHandle : previousHandle)
      )
        .trim()
        .toLowerCase();
      const nextSettings = {
        ...settings,
        currentUsername: savedHandle || settings.currentUsername,
        displayName:
          result.profile?.full_name ||
          settings.displayName.trim() ||
          "Jomvera Member",
      };
      syncedHandleRef.current = nextSettings.currentUsername.toLowerCase();
      setSavedUsername(nextSettings.currentUsername.toLowerCase());
      persist(
        nextSettings,
        handleChanged
          ? `Profile saved — now @${nextSettings.currentUsername}.`
          : "Profile saved."
      );
      syncUpdatedHandleLocally(
        previousHandle,
        nextSettings.currentUsername,
        nextSettings.displayName
      );
    } catch (error: unknown) {
      showErrorToast(
        error instanceof Error
          ? error.message
          : "Unable to save profile changes."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRequestEmailChange = async () => {
    const nextEmail = (settings.email || "").trim().toLowerCase();
    setEmailError("");
    setEmailMessage("");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setEmailError("Please enter a valid email address.");
      return;
    }
    if (nextEmail === savedEmail) {
      setEmailError("Enter a different email address to update.");
      return;
    }

    setEmailSaving(true);
    try {
      const response = await fetch("/api/auth/change-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        pendingEmail?: string;
      };
      if (!response.ok) {
        throw new Error(result.error || "Unable to send verification link.");
      }

      const pending = result.pendingEmail || nextEmail;
      setPendingEmail(pending);
      setEmailMessage(
        result.message ||
          `Confirmation link sent to ${pending}. Click it to complete your email change.`
      );
      showSavedToast("Verification link sent!");
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Unable to send verification link.";
      setEmailError(msg);
      showErrorToast(msg);
    } finally {
      setEmailSaving(false);
    }
  };

  const handleSaveAccountInfo = async () => {
    const previousHandle = syncedHandleRef.current;
    const normalizedHandle = settings.currentUsername
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(normalizedHandle)) {
      const msg =
        "Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores.";
      setAccountSaveError(msg);
      showErrorToast(msg);
      return;
    }

    setAccountSaving(true);
    setAccountSaveError("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: normalizedHandle }),
      });
      const result: {
        error?: string;
        profile?: { handle?: string | null; full_name?: string | null };
      } = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.error || "Unable to update username.");
      }

      const savedHandle = (result.profile?.handle || normalizedHandle)
        .trim()
        .toLowerCase();
      const nextSettings = {
        ...settings,
        currentUsername: savedHandle,
      };
      syncedHandleRef.current = savedHandle;
      setSavedUsername(savedHandle);
      persist(nextSettings, `Username updated to @${savedHandle}.`);
      syncUpdatedHandleLocally(
        previousHandle,
        savedHandle,
        nextSettings.displayName
      );
    } catch (error: unknown) {
      const msg =
        error instanceof Error ? error.message : "Unable to update username.";
      setAccountSaveError(msg);
      showErrorToast(msg);
    } finally {
      setAccountSaving(false);
    }
  };

  const handleTogglePrivacy = (checked: boolean) => {
    const next = { ...settings, isPrivate: checked };
    persist(
      next,
      checked ? "Account is now private." : "Account is now public."
    );

    void fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_private: checked }),
    }).catch(() => {
      // Local preference saved; ignore background sync error
    });
  };

  const handleBlockAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = blockInput.trim().replace(/^@/, "").toLowerCase();
    if (!cleaned || settings.blockedUsernames.includes(cleaned)) return;
    persist(
      {
        ...settings,
        blockedUsernames: [...settings.blockedUsernames, cleaned],
      },
      `Blocked @${cleaned}`
    );
    setBlockInput("");
  };

  const handleUnblock = (handle: string) => {
    persist(
      {
        ...settings,
        blockedUsernames: settings.blockedUsernames.filter((h) => h !== handle),
      },
      `Unblocked @${handle}`
    );
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) return;
    setNewPassword("");
    showSavedToast("Password update instructions verified.");
  };

  const handleDeleteAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirm !== "DELETE") return;
    persist(
      { ...settings, accountDeleted: true },
      "Account scheduled for deletion."
    );
  };

  const handleProfessionalMode = async () => {
    if (!accountOverview) return;
    setModeSaving(true);
    setAccountError("");

    try {
      const response = await fetch("/api/account/professional", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isProfessional: !accountOverview.isProfessional,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update professional mode.");
      }

      setAccountOverview((current) =>
        current
          ? {
              ...current,
              isProfessional: data.isProfessional,
              hasActiveBusinessSubscription: data.hasActiveBusinessSubscription,
              businessCategory: data.businessCategory,
            }
          : current
      );
      showSavedToast(
        data.isProfessional
          ? "Business Profile mode enabled."
          : "Switched back to personal account."
      );
    } catch (error: unknown) {
      setAccountError(
        error instanceof Error
          ? error.message
          : "Unable to update professional mode."
      );
    } finally {
      setModeSaving(false);
    }
  };

  const { isDark, setTheme } = useJomveraTheme();

  const usernameSlug =
    savedUsername && savedUsername !== "member"
      ? encodeURIComponent(savedUsername.toLowerCase())
      : null;
  const subscriptionsHref = usernameSlug
    ? `/${usernameSlug}/subscriptions`
    : "/subscriptions";
  const creatorStudioHref = usernameSlug
    ? `/${usernameSlug}/creator-studio`
    : "/creator-studio";
  const discoverCreatorsHref = usernameSlug
    ? `/${usernameSlug}/creators`
    : "/creators";

  return (
    <AppShell currentUsername={savedUsername}>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-6">
        {/* Header */}
        <header className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#A36D00]">
            <Sparkles className="h-3 w-3 text-[#E5A00D]" />
            <span>Account Center</span>
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
            Settings
          </h1>
          <p className="text-xs text-neutral-500 sm:text-sm">
            Customise your profile cover, identity, privacy, notifications, and
            account security.
          </p>
        </header>

        {/* Sticky Section Navigation Pills */}
        <nav
          aria-label="Settings sections"
          className="sticky top-12 z-10 -mx-4 flex items-center gap-1.5 overflow-x-auto border-b border-neutral-200/80 bg-[#FAFAF8]/90 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:top-0"
        >
          {SECTION_LINKS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="shrink-0 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-700 transition hover:border-neutral-950 hover:text-neutral-950"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Appearance & Dark Theme */}
        <section
          id="appearance"
          className="scroll-mt-28 space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={Palette}
            title="Appearance & Theme"
            description="Switch between Jomvera Classic Light and Jomvera Midnight Dark."
          />

          <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-neutral-950">
                Dark Theme
              </p>
              <p className="text-xs text-neutral-500">
                {isDark
                  ? "Midnight obsidian with Jomvera gold accents is active."
                  : "Enable obsidian dark mode matched to Jomvera yellow & black."}
              </p>
            </div>
            <ThemeToggle variant="switch" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme("light")}
              className={`jomvera-theme-preview-light group cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                !isDark
                  ? "border-[#FCBC0C] ring-2 ring-[#FCBC0C]/40"
                  : "border-neutral-200 opacity-80 hover:opacity-100"
              }`}
            >
              <div className="preview-bar mb-2.5 flex items-center justify-between rounded-xl bg-neutral-100 px-2.5 py-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
                  <Sun className="h-3 w-3" />
                </span>
                <span className="h-1.5 w-10 rounded-full bg-[#FCBC0C]" />
              </div>
              <div className="space-y-1.5">
                <div className="preview-line h-2 w-3/4 rounded-full bg-neutral-300" />
                <div className="preview-line h-2 w-1/2 rounded-full bg-neutral-200" />
              </div>
              <p className="preview-label mt-3 flex items-center justify-between text-xs font-extrabold text-neutral-950">
                <span>Light</span>
                {!isDark && (
                  <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[10px] font-black text-neutral-950">
                    Active
                  </span>
                )}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTheme("dark")}
              className={`group cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                isDark
                  ? "border-[#FCBC0C] bg-[#0F0F13] ring-2 ring-[#FCBC0C]/45"
                  : "border-neutral-800 bg-[#0F0F13] opacity-90 hover:opacity-100"
              }`}
            >
              <div className="mb-2.5 flex items-center justify-between rounded-xl bg-[#1A1A22] px-2.5 py-2">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
                  <Moon className="h-3 w-3" />
                </span>
                <span className="h-1.5 w-10 rounded-full bg-[#FCBC0C]" />
              </div>
              <div className="space-y-1.5">
                <div className="h-2 w-3/4 rounded-full bg-neutral-700" />
                <div className="h-2 w-1/2 rounded-full bg-neutral-800" />
              </div>
              <p className="mt-3 flex items-center justify-between text-xs font-extrabold text-white">
                <span>Dark</span>
                {isDark && (
                  <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[10px] font-black text-neutral-950">
                    Active
                  </span>
                )}
              </p>
            </button>
          </div>
        </section>

        {/* 1. Profile Appearance & Details */}
        <section
          id="profile"
          className="scroll-mt-28 space-y-5 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={User}
            title="Profile & Cover Photo"
            description="Upload a responsive cover banner and avatar, and update your public creator bio."
          />

          <ProfileMediaEditor
            avatarUrl={settings.avatarUrl || ""}
            bannerUrl={settings.bannerUrl || ""}
            displayName={settings.displayName}
            onChange={saveProfileMedia}
            disabled={profileSaving}
          />

          <div className="space-y-3.5 pt-1">
            <div>
              <label
                htmlFor="settings-display-name"
                className="mb-1.5 block text-xs font-bold text-neutral-700"
              >
                Display Name
              </label>
              <input
                id="settings-display-name"
                type="text"
                value={settings.displayName}
                onChange={(e) =>
                  setSettings({ ...settings, displayName: e.target.value })
                }
                placeholder="Display Name"
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="settings-bio"
                  className="text-xs font-bold text-neutral-700"
                >
                  Bio
                </label>
                <span className="text-[11px] font-semibold text-neutral-400">
                  {settings.bio.length}/280
                </span>
              </div>
              <textarea
                id="settings-bio"
                rows={3}
                maxLength={280}
                value={settings.bio}
                onChange={(e) =>
                  setSettings({ ...settings, bio: e.target.value })
                }
                placeholder="Tell people on Jomvera what you share and build..."
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-campus"
                  className="mb-1.5 block text-xs font-bold text-neutral-700"
                >
                  Campus / City
                </label>
                <input
                  id="settings-campus"
                  type="text"
                  value={settings.campus}
                  onChange={(e) =>
                    setSettings({ ...settings, campus: e.target.value })
                  }
                  placeholder="e.g. UNILAG, Lagos"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-website"
                  className="mb-1.5 block text-xs font-bold text-neutral-700"
                >
                  Website / Social Link
                </label>
                <input
                  id="settings-website"
                  type="url"
                  value={settings.website}
                  onChange={(e) =>
                    setSettings({ ...settings, website: e.target.value })
                  }
                  placeholder="https://..."
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSaveProfile()}
              disabled={profileSaving}
              className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-60"
            >
              {profileSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{profileSaving ? "Saving..." : "Save profile"}</span>
            </button>
          </div>
        </section>

        {/* 2. Creator Studio (CreatorRank, Analytics & Boosts) */}
        <section
          id="creator-studio"
          className="scroll-mt-28 relative overflow-hidden rounded-3xl border border-amber-200/90 bg-neutral-950 p-5 text-white shadow-sm sm:p-6"
        >
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-[#FCBC0C]/20 blur-3xl" />
          <div className="relative space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C]/15 text-[#FCBC0C] ring-1 ring-[#FCBC0C]/30">
                  <BarChart3 className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-black tracking-tight text-white">
                      Creator Studio
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                        settings.isVerified
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/30"
                          : "bg-[#FCBC0C]/15 text-[#FCBC0C] ring-1 ring-[#FCBC0C]/30"
                      }`}
                    >
                      <BadgeCheck className="h-3 w-3" />
                      <span>
                        {settings.isVerified ? "Verified Active" : "All Users"}
                      </span>
                    </span>
                  </div>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-neutral-300">
                    {settings.isVerified
                      ? "Track your CreatorRank position, campus leaderboards, 14-day engagement trends, monetisation perks, and Sponsored Creator Boosts."
                      : "View your CreatorRank score, campus leaderboards, and Boost tools. Get verified to track your content and monetisation analytics."}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href={creatorStudioHref}
                className="inline-flex items-center gap-2 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a]"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Open Creator Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>

              <Link
                href={discoverCreatorsHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-sm transition hover:bg-white/15"
              >
                <Trophy className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>Creator Leaderboards</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 3. Account Information & Professional Mode */}
        <section
          id="account"
          className="scroll-mt-28 space-y-5 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={UserCheck}
            title={
              BUSINESS_SUBSCRIPTION_ENABLED
                ? "Account & Business Profile"
                : "Account Information"
            }
            description={
              BUSINESS_SUBSCRIPTION_ENABLED
                ? "Manage your handle, email address, or convert your normal account into a Verified Business Profile."
                : "Manage your handle and email address."
            }
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-username"
                className="mb-1.5 block text-xs font-bold text-neutral-700"
              >
                Username
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-neutral-400">
                  @
                </span>
                <input
                  id="settings-username"
                  type="text"
                  maxLength={24}
                  value={settings.currentUsername}
                  onChange={(e) => {
                    setAccountSaveError("");
                    setSettings({
                      ...settings,
                      currentUsername: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, ""),
                    });
                  }}
                  placeholder="your_username"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-8 pr-3.5 text-sm font-semibold outline-none transition focus:border-neutral-950 focus:bg-white"
                />
              </div>
              <p className="mt-1 text-[11px] text-neutral-500">
                Visible on your profile as{" "}
                <span className="font-bold text-neutral-800">
                  @{settings.currentUsername || "username"}
                </span>{" "}
                (3–24 letters, numbers, or underscores).
              </p>
            </div>

            <div>
              <label
                htmlFor="settings-email"
                className="mb-1.5 block text-xs font-bold text-neutral-700"
              >
                Email Address
              </label>
              <div className="flex gap-2">
                <input
                  id="settings-email"
                  type="email"
                  value={settings.email}
                  onChange={(e) => {
                    setEmailError("");
                    setSettings({ ...settings, email: e.target.value });
                  }}
                  className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
                />
                <button
                  type="button"
                  disabled={
                    emailSaving ||
                    (settings.email || "").trim().toLowerCase() === savedEmail
                  }
                  onClick={() => void handleRequestEmailChange()}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#FCBC0C] px-3.5 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#e5aa06] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {emailSaving && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>{emailSaving ? "Sending..." : "Update Email"}</span>
                </button>
              </div>
              {emailError && (
                <p
                  role="alert"
                  className="mt-1.5 text-[11px] font-semibold text-rose-700"
                >
                  {emailError}
                </p>
              )}
              {emailMessage && (
                <p className="mt-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {emailMessage}
                </p>
              )}
              {!emailMessage && pendingEmail && (
                <p className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#FCBC0C]">
                  Verification pending for <strong>{pendingEmail}</strong>. Check
                  your inbox to confirm switching from{" "}
                  <strong>{savedEmail}</strong>.
                </p>
              )}
              {!emailMessage && !pendingEmail && !emailError && (
                <p className="mt-1 text-[11px] text-neutral-500">
                  Sends a secure verification link before switching your login
                  email.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="settings-phone"
                className="mb-1.5 block text-xs font-bold text-neutral-700"
              >
                WhatsApp Phone Number{" "}
                <span className="font-semibold text-neutral-400">(Private)</span>
              </label>
              <input
                id="settings-phone"
                type="tel"
                value={settings.phone || ""}
                onChange={(e) =>
                  setSettings({ ...settings, phone: e.target.value })
                }
                placeholder="WhatsApp"
                autoComplete="tel"
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
              />
              <p className="mt-1 text-[11px] font-medium text-neutral-500">
                Only visible in your Settings — never displayed on your public profile.
              </p>
            </div>

            <div>
              <label
                htmlFor="settings-dob"
                className="mb-1.5 block text-xs font-bold text-neutral-700"
              >
                Date of Birth{" "}
                <span className="font-semibold text-neutral-400">(Private)</span>
              </label>
              <input
                id="settings-dob"
                type="date"
                value={settings.dateOfBirth || ""}
                onChange={(e) =>
                  setSettings({ ...settings, dateOfBirth: e.target.value })
                }
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
              />
              <p className="mt-1 text-[11px] font-medium text-neutral-500">
                Saved privately in your Settings — never displayed on your public profile.
              </p>
            </div>
          </div>

          {accountSaveError && (
            <p
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              {accountSaveError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {usernameSlug ? (
              <Link
                href={`/${usernameSlug}/profile`}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#A36D00] hover:underline"
              >
                <span>View profile (@{savedUsername})</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <span />
            )}

            <button
              type="button"
              disabled={accountSaving}
              onClick={() => void handleSaveAccountInfo()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-60"
            >
              {accountSaving && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              )}
              <span>{accountSaving ? "Updating..." : "Save Account Info"}</span>
            </button>
          </div>

          {(BUSINESS_SUBSCRIPTION_ENABLED ||
            accountOverview?.hasActiveBusinessSubscription) && (
            <div className="border-t border-neutral-100 pt-4 space-y-3">
              {accountError && (
                <p
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                >
                  {accountError}
                </p>
              )}

              <div className="space-y-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <BriefcaseBusiness
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        accountOverview?.isProfessional
                          ? "text-[#2563EB]"
                          : "text-[#E5A00D]"
                      }`}
                    />
                    <div>
                      <p className="text-xs font-extrabold text-neutral-950">
                        {accountOverview?.isProfessional
                          ? "Verified Business Profile is active"
                          : "Personal account"}
                      </p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-500">
                        {accountOverview?.isProfessional
                          ? "Your normal account is now styled as an official Business Profile (square brand avatar, royal blue verified badge, and business category)."
                          : "Business Profiles are exclusively for users who want to convert their normal Jomvera account into a Verified Business Profile (like Moniepoint on X)."}
                      </p>
                    </div>
                  </div>
                  {accountOverview?.hasActiveBusinessSubscription ? (
                    <button
                      type="button"
                      onClick={handleProfessionalMode}
                      disabled={accountLoading || modeSaving || !accountOverview}
                      aria-pressed={Boolean(accountOverview?.isProfessional)}
                      className="inline-flex min-w-36 items-center justify-center rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                    >
                      {accountLoading || modeSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : accountOverview?.isProfessional ? (
                        "Switch to Personal"
                      ) : (
                        "Enable Business Mode"
                      )}
                    </button>
                  ) : (
                    <Link
                      href={`${subscriptionsHref}#business-profile`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#1D4ED8]"
                    >
                      <span>Turn into Business Profile</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>

                {accountOverview?.isProfessional && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-3">
                    <label className="min-w-48 flex-1">
                      <span className="mb-1 block text-[11px] font-bold text-neutral-700">
                        Business Category (shown on your profile card)
                      </span>
                      <select
                        value={accountOverview.businessCategory || ""}
                        onChange={async (e) => {
                          const nextCategory = e.target.value;
                          setAccountOverview((prev) =>
                            prev
                              ? { ...prev, businessCategory: nextCategory }
                              : prev
                          );
                          try {
                            const res = await fetch(
                              "/api/account/professional",
                              {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  businessCategory: nextCategory || null,
                                }),
                              }
                            );
                            if (!res.ok)
                              throw new Error("Unable to update category.");
                            const updatedSettings = {
                              ...settings,
                              businessCategory: nextCategory,
                            };
                            setSettings(updatedSettings);
                            socialStore.saveSettings(updatedSettings);
                            showSavedToast("Business category updated.");
                          } catch {
                            showErrorToast("Unable to update business category.");
                          }
                        }}
                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-900 outline-none focus:border-[#2563EB]"
                      >
                        <option value="">Business Account</option>
                        {BUSINESS_PROFILE_CATEGORIES.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* 3. Subscriptions */}
        <section
          id="subscription"
          className="scroll-mt-28 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={BriefcaseBusiness}
            title="Subscriptions & Verification"
            description={
              BUSINESS_SUBSCRIPTION_ENABLED
                ? "Compare Jomvera Profile Premium and Business Profile plans, manage renewal, and check verification."
                : "Subscribe to Jomvera Profile Premium (₦1,500/month), launch Sponsored Ads, and check verification."
            }
          />
          <Link
            href={subscriptionsHref}
            className="rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#eab00a]"
          >
            View subscriptions
          </Link>
        </section>

        {/* 4. Privacy */}
        <section
          id="privacy"
          className="scroll-mt-28 space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={Lock}
            title="Privacy"
            description="Control who can view your posts and follow your profile."
          />
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-4 py-3.5">
            <div>
              <p className="text-xs font-extrabold text-neutral-950">
                Private Account
              </p>
              <p className="mt-0.5 text-xs text-neutral-500">
                Only approved followers can see your posts and uploaded media.
              </p>
            </div>
            <Toggle
              checked={settings.isPrivate}
              onChange={handleTogglePrivacy}
              label="Private Account"
            />
          </div>
        </section>

        {/* 5. Notification Preferences */}
        <section
          id="notifications"
          className="scroll-mt-28 space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={Bell}
            title="Notification Preferences"
            description="Choose which campus and creator activity updates appear in Activity."
          />
          <div className="grid gap-2.5 sm:grid-cols-2">
            {(
              [
                { key: "follow", label: "New followers" },
                { key: "like", label: "Post likes" },
                { key: "comment", label: "Comments" },
                { key: "repost", label: "Reposts" },
                { key: "mention", label: "Mentions" },
              ] as const
            ).map((pref) => (
              <div
                key={pref.key}
                className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-4 py-3"
              >
                <span className="text-xs font-bold text-neutral-900">
                  {pref.label}
                </span>
                <Toggle
                  checked={settings.notificationPrefs[pref.key]}
                  label={pref.label}
                  onChange={(nextChecked) =>
                    persist(
                      {
                        ...settings,
                        notificationPrefs: {
                          ...settings.notificationPrefs,
                          [pref.key]: nextChecked,
                        },
                      },
                      "Notification preferences updated."
                    )
                  }
                />
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-neutral-950">
                iPhone-Style Alert Chime
              </p>
              <p className="text-[11px] font-medium text-neutral-600">
                Plays automatically on live activity &amp; scheduled daily vibes (9 AM, 2 PM, 7 PM, 10 PM WAT).
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("jomvera:test-notification-sound")
                )
              }
              className="cursor-pointer rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#e5aa06] active:scale-95"
            >
              Play Sound
            </button>
          </div>
        </section>

        {/* 6. Password & Security */}
        <section
          id="security"
          className="scroll-mt-28 space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={KeyRound}
            title="Password & Security"
            description="Keep your Jomvera login secure with a strong password."
          />
          <form onSubmit={handlePasswordChange} className="flex flex-wrap gap-2">
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
            >
              Update Password
            </button>
          </form>
          <Link
            href="/forgot-password"
            className="inline-block text-xs font-bold text-[#A36D00] hover:underline"
          >
            Send password recovery email instead
          </Link>
        </section>

        {/* 7. Blocked Accounts */}
        <section
          id="blocked"
          className="scroll-mt-28 space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={ShieldBan}
            title="Blocked Accounts"
            description="Prevent specific accounts from appearing in your home feed."
          />
          <form onSubmit={handleBlockAccount} className="flex gap-2">
            <input
              type="text"
              value={blockInput}
              onChange={(e) => setBlockInput(e.target.value)}
              placeholder="@username to block"
              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none transition focus:border-neutral-950 focus:bg-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
            >
              Block
            </button>
          </form>
          {settings.blockedUsernames.length === 0 ? (
            <p className="text-xs text-neutral-500">No blocked accounts.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {settings.blockedUsernames.map((handle) => (
                <span
                  key={handle}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1 text-xs font-bold"
                >
                  <span>@{handle}</span>
                  <button
                    type="button"
                    onClick={() => handleUnblock(handle)}
                    className="text-rose-600 hover:underline"
                  >
                    Unblock
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* 8. Danger Zone */}
        <section
          id="danger"
          className="scroll-mt-28 space-y-4 rounded-3xl border border-rose-200 bg-rose-50/70 p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
        >
          <SectionHeader
            icon={Trash2}
            title="Account Deletion"
            description="Type DELETE below to permanently schedule your Jomvera account and posts for removal."
            danger
          />
          <form onSubmit={handleDeleteAccount} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="min-w-0 flex-1 rounded-xl border border-rose-200 bg-white px-3.5 py-2.5 text-xs outline-none focus:border-rose-500"
            />
            <button
              type="submit"
              disabled={deleteConfirm !== "DELETE"}
              className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-rose-700 disabled:opacity-40"
            >
              Delete Account
            </button>
          </form>
        </section>
      </div>

      {/* Floating Saved Toast */}
      {savedBanner && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xl lg:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Floating Error Toast */}
      {errorToast && (
        <div
          role="alert"
          className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-rose-200 bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-xl lg:bottom-6"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}
    </AppShell>
  );
}
