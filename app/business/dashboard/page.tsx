"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import SponsoredAdsManager from "@/components/jomvera/SponsoredAdsManager";
import { isSponsoredAdCampaignId } from "@/lib/subscriptions";
import {
  CAMPUS_BUSINESS_PLANS,
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
  type SponsoredAdCampaignId,
} from "@/types/database";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  LayoutDashboard,
  Loader2,
  Megaphone,
  MousePointerClick,
  Rocket,
  Store,
  Trash2,
} from "lucide-react";

const BUSINESS_ONBOARDING_STORAGE_KEY = "jomvera_business_onboarding_v1";

type DashboardTab = "overview" | "ads" | "plans";

type OnboardingDraft = {
  businessName?: string;
  businessType?: string;
  whatsapp?: string;
  campus?: string;
  plan?: string;
  email?: string;
};

type MyBusiness = {
  id: string;
  slug: string;
  name: string;
  categoryLabel?: string;
  campus?: string;
  location?: string;
  subscriptionStatus?: string;
  followersCount?: number;
  enquiriesCount?: number;
};

type AuthUser = {
  email?: string;
  fullName?: string;
  handle?: string;
};

function BusinessDashboardContent() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const planParam = searchParams.get("plan") || searchParams.get("advertise");
  const hasPaystackCallback = Boolean(
    searchParams.get("reference") || searchParams.get("payment")
  );

  const initialTab: DashboardTab =
    tabParam === "ads" || hasPaystackCallback || Boolean(planParam)
      ? "ads"
      : tabParam === "plans"
        ? "plans"
        : "overview";
  const initialPlan: SponsoredAdCampaignId = isSponsoredAdCampaignId(planParam)
    ? planParam
    : "PROMO_7_DAYS";

  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [myBusinesses, setMyBusinesses] = useState<MyBusiness[]>([]);
  const [adStats, setAdStats] = useState({
    activeCount: 0,
    totalImpressions: 0,
    totalClicks: 0,
  });
  const [draft, setDraft] = useState<OnboardingDraft | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(BUSINESS_ONBOARDING_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as OnboardingDraft) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const meRes = await fetch("/api/auth/me", { cache: "no-store" });
        if (!active) return;
        if (!meRes.ok) {
          setAuthUser(null);
          return;
        }
        const meJson = (await meRes.json().catch(() => null)) as {
          authenticated?: boolean;
          user?: {
            email?: string;
            full_name?: string;
            handle?: string;
          } | null;
          profile?: {
            full_name?: string;
            handle?: string;
          } | null;
        } | null;

        const signedIn = Boolean(meJson?.authenticated || meJson?.user?.email);
        if (!signedIn) {
          setAuthUser(null);
          return;
        }

        setAuthUser({
          email: meJson?.user?.email,
          fullName: meJson?.profile?.full_name || meJson?.user?.full_name,
          handle: meJson?.profile?.handle || meJson?.user?.handle,
        });

        const [bizRes, adsRes] = await Promise.all([
          fetch("/api/businesses", { cache: "no-store" }),
          fetch("/api/ads", { cache: "no-store" }),
        ]);
        if (!active) return;

        if (bizRes.ok) {
          const bizJson = (await bizRes.json().catch(() => ({}))) as {
            myBusinesses?: MyBusiness[];
          };
          if (Array.isArray(bizJson.myBusinesses)) {
            setMyBusinesses(bizJson.myBusinesses);
          }
        }
        if (adsRes.ok) {
          const adsJson = (await adsRes.json().catch(() => ({}))) as {
            summary?: {
              activeCount?: number;
              totalImpressions?: number;
              totalClicks?: number;
            };
          };
          if (adsJson.summary) {
            setAdStats({
              activeCount: Number(adsJson.summary.activeCount || 0),
              totalImpressions: Number(adsJson.summary.totalImpressions || 0),
              totalClicks: Number(adsJson.summary.totalClicks || 0),
            });
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const clearDraft = () => {
    setDraft(null);
    try {
      window.localStorage.removeItem(BUSINESS_ONBOARDING_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950 dark:bg-[#0D0D10] dark:text-white">
      {/* Dedicated Business Portal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-xl dark:border-neutral-800 dark:bg-[#121216]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <JomveraLogo size="sm" whiteBg={false} />
            <span className="hidden rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#A36D00] sm:inline-flex dark:bg-amber-500/15 dark:text-[#FCBC0C]">
              Business &amp; Ads
            </span>
          </div>

          <nav className="hidden items-center gap-5 text-xs font-bold text-neutral-700 md:flex dark:text-neutral-300">
            <Link href="/business" className="hover:text-[#A36D00] dark:hover:text-[#FCBC0C]">
              Portal Home
            </Link>
            <Link href="/discover" className="hover:text-[#A36D00] dark:hover:text-[#FCBC0C]">
              Discover Directory
            </Link>
            <Link href="/partners" className="hover:text-[#A36D00] dark:hover:text-[#FCBC0C]">
              Partner Packs
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle variant="compact" />
            {authUser?.handle ? (
              <Link
                href={`/${encodeURIComponent(authUser.handle)}/home`}
                className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
              >
                @{authUser.handle}
              </Link>
            ) : (
              <Link
                href="/login?redirect=%2Fbusiness%2Fdashboard"
                className="rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-extrabold text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#16161a]">
            <Loader2 className="h-6 w-6 animate-spin text-[#E5A00D]" />
          </div>
        ) : !authUser ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-sm sm:p-10 dark:border-neutral-800 dark:bg-[#16161a]">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950">
              <Store className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-2xl font-black">
              Sign in to the Business &amp; Ads Dashboard
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              Create a dedicated business account or use your existing Jomvera
              login to manage your storefront and run Sponsored Ads to students.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link
                href="/business/register"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3 text-sm font-black text-neutral-950 transition hover:bg-[#e5aa06]"
              >
                <span>Create Business Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login?redirect=%2Fbusiness%2Fdashboard"
                className="inline-flex items-center justify-center rounded-full bg-neutral-950 px-6 py-3 text-sm font-extrabold text-white transition hover:bg-neutral-800 dark:border dark:border-neutral-700"
              >
                Sign In
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Heading & Tabs */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#A36D00] dark:text-[#FCBC0C]">
                  Jomvera Business &amp; Campaign Portal
                </p>
                <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">
                  Welcome, {draft?.businessName || authUser.fullName || "Partner"}
                </h1>
              </div>

              <div className="flex flex-wrap gap-1.5 rounded-full border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-[#16161a]">
                {[
                  { id: "overview" as const, label: "Overview", icon: LayoutDashboard },
                  { id: "ads" as const, label: "Campaign Ads", icon: Megaphone },
                  { id: "plans" as const, label: "Plans & Billing", icon: CreditCard },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition ${
                        active
                          ? "bg-neutral-950 text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
                          : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Saved Onboarding Draft Banner */}
            {draft?.businessName && activeTab === "overview" && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 p-4 sm:flex-row sm:items-center dark:border-amber-500/40 dark:bg-amber-500/10">
                <div>
                  <p className="text-xs font-black text-neutral-950 sm:text-sm dark:text-white">
                    Finish launching {draft.businessName}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
                    {draft.businessType || "Business"}
                    {draft.campus ? ` · ${draft.campus}` : ""}
                    {draft.whatsapp ? ` · ${draft.whatsapp}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("ads")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    <span>Launch First Ad</span>
                  </button>
                  <Link
                    href="/discover?view=businesses&list=1"
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  >
                    <Store className="h-3.5 w-3.5" />
                    <span>Set Up Storefront</span>
                  </Link>
                  <button
                    type="button"
                    onClick={clearDraft}
                    aria-label="Dismiss onboarding reminder"
                    className="cursor-pointer rounded-full p-2 text-neutral-500 hover:bg-white hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Overview Tab */}
            {activeTab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: "Business Pages", value: myBusinesses.length, icon: Store },
                    { label: "Active Campaigns", value: adStats.activeCount, icon: Megaphone },
                    { label: "Ad Impressions", value: adStats.totalImpressions.toLocaleString(), icon: Eye },
                    { label: "Ad Clicks", value: adStats.totalClicks.toLocaleString(), icon: MousePointerClick },
                  ].map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <div
                        key={stat.label}
                        className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#16161a]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-neutral-500">
                            {stat.label}
                          </span>
                          <Icon className="h-4 w-4 text-[#E5A00D]" />
                        </div>
                        <p className="mt-2 text-2xl font-black text-neutral-950 dark:text-white">
                          {stat.value}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("ads")}
                    className="flex cursor-pointer items-start gap-3 rounded-3xl border border-[#FCBC0C] bg-neutral-950 p-6 text-left text-white transition hover:bg-neutral-900"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950">
                      <Rocket className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-black">
                        Launch a Sponsored Campaign Ad
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-300">
                        Reach students nationwide or by campus with photo/video
                        ads starting at ₦2,000 via Paystack — perfect for tech
                        brands, product drops &amp; campus offers.
                      </p>
                    </div>
                  </button>

                  <Link
                    href="/discover?view=businesses&list=1"
                    className="flex items-start gap-3 rounded-3xl border border-neutral-200 bg-white p-6 text-left transition hover:border-[#FCBC0C] dark:border-neutral-800 dark:bg-[#16161a]"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                      <Store className="h-5 w-5" />
                    </span>
                    <div>
                      <h2 className="text-base font-black text-neutral-950 dark:text-white">
                        Create or Edit Campus Business Page
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                        Publish a dedicated storefront in Jomvera Discover with
                        photos, catalog, student discount offers, and direct
                        WhatsApp ordering.
                      </p>
                    </div>
                  </Link>
                </div>

                {/* Owner's Business Listings */}
                <div className="rounded-3xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#16161a]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-black">Your Business Pages</h2>
                    <Link
                      href="/discover?view=businesses&list=1"
                      className="text-xs font-extrabold text-[#A36D00] hover:underline dark:text-[#FCBC0C]"
                    >
                      + Add Business Page
                    </Link>
                  </div>

                  {myBusinesses.length === 0 ? (
                    <div className="mt-4 rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAF8] p-6 text-center dark:border-neutral-700 dark:bg-neutral-900/50">
                      <p className="text-sm font-bold text-neutral-700 dark:text-neutral-300">
                        No business storefront created yet.
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        You can start running Campaign Ads right away — or list
                        a permanent Campus Business Page in Discover.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {myBusinesses.map((biz) => (
                        <div
                          key={biz.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 dark:border-neutral-700 dark:bg-neutral-900"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-black">
                              {biz.name}
                            </p>
                            <p className="truncate text-xs text-neutral-500">
                              {biz.categoryLabel || "Business"}
                              {biz.campus ? ` · ${biz.campus}` : ""}
                            </p>
                            <span
                              className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                biz.subscriptionStatus === "active"
                                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300"
                                  : "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-[#FCBC0C]"
                              }`}
                            >
                              {biz.subscriptionStatus || "pending"}
                            </span>
                          </div>
                          <Link
                            href={`/discover/${encodeURIComponent(biz.slug)}`}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
                          >
                            <span>View</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Campaign Ads Tab — Reuses live Paystack SponsoredAdsManager */}
            {activeTab === "ads" && (
              <SponsoredAdsManager
                initialCampaignPlan={initialPlan}
                initialTab="create"
                callbackPath="/business/dashboard"
              />
            )}

            {/* Plans & Billing Tab */}
            {activeTab === "plans" && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[CAMPUS_BUSINESS_PLANS.basic, CAMPUS_BUSINESS_PLANS.premium].map(
                    (plan) => (
                      <div
                        key={plan.id}
                        className="rounded-3xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#16161a]"
                      >
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                          {plan.badge}
                        </span>
                        <h3 className="mt-3 text-lg font-black">{plan.name}</h3>
                        <p className="mt-1 text-2xl font-black">
                          ₦{plan.amount.toLocaleString()}
                          <span className="text-xs font-bold text-neutral-500">
                            {" "}
                            / month
                          </span>
                        </p>
                        <ul className="mt-4 space-y-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href="/discover?view=businesses&list=1"
                          className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-black text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
                        >
                          <span>Activate in Discover</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    )
                  )}
                </div>

                <div className="rounded-3xl border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-[#16161a]">
                  <h3 className="flex items-center gap-2 text-base font-black">
                    <BarChart3 className="h-4 w-4 text-[#E5A00D]" />
                    <span>Sponsored Ad Campaign Packages</span>
                  </h3>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {SPONSORED_AD_CAMPAIGN_IDS.map((id) => {
                      const c = SPONSORED_AD_CAMPAIGNS[id];
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveTab("ads")}
                          className="cursor-pointer rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-left transition hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900"
                        >
                          <span className="block text-[11px] font-bold capitalize text-neutral-500">
                            {c.label}
                          </span>
                          <span className="mt-1 block text-lg font-black">
                            ₦{c.amount.toLocaleString()}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#FCBC0C]/60 bg-neutral-950 p-6 text-white sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#FCBC0C]">
                      Tech Companies &amp; Managed Campaigns
                    </p>
                    <h3 className="mt-1 text-lg font-black">
                      Want Campus Ambassadors, course/CGPA targeting &amp; a PDF
                      Campaign Report?
                    </h3>
                  </div>
                  <Link
                    href="/partners"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-black text-neutral-950 hover:bg-[#e5aa06]"
                  >
                    <span>Partner Packs</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function BusinessDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <BusinessDashboardContent />
    </Suspense>
  );
}
