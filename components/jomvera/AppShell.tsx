"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import SignOutButton from "@/components/jomvera/SignOutButton";
import { performClientLogout } from "@/lib/auth/client-logout";
import { AccountEntrySplash } from "@/components/jomvera/JomveraAnimatedSplash";
import {
  Home,
  Store,
  GraduationCap,
  Bell,
  MessageCircle,
  User,
  Settings,
  Sparkles,
  Plus,
  CreditCard,
  X,
  ArrowLeft,
  Award,
  BarChart3,
} from "lucide-react";
import {
  CREATOR_PAYOUTS_COMING_SOON_NOTICE,
  CREATOR_PRO_BENEFITS,
  SUBSCRIPTION_PLANS,
} from "@/types/database";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";

const SUBSCRIPTION_PROMPT_SESSION_KEY = "jomvera-subscription-prompt-dismissed";

const SUBSCRIPTION_PROMPT_PLANS = [
  SUBSCRIPTION_PLANS.CREATOR_PRO,
  ...(BUSINESS_SUBSCRIPTION_ENABLED ? [SUBSCRIPTION_PLANS.BUSINESS] : []),
];

interface AppShellProps {
  children: React.ReactNode;
  unreadNotifications?: number;
  currentUsername?: string;
  rightRail?: React.ReactNode;
}

function JDotMark({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="Jomvera Home"
      className="inline-flex select-none items-baseline text-[23px] font-black leading-none tracking-tight transition hover:opacity-90 focus:outline-none sm:text-[26px]"
    >
      <span className="text-[#F5B800] drop-shadow-[0_1px_1px_rgba(146,96,0,0.28)]">
        Jom
      </span>
      <span className="text-neutral-950">vera.</span>
    </Link>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Go back"
      title="Go back"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200/80 bg-white/75 text-neutral-800 shadow-sm backdrop-blur-md transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
    >
      <ArrowLeft aria-hidden="true" className="h-4 w-4" />
    </button>
  );
}

const USER_SCOPED_SECTIONS = new Set([
  "home",
  "discover",
  "opportunities",
  "activity",
  "notifications",
  "messages",
  "profile",
  "create",
  "creators",
  "creator-rank",
  "creator-studio",
  "explore",
  "subscriptions",
  "settings",
  "ads",
]);

function extractRouteUsername(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length >= 2 && USER_SCOPED_SECTIONS.has(segments[1])) {
    let candidate = segments[0];
    try {
      candidate = decodeURIComponent(segments[0]);
    } catch {
      // Keep raw segment if malformed
    }
    candidate = candidate.toLowerCase();
    if (!USER_SCOPED_SECTIONS.has(candidate) && candidate !== "profile" && candidate !== "auth") {
      return candidate;
    }
  }
  return null;
}

function AppShellInner({
  children,
  unreadNotifications = 0,
  currentUsername = "member",
  rightRail,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const routeUsername = extractRouteUsername(pathname);
  const [fetchedHandle, setFetchedHandle] = React.useState<string | null>(null);
  const resolvedUsername = (
    fetchedHandle ||
    routeUsername ||
    (currentUsername && currentUsername !== "member" ? currentUsername : "")
  ).toLowerCase();

  const userHref = (section: string) =>
    resolvedUsername
      ? `/${encodeURIComponent(resolvedUsername)}/${section}`
      : `/${section}`;

  const isHomePage = pathname === "/home" || /^\/[^/]+\/home$/.test(pathname);
  const isProfilePage = pathname.endsWith("/profile");
  const isCreatorStudioPage =
    pathname === "/creator-rank" ||
    pathname === "/creator-studio" ||
    /^\/[^/]+\/(creator-rank|creator-studio)$/.test(pathname);
  const isOpportunitiesPage = /^(?:\/[^/]+)?\/opportunities(?:\/[^/]+)?$/.test(
    pathname
  );
  const isDiscoverPage = /^(?:\/[^/]+)?\/discover(?:\/[^/]+)?$/.test(pathname);
  const isActivityPage = /^(?:\/[^/]+)?\/(?:activity|notifications)$/.test(
    pathname
  );
  const isMessagesPage = /^(?:\/[^/]+)?\/messages$/.test(pathname);
  const isSettingsPage =
    pathname === "/settings" || /^\/[^/]+\/settings$/.test(pathname);
  const hideSignOut =
    isHomePage ||
    isProfilePage ||
    isDiscoverPage ||
    isMessagesPage ||
    isActivityPage ||
    isOpportunitiesPage;
  const hidePostAndSettings =
    isHomePage ||
    isCreatorStudioPage ||
    isOpportunitiesPage ||
    isDiscoverPage ||
    isActivityPage ||
    isMessagesPage ||
    isSettingsPage;
  const isSubscriptionsPage =
    pathname === "/subscriptions" || /^\/[^/]+\/subscriptions$/.test(pathname);
  const [loggingOut, setLoggingOut] = React.useState(false);
  const [logoutError, setLogoutError] = React.useState("");
  const [fetchedUnreadCount, setFetchedUnreadCount] = React.useState<
    number | null
  >(null);
  const [unreadMessagesCount, setUnreadMessagesCount] = React.useState(0);
  const [subscriptionPromptOpen, setSubscriptionPromptOpen] =
    React.useState(false);
  const [bottomNavVisible, setBottomNavVisible] = React.useState(true);
  const lastScrollY = React.useRef(0);

  React.useEffect(() => {
    let active = true;
    const loadSessionHandle = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const json: { profile?: { handle?: string } } = await res.json();
        const handle = json.profile?.handle?.trim().toLowerCase();
        if (active && handle) {
          setFetchedHandle(handle);
        }
      } catch {
        // Ignore when unauthenticated
      }
    };
    const handleProfileUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ handle?: string }>;
      const nextHandle = custom.detail?.handle?.trim().toLowerCase();
      if (active && nextHandle) {
        setFetchedHandle(nextHandle);
      } else {
        void loadSessionHandle();
      }
    };

    void loadSessionHandle();
    window.addEventListener("jomvera:profile-updated", handleProfileUpdated);
    return () => {
      active = false;
      window.removeEventListener("jomvera:profile-updated", handleProfileUpdated);
    };
  }, []);

  React.useEffect(() => {
    let active = true;
    const loadUnreadCount = async () => {
      try {
        const [notifRes, msgRes] = await Promise.all([
          fetch("/api/notifications?count=1", { cache: "no-store" }),
          fetch("/api/messages?count=1", { cache: "no-store" }),
        ]);

        if (notifRes.ok) {
          const result: { unreadCount?: number } = await notifRes.json();
          if (active && typeof result.unreadCount === "number") {
            setFetchedUnreadCount(result.unreadCount);
          }
        }

        if (msgRes.ok) {
          const msgResult: { unreadCount?: number } = await msgRes.json();
          if (active && typeof msgResult.unreadCount === "number") {
            setUnreadMessagesCount(msgResult.unreadCount);
          }
        }
      } catch (error: unknown) {
        if (active) {
          console.error("Unable to load unread counts.", error);
        }
      }
    };

    void loadUnreadCount();

    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void loadUnreadCount();
      }
    }, 15000);

    const handleFocus = () => {
      if (!document.hidden) {
        void loadUnreadCount();
      }
    };

    const handleLiveBadgeEvent = () => {
      void loadUnreadCount();
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleFocus);
    window.addEventListener("jomvera:live-notification", handleLiveBadgeEvent);
    window.addEventListener("jomvera:live-message", handleLiveBadgeEvent);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleFocus);
      window.removeEventListener(
        "jomvera:live-notification",
        handleLiveBadgeEvent
      );
      window.removeEventListener("jomvera:live-message", handleLiveBadgeEvent);
    };
  }, [pathname]);

  React.useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const scrollDifference = currentScrollY - lastScrollY.current;
      if (Math.abs(scrollDifference) < 8) return;

      lastScrollY.current = currentScrollY;
      setBottomNavVisible(currentScrollY < 64 || scrollDifference < 0);
    };

    lastScrollY.current = window.scrollY;
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  React.useEffect(() => {
    let dismissed = false;
    try {
      dismissed = Boolean(
        window.sessionStorage.getItem(SUBSCRIPTION_PROMPT_SESSION_KEY)
      );
    } catch {
      dismissed = true;
    }

    if (
      isHomePage ||
      isSubscriptionsPage ||
      isDiscoverPage ||
      isOpportunitiesPage ||
      isProfilePage ||
      isCreatorStudioPage ||
      isMessagesPage ||
      dismissed
    ) {
      return;
    }

    let active = true;
    const checkSubscriptionStatus = async () => {
      try {
        const response = await fetch("/api/account/professional", {
          cache: "no-store",
        });
        if (response.status === 401) return;

        const data = await response.json();
        if (!response.ok || typeof data.isVerified !== "boolean") {
          throw new Error(data.error || "Unable to check subscription status.");
        }

        if (active && !data.isVerified) {
          try {
            window.sessionStorage.setItem(
              SUBSCRIPTION_PROMPT_SESSION_KEY,
              "true"
            );
          } catch {
            // Ignore restricted storage
          }
          setSubscriptionPromptOpen(true);
        }
      } catch (error: unknown) {
        if (active) {
          console.error("Unable to check subscription status.", error);
        }
      }
    };

    void checkSubscriptionStatus();
    return () => {
      active = false;
    };
  }, [
    isHomePage,
    isSubscriptionsPage,
    isDiscoverPage,
    isOpportunitiesPage,
    isProfilePage,
    isCreatorStudioPage,
    isMessagesPage,
  ]);

  const signOut = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await performClientLogout();
    } catch (error: unknown) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to sign out."
      );
      setLoggingOut(false);
    }
  };

  const displayUnreadCount =
    pathname === "/notifications" || pathname.endsWith("/notifications")
      ? unreadNotifications
      : fetchedUnreadCount ?? unreadNotifications;

  const homeHref = userHref("home");
  const discoverHref = userHref("discover");
  const opportunitiesHref = userHref("opportunities");
  const messagesHref = userHref("messages");
  const activityHref = userHref("activity");
  const profileHref = resolvedUsername
    ? `/${encodeURIComponent(resolvedUsername)}/profile`
    : `/${encodeURIComponent(currentUsername.toLowerCase())}/profile`;
  const createPostHref = resolvedUsername
    ? `/${encodeURIComponent(resolvedUsername)}/create`
    : "/create";
  const subscriptionsHref = userHref("subscriptions");
  const settingsHref = userHref("settings");

  // Primary platform navigation: Home, Discover, Opportunities, Messages, Activity, Profile
  const primaryNav = [
    { label: "Home", section: "home", href: homeHref, icon: Home },
    { label: "Discover", section: "discover", href: discoverHref, icon: Store },
    {
      label: "Opportunities",
      section: "opportunities",
      href: opportunitiesHref,
      icon: GraduationCap,
    },
    {
      label: "Inbox",
      section: "messages",
      href: messagesHref,
      icon: MessageCircle,
      badge: isMessagesPage ? 0 : unreadMessagesCount,
    },
    {
      label: "Activity",
      section: "activity",
      href: activityHref,
      icon: Bell,
      badge: displayUnreadCount,
    },
    {
      label: "Profile",
      section: "profile",
      href: profileHref,
      icon: User,
    },
  ];

  // Only display the back arrow on the Profile page so users can rely on native
  // swipe-back gestures on Home, Discover, Opportunities, and Activity
  const showBackButton = isProfilePage;
  const backFallbackHref = homeHref;
  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
      return;
    }
    router.replace(backFallbackHref);
  };

  const secondaryNav = [
    {
      label: "Creator Studio",
      section: "creator-studio",
      href: userHref("creator-studio"),
      icon: BarChart3,
    },
    {
      label: "Discover Creators",
      section: "creators",
      href: userHref("creators"),
      icon: Award,
    },
    ...(!isProfilePage &&
    !isHomePage &&
    !isDiscoverPage &&
    !isOpportunitiesPage &&
    !isActivityPage &&
    !isMessagesPage &&
    !isSubscriptionsPage &&
    !isSettingsPage
      ? [
          {
            label: "Subscriptions",
            section: "subscriptions",
            href: subscriptionsHref,
            icon: CreditCard,
          },
        ]
      : []),
    ...(!hidePostAndSettings && !isSubscriptionsPage
      ? [
          {
            label: "Settings",
            section: "settings",
            href: settingsHref,
            icon: Settings,
          },
        ]
      : []),
  ];

  const isNavActive = (section: string) => {
    const normalized = routeUsername
      ? pathname.slice(`/${encodeURIComponent(routeUsername)}`.length) || "/"
      : pathname;
    if (section === "home") return normalized === "/home";
    if (section === "discover") return normalized.startsWith("/discover");
    if (section === "opportunities") return normalized.startsWith("/opportunities");
    if (section === "messages") return normalized.startsWith("/messages");
    if (section === "activity") {
      return normalized === "/activity" || normalized === "/notifications";
    }
    if (section === "profile") {
      return normalized === "/profile" || pathname.startsWith("/profile/");
    }
    return normalized === `/${section}` || normalized.startsWith(`/${section}/`);
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <AccountEntrySplash />
      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 relative flex min-h-[54px] items-center justify-between gap-2 border-b border-neutral-200 bg-white/95 px-3 py-2 backdrop-blur-md sm:px-4 lg:hidden">
        <div className="flex min-w-9 items-center gap-2">
          {showBackButton && <BackButton onClick={handleBack} />}
        </div>
        <div className="absolute left-1/2 -translate-x-1/2">
          <JDotMark href={homeHref} />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isHomePage && !isProfilePage && !hidePostAndSettings && (
            <Link
              href={createPostHref}
              aria-label="Create post"
              title="Create post"
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#FCBC0C] px-2.5 text-[11px] font-extrabold text-neutral-950"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Post</span>
            </Link>
          )}
          {!isHomePage &&
            !isDiscoverPage &&
            !isOpportunitiesPage &&
            !isProfilePage &&
            !isCreatorStudioPage &&
            !isActivityPage &&
            !isMessagesPage &&
            !isSubscriptionsPage &&
            !isSettingsPage && (
              <Link
                href={subscriptionsHref}
                aria-label="Subscriptions"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700"
              >
                <CreditCard className="h-4 w-4" />
              </Link>
            )}
          {!hidePostAndSettings && !isSubscriptionsPage && (
            <Link
              href={settingsHref}
              aria-label="Settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700"
            >
              <Settings className="h-4 w-4" />
            </Link>
          )}
          {(!hideSignOut || isProfilePage) && (
            <SignOutButton
              variant="compact"
              onClick={() => void signOut()}
              loading={loggingOut}
              title={logoutError || undefined}
              className={isProfilePage ? "md:hidden" : ""}
            />
          )}
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 md:grid-cols-12">
        {/* Desktop Left Navigation Rail */}
        <aside className="sticky top-0 hidden h-screen flex-col justify-between border-r border-neutral-200/80 bg-white px-4 py-6 lg:col-span-3 lg:flex">
          <div>
            <div className="relative flex min-h-11 items-center justify-between gap-2 px-2">
              <div className="flex min-w-9 items-center gap-2">
                {showBackButton && <BackButton onClick={handleBack} />}
              </div>
              <div className="absolute left-1/2 -translate-x-1/2">
                <JDotMark href={homeHref} />
              </div>
              <div className="flex min-w-9 items-center justify-end">
                {!hideSignOut && (
                  <SignOutButton
                    variant="sidebar"
                    onClick={() => void signOut()}
                    loading={loggingOut}
                    title={logoutError || undefined}
                  />
                )}
              </div>
            </div>
            <p className="mt-1.5 px-2 text-center text-[11px] font-semibold text-neutral-500">
              Campus content, businesses &amp; opportunities.
            </p>

            <nav className="mt-6 space-y-1">
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.section);
                return (
                  <Link
                    key={item.section}
                    href={item.href}
                    className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                      active
                        ? "bg-neutral-950 text-white shadow-xs"
                        : "text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-5 w-5 ${
                          active ? "text-[#FCBC0C]" : "text-neutral-500"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FCBC0C] px-1.5 text-[11px] font-extrabold text-neutral-950">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            <div className="my-4 border-t border-neutral-100 pt-4 space-y-1">
              {secondaryNav.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.section);
                return (
                  <Link
                    key={item.section}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
                      active
                        ? "bg-neutral-950 text-white"
                        : "text-neutral-600 hover:bg-neutral-100"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-[#FCBC0C]" : "text-neutral-400"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {!isHomePage && !isProfilePage && !hidePostAndSettings && (
              <Link
                href={createPostHref}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-5 py-3 text-sm font-extrabold text-neutral-950 shadow-sm transition hover:bg-[#eab00a]"
              >
                <Sparkles className="h-4 w-4" />
                <span>Create Post</span>
              </Link>
            )}
          </div>

          {logoutError && (
            <p
              role="alert"
              className="fixed bottom-20 left-4 right-4 z-40 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 shadow-lg lg:bottom-4 lg:left-auto lg:right-4 lg:max-w-sm"
            >
              {logoutError}
            </p>
          )}

          <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-xs">
            <p className="font-extrabold text-neutral-950">
              Discover more
            </p>
            <p className="mt-0.5 text-neutral-500">
              and Connect.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-bold">
              <Link href="/?public=1" className="text-[#CA8A04] hover:underline">
                Public Site
              </Link>
              <span className="text-neutral-300">•</span>
              <Link href="/support" className="text-neutral-700 hover:underline">
                Support
              </Link>
              <span className="text-neutral-300">•</span>
              <Link href="/privacy" className="text-neutral-700 hover:underline">
                Privacy
              </Link>
              <span className="text-neutral-300">•</span>
              <Link href="/terms" className="text-neutral-700 hover:underline">
                Terms
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Center Feed / Page Content */}
        <main
          className={`min-h-screen pb-24 lg:pb-10 ${
            rightRail
              ? "md:col-span-8 lg:col-span-6"
              : "md:col-span-12 lg:col-span-9"
          }`}
        >
          {children}
        </main>

        {/* Optional iPad & Laptop/Desktop Right Rail */}
        {rightRail && (
          <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] overflow-y-auto border-l border-neutral-200/80 bg-[#FAFAF8] px-3.5 py-5 [scrollbar-width:thin] md:col-span-4 md:block lg:top-0 lg:col-span-3 lg:h-screen lg:px-5 lg:py-6">
            {rightRail}
          </aside>
        )}
      </div>

      {/* Mobile Bottom Navigation Bar: Home, Discover, Opportunities, Messages, Activity, Profile */}
      <nav
        aria-label="Primary navigation"
        aria-hidden={!bottomNavVisible}
        className={`fixed inset-x-3 bottom-3 z-30 grid grid-cols-6 gap-1 rounded-2xl border border-neutral-200/80 bg-white/95 p-1.5 shadow-xl shadow-neutral-950/10 backdrop-blur-xl transition-all duration-300 ease-out lg:hidden ${
          bottomNavVisible
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0"
        }`}
      >
        {primaryNav.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.section);
          return (
            <Link
              key={item.section}
              href={item.href}
              tabIndex={bottomNavVisible ? 0 : -1}
              aria-label={item.label}
              className={`relative flex min-w-0 items-center justify-center rounded-xl px-1 py-3 transition-colors ${
                active
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-6 w-6 ${
                  active ? "text-[#FCBC0C]" : "text-neutral-500"
                }`}
              />
              {item.badge && item.badge > 0 ? (
                <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-[#FCBC0C]" />
              ) : null}
            </Link>
          );
        })}
      </nav>

      {subscriptionPromptOpen &&
        !isProfilePage &&
        !isHomePage &&
        !isCreatorStudioPage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-3 backdrop-blur-sm sm:p-6"
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-prompt-title"
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-[#FAFAF8] p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#A36D00]">
                  Subscriptions
                </p>
                <h2
                  id="subscription-prompt-title"
                  className="mt-1 text-xl font-black text-neutral-950 sm:text-2xl"
                >
                  Choose a subscription for verification
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-600">
                  Your account is not verified yet. Compare the available
                  subscriptions and verify your profile after payment.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubscriptionPromptOpen(false)}
                aria-label="Close subscriptions prompt"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className={`mt-5 grid gap-3 ${
                BUSINESS_SUBSCRIPTION_ENABLED
                  ? "md:grid-cols-3"
                  : "md:grid-cols-2"
              }`}
            >
              <article className="rounded-2xl border border-neutral-200 bg-white p-4">
                <p className="text-xs font-extrabold text-neutral-950">
                  {SUBSCRIPTION_PLANS.STANDARD.name}
                </p>
                <p className="mt-2 text-xl font-black text-neutral-950">
                  ₦{SUBSCRIPTION_PLANS.STANDARD.amount}
                  <span className="text-xs font-semibold text-neutral-500">
                    /month
                  </span>
                </p>
                <p className="mt-2 min-h-10 text-[11px] leading-relaxed text-neutral-600">
                  {SUBSCRIPTION_PLANS.STANDARD.benefits}
                </p>
                <span className="mt-4 inline-block text-[11px] font-bold text-emerald-700">
                  Included
                </span>
              </article>
              {SUBSCRIPTION_PROMPT_PLANS.map((plan) => (
                <article
                  key={plan.name}
                  className="jomvera-biz-plan-card jomvera-biz-plan-card-selected rounded-2xl border border-[#EAB308] bg-amber-50/40 p-4"
                >
                  <p className="text-xs font-extrabold text-neutral-950">
                    {plan.name}
                  </p>
                  <p className="mt-2 text-xl font-black text-neutral-950">
                    ₦{plan.amount.toLocaleString("en-NG")}
                    <span className="text-xs font-semibold text-neutral-500">
                      /month
                    </span>
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-neutral-600">
                    {plan.benefits}
                  </p>
                  <ul className="mt-3 space-y-1.5 border-t border-neutral-200/80 pt-2.5 text-[11px] text-neutral-700">
                    {CREATOR_PRO_BENEFITS.slice(0, 3).map((item) => (
                      <li key={item.id} className="font-semibold">
                        • {item.title}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 rounded-xl border border-amber-300/80 bg-white px-2.5 py-1.5 text-[10px] font-extrabold text-neutral-950">
                    {CREATOR_PAYOUTS_COMING_SOON_NOTICE}
                  </p>
                  <Link
                    href={subscriptionsHref}
                    onClick={() => setSubscriptionPromptOpen(false)}
                    className="mt-4 inline-flex w-full items-center justify-center rounded-full bg-[#FEF08A] px-3 py-2 text-[11px] font-black text-neutral-950 transition hover:bg-[#FDE047]"
                  >
                    View benefits &amp; subscribe
                  </Link>
                </article>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-neutral-500">
                Paid subscriptions renew monthly through Paystack.
              </p>
              <Link
                href={subscriptionsHref}
                onClick={() => setSubscriptionPromptOpen(false)}
                className="text-xs font-bold text-[#A36D00] underline"
              >
                See all subscription details
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default function AppShell(props: AppShellProps) {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
          {props.children}
        </div>
      }
    >
      <AppShellInner {...props} />
    </React.Suspense>
  );
}
