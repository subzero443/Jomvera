"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BUSINESS_PROFILE_CATEGORIES,
  CREATOR_MONETISATION_REQUIREMENTS,
  CREATOR_PAYOUTS_COMING_SOON_NOTICE,
  CREATOR_PRO_BENEFITS,
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
  type SubscriptionTier,
} from "@/types/database";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";
import { socialStore } from "@/lib/jomvera-store";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  Megaphone,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import JomveraAiPricingCards from "@/components/jomvera/JomveraAiPricingCards";

type PaymentRecord = {
  id: string;
  reference: string;
  amount: number;
  currency: string;
  status: string;
  channel: string | null;
  purpose: string;
  planTier: string | null;
  businessName: string | null;
  campaignLabel?: string | null;
  durationDays?: number | null;
  paidAt: string | null;
  createdAt: string;
};

type MonetisationEligibilitySnapshot = {
  isVerifiedAccount: boolean;
  emailVerified: boolean;
  followersCount: number;
  minFollowersTarget: number;
  activePayingFollowersCount: number;
  activePayingFollowersTarget: number;
  accountAgeDays: number;
  minAgeDaysActivity: number;
  minAgeDaysProfile: number;
  recentPostsLast30Days: number;
  activeWithinLast30Days: boolean;
  hasDisplayName: boolean;
  hasBio: boolean;
  hasAvatar: boolean;
  hasHeader: boolean;
  hasCompleteProfile: boolean;
};

type AccountOverview = {
  isVerified: boolean;
  isProfessional?: boolean;
  businessCategory?: string | null;
  handle?: string | null;
  fullName?: string | null;
  subscriptionTier: SubscriptionTier;
  email: string | null;
  subscriptionExpiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  canCancel: boolean;
  monetisationEligibility?: MonetisationEligibilitySnapshot;
  payments?: PaymentRecord[];
};

function formatPaymentDate(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getPaymentDisplayName(payment: PaymentRecord): string {
  if (payment.purpose === "promoted_post") {
    return payment.campaignLabel
      ? `Sponsored Ads · ${payment.campaignLabel}`
      : "Jomvera Sponsored Ads";
  }
  if (payment.planTier && payment.planTier in SUBSCRIPTION_PLANS) {
    return SUBSCRIPTION_PLANS[payment.planTier as SubscriptionTier].name;
  }
  return "Subscription";
}

const PAID_PLANS = [
  {
    tier: "CREATOR_PRO" as const,
    ...SUBSCRIPTION_PLANS.CREATOR_PRO,
  },
  ...(BUSINESS_SUBSCRIPTION_ENABLED
    ? [
        {
          tier: "BUSINESS" as const,
          ...SUBSCRIPTION_PLANS.BUSINESS,
        },
      ]
    : []),
];

type PaystackStatus = {
  mode: "test" | "live" | "unconfigured";
  publicKeyMode: "test" | "live" | "unconfigured";
  keyMismatch: boolean;
};

export default function SubscriptionCenter() {
  const [accountOverview, setAccountOverview] =
    useState<AccountOverview | null>(null);
  const [paystackStatus, setPaystackStatus] = useState<PaystackStatus | null>(
    null
  );
  const [accountLoading, setAccountLoading] = useState(true);
  const [accountError, setAccountError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [billingEmail, setBillingEmail] = useState("");
  const [businessCategory, setBusinessCategory] = useState<string>(
    BUSINESS_PROFILE_CATEGORIES[0]
  );
  const [checkoutPlan, setCheckoutPlan] = useState("");
  const [verifyingRef, setVerifyingRef] = useState("");
  const [planError, setPlanError] = useState("");
  const [savedBanner, setSavedBanner] = useState("");

  const syncClientVerificationState = (overview: AccountOverview) => {
    try {
      const current = socialStore.getSettings();
      socialStore.saveSettings({
        ...current,
        isVerified: Boolean(overview.isVerified),
        subscriptionTier: overview.subscriptionTier,
      });
    } catch {
      // Ignore storage errors in restricted environments
    }
  };

  const refreshAccountOverview = async () => {
    const accountResponse = await fetch("/api/account/professional", {
      cache: "no-store",
    });
    const accountData = (await accountResponse.json()) as AccountOverview & {
      error?: string;
    };
    if (!accountResponse.ok) {
      throw new Error(
        accountData.error || "Unable to refresh subscription status."
      );
    }
    setAccountOverview(accountData);
    syncClientVerificationState(accountData);
    return accountData;
  };

  const handleManualVerify = async (reference: string) => {
    setVerifyingRef(reference);
    setPlanError("");
    setSavedBanner("");
    try {
      const response = await fetch(
        `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
        { cache: "no-store" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to verify payment.");
      }
      await refreshAccountOverview();
      setSavedBanner(
        "Payment confirmed! Your Light Yellow verified badge, priority reach, and Creator Studio are now live."
      );
    } catch (error: unknown) {
      setPlanError(
        error instanceof Error ? error.message : "Unable to verify payment."
      );
    } finally {
      setVerifyingRef("");
    }
  };

  useEffect(() => {
    let active = true;

    const loadPaystackStatus = async () => {
      try {
        const res = await fetch("/api/payments/paystack/status", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as PaystackStatus;
        if (active) setPaystackStatus(json);
      } catch {
        // Ignore status indicator error
      }
    };

    const loadAccountOverview = async () => {
      try {
        const response = await fetch("/api/account/professional", {
          cache: "no-store",
        });
        if (response.status === 401) {
          setNeedsSignIn(true);
          throw new Error("Sign in to manage subscriptions.");
        }
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load subscription details.");
        }

        if (active) {
          setAccountOverview(data);
          syncClientVerificationState(data);
          setBillingEmail(data.email || "");
          if (typeof data.businessCategory === "string" && data.businessCategory) {
            setBusinessCategory(data.businessCategory);
          }
        }
      } catch (error: unknown) {
        if (active) {
          setAccountError(
            error instanceof Error
              ? error.message
              : "Unable to load subscription details."
          );
        }
      } finally {
        if (active) setAccountLoading(false);
      }
    };

    void loadPaystackStatus();
    void loadAccountOverview();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference");
    if (!reference) return;

    let active = true;
    const verifyPayment = async () => {
      try {
        const response = await fetch(
          `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to verify payment.");
        }

        const accountResponse = await fetch("/api/account/professional", {
          cache: "no-store",
        });
        const accountData = await accountResponse.json();
        if (!accountResponse.ok) {
          throw new Error(
            accountData.error || "Payment confirmed but subscription status failed to load."
          );
        }

        if (active) {
          setAccountOverview(accountData);
          syncClientVerificationState(accountData);
          setSavedBanner(
            "Payment confirmed! Your Light Yellow verified badge, priority audience reach, and Creator Studio are now unlocked."
          );
        }
      } catch (error: unknown) {
        if (active) {
          setPlanError(
            error instanceof Error ? error.message : "Unable to verify payment."
          );
        }
      } finally {
        if (active) {
          params.delete("reference");
          params.delete("payment");
          const query = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${query ? `?${query}` : ""}`
          );
        }
      }
    };

    void verifyPayment();
    return () => {
      active = false;
    };
  }, []);

  const handleSubscribe = async (planTier: string) => {
    setCheckoutPlan(planTier);
    setPlanError("");

    try {
      const response = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier,
          billingCycle: "monthly",
          billingEmail: billingEmail.trim(),
          ...(planTier === "BUSINESS" && businessCategory.trim()
            ? { businessCategory: businessCategory.trim() }
            : {}),
          callbackPath: window.location.pathname,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to start checkout.");
      }

      if (data.alreadyActive) {
        setSavedBanner(data.message || "This subscription is already active.");
        setCheckoutPlan("");
        return;
      }

      if (typeof data.authorization_url !== "string") {
        throw new Error("The payment provider did not return a checkout link.");
      }

      window.location.assign(data.authorization_url);
    } catch (error: unknown) {
      setPlanError(
        error instanceof Error ? error.message : "Unable to start checkout."
      );
      setCheckoutPlan("");
    }
  };

  const handleCancelRenewal = async () => {
    setPlanError("");

    try {
      const response = await fetch("/api/payments/paystack/cancel", {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to cancel automatic renewal.");
      }

      setAccountOverview((current) =>
        current ? { ...current, cancelAtPeriodEnd: true } : current
      );
      setSavedBanner(data.message);
    } catch (error: unknown) {
      setPlanError(
        error instanceof Error
          ? error.message
          : "Unable to cancel automatic renewal."
      );
    }
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-neutral-950">
            <CreditCard className="h-6 w-6 text-[#E5A00D]" />
            Subscriptions
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            {BUSINESS_SUBSCRIPTION_ENABLED
              ? "Choose a monthly Paystack subscription for your creator or business profile."
              : "Subscribe to Jomvera Profile Premium or launch Sponsored Ads via Paystack."}
          </p>
        </div>
        {paystackStatus && paystackStatus.mode !== "unconfigured" && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider ${
              paystackStatus.mode === "test"
                ? "border border-amber-300 bg-amber-50 text-amber-900"
                : "border border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                paystackStatus.mode === "test"
                  ? "bg-[#FCBC0C]"
                  : "bg-emerald-500"
              }`}
            />
            <span>
              Paystack {paystackStatus.mode === "test" ? "Test Mode" : "Live Mode"}
            </span>
          </span>
        )}
      </header>

      {paystackStatus?.keyMismatch && (
        <p
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950"
        >
          Paystack key mismatch detected: your secret key is in{" "}
          <strong>{paystackStatus.mode}</strong> mode while your public key is
          in <strong>{paystackStatus.publicKeyMode}</strong> mode. Match both to{" "}
          <code>sk_test_</code> / <code>pk_test_</code> for testing.
        </p>
      )}

      {accountError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          {accountError}{" "}
          {needsSignIn && (
            <Link
              href="/login?redirect=%2Fsubscriptions"
              className="font-bold underline"
            >
              Sign in
            </Link>
          )}
        </p>
      )}
      {planError && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
        >
          {planError}
        </p>
      )}
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{savedBanner}</span>
        </div>
      )}

      <div
        id="jomvera-ai-plans"
        className="scroll-mt-24 rounded-3xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6 dark:border-neutral-800 dark:bg-[#141418]"
      >
        <JomveraAiPricingCards
          mode="account"
          callbackPath="/subscriptions"
          compactHeader
        />
      </div>

      {accountOverview?.isVerified && (
        <section
          className={`overflow-hidden rounded-3xl border shadow-sm ${
            accountOverview.subscriptionTier === "BUSINESS"
              ? "border-blue-200 bg-blue-50/80"
              : "border-[#EAB308]/60 bg-amber-50/70"
          }`}
        >
          <div className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 shadow-xs">
                  <VerifiedTick
                    variant={
                      accountOverview.subscriptionTier === "BUSINESS"
                        ? "business"
                        : "creator"
                    }
                    className="h-6 w-6"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-base font-black tracking-tight text-neutral-950">
                      {SUBSCRIPTION_PLANS[accountOverview.subscriptionTier]
                        ?.name || "Verified Jomvera Profile Premium"}{" "}
                      Active
                    </p>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF08A] px-2.5 py-0.5 text-[10px] font-black uppercase text-neutral-950">
                      <VerifiedTick
                        variant={
                          accountOverview.subscriptionTier === "BUSINESS"
                            ? "business"
                            : "creator"
                        }
                        className="h-3.5 w-3.5"
                      />
                      <span>
                        {accountOverview.subscriptionTier === "BUSINESS"
                          ? "Blue Badge Awarded"
                          : "Light Yellow Badge Awarded"}
                      </span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-neutral-600">
                    {accountOverview.cancelAtPeriodEnd
                      ? `Auto-renew is off. Access ends ${
                          accountOverview.subscriptionExpiresAt
                            ? new Date(
                                accountOverview.subscriptionExpiresAt
                              ).toLocaleDateString()
                            : "at the end of this period"
                        }.`
                      : accountOverview.subscriptionTier === "BUSINESS"
                        ? "Your business profile now carries the verified blue business badge."
                        : `Congratulations${accountOverview.fullName ? `, ${accountOverview.fullName}` : ""}! Your account is verified with the Light Yellow badge and now gets priority campus audience reach, faster follower discovery, and full Creator Studio analytics.`}
                  </p>
                </div>
              </div>

              {!accountOverview.cancelAtPeriodEnd && accountOverview.canCancel && (
                <button
                  type="button"
                  onClick={handleCancelRenewal}
                  className={`cursor-pointer rounded-full border bg-white px-3.5 py-1.5 text-[11px] font-bold text-neutral-700 transition ${
                    accountOverview.subscriptionTier === "BUSINESS"
                      ? "border-blue-300 hover:bg-blue-100"
                      : "border-amber-300 hover:bg-amber-100"
                  }`}
                >
                  Cancel auto-renew
                </button>
              )}
            </div>

            {/* Immediate Unlocked Jomvera Profile Premium Benefits — visible only to verified subscribers */}
            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              <Link
                href={
                  accountOverview.handle
                    ? `/${encodeURIComponent(accountOverview.handle)}/profile`
                    : "/profile"
                }
                className="flex items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 transition hover:border-neutral-300"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                    <VerifiedTick
                      variant={
                        accountOverview.subscriptionTier === "BUSINESS"
                          ? "business"
                          : "creator"
                      }
                      className="h-4 w-4"
                    />
                    <span>Verified Badge Live</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Showing on your profile &amp; posts
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#A36D00]" />
              </Link>

              <Link
                href={
                  accountOverview.handle
                    ? `/${encodeURIComponent(accountOverview.handle)}/creator-rank`
                    : "/creator-rank"
                }
                className="flex items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 transition hover:border-neutral-300"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                    <BarChart3 className="h-4 w-4 text-[#E5A00D]" />
                    <span>Creator Studio Open</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Analytics, CreatorRank &amp; Boosts
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#A36D00]" />
              </Link>

              <Link
                href="/home"
                className="flex items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-3 transition hover:border-neutral-300"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                    <TrendingUp className="h-4 w-4 text-[#E5A00D]" />
                    <span>Audience Boost Active</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Priority reach &amp; follower discovery
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#A36D00]" />
              </Link>
            </div>
          </div>
        </section>
      )}

      <label className="block max-w-sm">
        <span className="mb-1.5 block text-xs font-bold text-neutral-700">
          Billing email for Paystack
        </span>
        <input
          type="email"
          required
          value={billingEmail}
          onChange={(event) => setBillingEmail(event.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
          className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-neutral-950"
        />
        <span className="mt-1 block text-[11px] text-neutral-500">
          Required for checkout if your account has no billing email.
        </span>
      </label>

      <div
        className={`grid gap-4 ${
          BUSINESS_SUBSCRIPTION_ENABLED
            ? "md:grid-cols-3"
            : "md:grid-cols-12"
        }`}
      >
        <article
          className={`flex flex-col rounded-3xl border border-neutral-200 bg-white p-5 ${
            BUSINESS_SUBSCRIPTION_ENABLED ? "" : "md:col-span-5"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-neutral-950">Standard</p>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold text-neutral-600">
              Unverified
            </span>
          </div>
          <p className="mt-2 text-2xl font-black text-neutral-950">
            ₦{SUBSCRIPTION_PLANS.STANDARD.amount}
            <span className="text-xs font-semibold text-neutral-500">
              /month
            </span>
          </p>
          <p className="mt-2 text-xs leading-relaxed text-neutral-600">
            {SUBSCRIPTION_PLANS.STANDARD.benefits}
          </p>

          <ul className="mt-4 flex-1 space-y-2 border-t border-neutral-100 pt-4 text-[11px] text-neutral-600">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>Share posts, photos, carousels, and short videos</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>Follow friends, comment, repost, and chat in Inbox</span>
            </li>
            <li className="flex items-start gap-2 text-neutral-500">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>No Light Yellow verified badge</span>
            </li>
            <li className="flex items-start gap-2 text-neutral-500">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>Creator Studio analytics &amp; priority reach locked</span>
            </li>
          </ul>

          <span className="mt-5 inline-flex items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] py-2 text-[11px] font-extrabold text-neutral-700">
            {accountOverview?.subscriptionTier === "STANDARD" &&
            !accountOverview?.isVerified
              ? "Your current free account"
              : "Free starting account"}
          </span>
        </article>

        {PAID_PLANS.map((plan) => {
          const isTestMode = paystackStatus?.mode === "test";
          const isBusinessPlan = plan.tier === "BUSINESS";
          const isCurrentPlan =
            accountOverview?.subscriptionTier === plan.tier &&
            accountOverview.isVerified;
          const isBlockedByOtherPlan =
            Boolean(accountOverview?.isVerified) &&
            !isCurrentPlan &&
            !isBusinessPlan;
          const isButtonDisabled =
            checkoutPlan !== "" ||
            needsSignIn ||
            (!isTestMode &&
              (accountLoading ||
                !accountOverview ||
                isCurrentPlan ||
                isBlockedByOtherPlan));

          return (
            <article
              key={plan.tier}
              id={isBusinessPlan ? "business-profile" : "creator-pro"}
              className={`jomvera-biz-plan-card jomvera-biz-plan-card-selected scroll-mt-24 flex flex-col rounded-3xl border p-5 ${
                BUSINESS_SUBSCRIPTION_ENABLED ? "" : "md:col-span-7"
              } ${
                isBusinessPlan
                  ? "border-blue-300 bg-blue-50/35"
                  : "border-[#EAB308] bg-amber-50/40"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-black text-neutral-950">
                  <span>{plan.name}</span>
                  <VerifiedTick
                    variant={isBusinessPlan ? "business" : "creator"}
                    className="h-5 w-5"
                  />
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                    isBusinessPlan
                      ? "bg-[#2563EB] text-white"
                      : isCurrentPlan
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-[#FEF08A] text-neutral-950"
                  }`}
                >
                  {isBusinessPlan
                    ? "Account Upgrade"
                    : isCurrentPlan
                      ? "Active · Verified ✓"
                      : "Grow Audience & Followers"}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-baseline gap-2">
                <p className="text-3xl font-black tracking-tight text-neutral-950">
                  ₦{plan.amount.toLocaleString("en-NG")}
                  <span className="text-xs font-bold text-neutral-500">
                    /month
                  </span>
                </p>
                {!isBusinessPlan && (
                  <span className="text-[11px] font-bold text-[#A36D00]">
                    Instant Light Yellow badge upon payment
                  </span>
                )}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                {plan.benefits}
              </p>

              {!isBusinessPlan && (
                <>
                  {/* Audience, Followers & Creator Benefits */}
                  <div className="mt-4 space-y-2.5 border-t border-neutral-200/80 pt-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-neutral-950">
                      <Sparkles className="h-3.5 w-3.5 text-[#E5A00D]" />
                      <span>
                        {isCurrentPlan
                          ? "Your Unlocked Jomvera Profile Premium Benefits"
                          : "What You Unlock Immediately After Payment"}
                      </span>
                    </p>
                    <ul className="space-y-2">
                      {CREATOR_PRO_BENEFITS.map((benefit) => (
                        <li
                          key={benefit.id}
                          className="flex items-start gap-2 text-[11px] leading-snug text-neutral-700"
                        >
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
                          <div>
                            <span className="font-extrabold text-neutral-950">
                              {benefit.title}:
                            </span>{" "}
                            <span>{benefit.description}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Creator Subscription Features & Payouts Coming Soon Notice inside card */}
                  <div className="mt-4 rounded-2xl border border-amber-300/80 bg-white px-3.5 py-2.5">
                    <p className="flex items-center gap-2 text-xs font-extrabold text-neutral-950">
                      <Wallet className="h-4 w-4 shrink-0 text-[#E5A00D]" />
                      <span>{CREATOR_PAYOUTS_COMING_SOON_NOTICE}</span>
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-600">
                      Get verified now to start building your audience,
                      followers, and monetisation eligibility ahead of launch.
                    </p>
                  </div>
                </>
              )}

              {isBusinessPlan && (
                <div className="mt-3 space-y-2 rounded-xl border border-blue-200/80 bg-white/90 p-3">
                  <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-blue-700">
                    <BriefcaseBusiness className="h-3.5 w-3.5" />
                    <span>Convert your normal account</span>
                  </p>
                  <p className="text-[10px] leading-relaxed text-neutral-600">
                    Turns your existing profile into an official company account
                    (like Moniepoint on X) with a square brand avatar, royal blue
                    badge, and business category.
                  </p>
                  <label className="block pt-1">
                    <span className="mb-1 block text-[10px] font-bold text-neutral-700">
                      Business Category
                    </span>
                    <select
                      value={businessCategory}
                      onChange={(event) =>
                        setBusinessCategory(event.target.value)
                      }
                      className="w-full rounded-lg border border-neutral-200 bg-[#FAFAF8] px-2.5 py-2 text-[11px] font-semibold text-neutral-900 outline-none focus:border-[#2563EB]"
                    >
                      {BUSINESS_PROFILE_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSubscribe(plan.tier)}
                disabled={isButtonDisabled}
                className={`mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-black transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isBusinessPlan
                    ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                    : isCurrentPlan
                      ? "bg-neutral-950 text-[#FEF08A] hover:bg-neutral-800"
                      : "bg-[#FEF08A] text-neutral-950 shadow-xs hover:bg-[#FDE047]"
                }`}
              >
                {checkoutPlan === plan.tier ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Opening Paystack checkout...</span>
                  </>
                ) : isCurrentPlan ? (
                  isTestMode ? (
                    "Test Jomvera Profile Premium Payment Again"
                  ) : (
                    "Jomvera Profile Premium Active · Light Yellow Badge Awarded"
                  )
                ) : !isTestMode && isBlockedByOtherPlan ? (
                  "Subscription active"
                ) : isBusinessPlan ? (
                  "Turn Account into Business"
                ) : (
                  <>
                    <VerifiedTick variant="creator" className="h-4 w-4" />
                    <span>Subscribe &amp; Get Verified · ₦1,500/mo</span>
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>

      {/* Monetisation Eligibility Requirements & Live Progress Tracker */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-black text-neutral-950 sm:text-base">
              <ShieldCheck className="h-5 w-5 text-[#E5A00D]" />
              <span>Creator Monetisation Eligibility</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              {accountOverview?.isVerified
                ? "Your Jomvera Profile Premium verification is active — track your live progress toward Jomvera Creator Monetisation below."
                : "Meet these requirements to qualify for Jomvera Creator Subscriptions & Payouts once launched."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black text-neutral-950">
            <Clock className="h-3.5 w-3.5" />
            <span>{CREATOR_PAYOUTS_COMING_SOON_NOTICE}</span>
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {CREATOR_MONETISATION_REQUIREMENTS.map((req) => {
            const elig = accountOverview?.monetisationEligibility;
            const isVerifiedUser = Boolean(accountOverview?.isVerified);

            let statusLabel = "Requirement";
            let isMet = false;
            let progressText: string | null = null;

            if (isVerifiedUser && elig) {
              switch (req.id) {
                case "age_18_plus":
                  statusLabel = "Confirmed at payout";
                  break;
                case "verified_account":
                  isMet = elig.isVerifiedAccount;
                  statusLabel = isMet ? "Met ✓" : "Required";
                  break;
                case "min_500_followers":
                  isMet = elig.followersCount >= elig.minFollowersTarget;
                  statusLabel = isMet ? "Met ✓" : "In progress";
                  progressText = `${elig.followersCount.toLocaleString()} / ${elig.minFollowersTarget.toLocaleString()} followers`;
                  break;
                case "active_paying_followers":
                  isMet =
                    elig.activePayingFollowersCount >=
                    elig.activePayingFollowersTarget;
                  statusLabel = isMet ? "Met ✓" : "In progress";
                  progressText = `${elig.activePayingFollowersCount} / ${elig.activePayingFollowersTarget} active paying followers`;
                  break;
                case "verified_email":
                  isMet = elig.emailVerified;
                  statusLabel = isMet ? "Verified ✓" : "Action needed";
                  break;
                case "active_2m_last_30d":
                  isMet =
                    elig.accountAgeDays >= elig.minAgeDaysActivity &&
                    elig.activeWithinLast30Days;
                  statusLabel = isMet ? "Met ✓" : "In progress";
                  progressText = `${elig.accountAgeDays} / ${elig.minAgeDaysActivity} days old · ${elig.recentPostsLast30Days} post${elig.recentPostsLast30Days === 1 ? "" : "s"} in last 30d`;
                  break;
                case "profile_3m_complete":
                  isMet =
                    elig.accountAgeDays >= elig.minAgeDaysProfile &&
                    elig.hasCompleteProfile;
                  statusLabel = isMet ? "Met ✓" : "In progress";
                  progressText = `${elig.accountAgeDays} / ${elig.minAgeDaysProfile} days old · ${
                    elig.hasCompleteProfile
                      ? "Profile complete"
                      : "Complete name, bio, photo & header"
                  }`;
                  break;
              }
            }

            return (
              <div
                key={req.id}
                className={`rounded-2xl border p-3.5 ${
                  isMet
                    ? "border-emerald-200 bg-emerald-50"
                    : "border-neutral-200 bg-[#FAFAF8]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    {isMet ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
                    )}
                    <p className="text-xs font-extrabold text-neutral-950">
                      {req.title}
                    </p>
                  </div>
                  {isVerifiedUser && (
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        isMet
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-neutral-200 text-neutral-700"
                      }`}
                    >
                      {statusLabel}
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-600">
                  {req.detail}
                </p>

                {progressText && (
                  <p className="mt-2 text-[11px] font-extrabold text-[#A36D00]">
                    {progressText}
                  </p>
                )}

                {isVerifiedUser &&
                  elig &&
                  req.id === "profile_3m_complete" && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {[
                        { label: "Display Name", ok: elig.hasDisplayName },
                        { label: "Bio", ok: elig.hasBio },
                        { label: "Profile Pic", ok: elig.hasAvatar },
                        { label: "Header Image", ok: elig.hasHeader },
                      ].map((part) => (
                        <span
                          key={part.label}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            part.ok
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-neutral-200 text-neutral-600"
                          }`}
                        >
                          {part.label} {part.ok ? "✓" : "•"}
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-xs font-extrabold text-neutral-950">
            {CREATOR_PAYOUTS_COMING_SOON_NOTICE}
          </p>
          {accountOverview?.isVerified ? (
            <Link
              href={
                accountOverview.handle
                  ? `/${encodeURIComponent(accountOverview.handle)}/creator-rank`
                  : "/creator-rank"
              }
              className="inline-flex items-center gap-1 text-xs font-extrabold text-[#A36D00] hover:underline"
            >
              <span>Open Creator Studio</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span className="text-[11px] font-bold text-neutral-600">
              Subscribe above to unlock live tracking &amp; your Light Yellow badge
            </span>
          )}
        </div>
      </section>

      {accountLoading && (
        <p className="flex items-center gap-2 text-xs text-neutral-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Checking your subscription status...
        </p>
      )}

      {/* Jomvera Sponsored Ads Pricing */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
              <Megaphone className="h-4 w-4 text-[#E5A00D]" />
              <span>Jomvera Sponsored Ads</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Businesses pay Jomvera to promote their products, services, events,
              and brands directly to students across campus.
            </p>
          </div>
          <Link
            href="/discover?view=ads&advertise=PROMO_7_DAYS"
            className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-[11px] font-extrabold text-white transition hover:bg-neutral-800"
          >
            <span>Launch Campaign</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#FCBC0C]" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {SPONSORED_AD_CAMPAIGN_IDS.map((campaignId) => {
            const campaign = SPONSORED_AD_CAMPAIGNS[campaignId];
            const isPopular = campaign.id === "PROMO_7_DAYS";
            return (
              <article
                key={campaign.id}
                className={`flex flex-col rounded-2xl border p-4 ${
                  isPopular
                    ? "border-amber-300 bg-amber-50/40"
                    : "border-neutral-200 bg-[#FAFAF8]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold capitalize text-neutral-950">
                    {campaign.label}
                  </p>
                  {isPopular && (
                    <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[9px] font-black uppercase text-neutral-950">
                      Popular
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xl font-black text-neutral-950">
                  ₦{campaign.amount.toLocaleString("en-NG")}
                </p>
                <p className="mt-1.5 flex-1 text-[11px] leading-relaxed text-neutral-600">
                  {campaign.summary}
                </p>
                <Link
                  href={`/discover?view=ads&advertise=${campaign.id}`}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1 rounded-full bg-neutral-950 px-3 py-2 text-[11px] font-bold text-white transition hover:bg-neutral-800"
                >
                  <span>Promote</span>
                  <ArrowRight className="h-3 w-3 text-[#FCBC0C]" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* Payment Records & Transaction Dates */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
              <ReceiptText className="h-4 w-4 text-[#E5A00D]" />
              <span>Payment Records</span>
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Your subscription checkout history, payment dates, references, and
              verification status.
            </p>
          </div>
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700">
            {(accountOverview?.payments || []).length} record
            {(accountOverview?.payments || []).length === 1 ? "" : "s"}
          </span>
        </div>

        {!accountOverview?.payments || accountOverview.payments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-200 bg-[#FAFAF8] p-6 text-center">
            <p className="text-xs font-bold text-neutral-700">
              No payment records yet
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              Once you start or complete a subscription checkout, your receipt
              and payment date will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {accountOverview.payments.map((payment) => {
              const isSuccess = payment.status === "success";
              const isPending = payment.status === "pending";
              const dateLabel = formatPaymentDate(
                payment.paidAt || payment.createdAt
              );
              return (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] px-4 py-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-neutral-950">
                        {getPaymentDisplayName(payment)}
                        {payment.businessName
                          ? ` · ${payment.businessName}`
                          : ""}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          isSuccess
                            ? "bg-emerald-100 text-emerald-800"
                            : isPending
                              ? "bg-amber-100 text-amber-900"
                              : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {isSuccess ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        <span>{isSuccess ? "Paid" : payment.status}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-neutral-500">
                      <span className="font-semibold text-neutral-700">
                        {payment.paidAt ? "Paid: " : "Date: "}
                        {dateLabel}
                      </span>
                      <span className="font-mono text-[10px] text-neutral-500">
                        Ref: {payment.reference}
                      </span>
                      {payment.channel && (
                        <span className="capitalize text-neutral-600">
                          via {payment.channel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="text-sm font-black text-neutral-950">
                      ₦{payment.amount.toLocaleString("en-NG")}
                    </span>

                    {isPending && (
                      <button
                        type="button"
                        onClick={() => void handleManualVerify(payment.reference)}
                        disabled={verifyingRef !== ""}
                        className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                      >
                        {verifyingRef === payment.reference ? (
                          <Loader2 className="h-3 w-3 animate-spin text-[#FCBC0C]" />
                        ) : (
                          <RefreshCw className="h-3 w-3 text-[#FCBC0C]" />
                        )}
                        <span>
                          {verifyingRef === payment.reference
                            ? "Verifying..."
                            : "Verify"}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <p className="border-t border-neutral-200 pt-3 text-[11px] text-neutral-500">
        Paid subscriptions renew monthly through Paystack. Annual subscriptions
        are not available until annual pricing is set.
      </p>
    </div>
  );
}
