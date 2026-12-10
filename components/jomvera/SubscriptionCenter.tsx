"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BUSINESS_PROFILE_CATEGORIES,
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
  SUBSCRIPTION_PLANS,
  type SubscriptionTier,
} from "@/types/database";
import { BUSINESS_SUBSCRIPTION_ENABLED } from "@/lib/subscriptions";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Megaphone,
  ReceiptText,
  RefreshCw,
} from "lucide-react";
import VerifiedTick from "@/components/jomvera/VerifiedTick";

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

type AccountOverview = {
  isVerified: boolean;
  isProfessional?: boolean;
  businessCategory?: string | null;
  subscriptionTier: SubscriptionTier;
  email: string | null;
  subscriptionExpiresAt: string | null;
  cancelAtPeriodEnd: boolean;
  canCancel: boolean;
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

  const refreshAccountOverview = async () => {
    const accountResponse = await fetch("/api/account/professional", {
      cache: "no-store",
    });
    const accountData = await accountResponse.json();
    if (!accountResponse.ok) {
      throw new Error(
        accountData.error || "Unable to refresh subscription status."
      );
    }
    setAccountOverview(accountData);
    return accountData as AccountOverview;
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
      setSavedBanner("Payment confirmed! Your subscription and record are updated.");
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
          setSavedBanner("Payment confirmed. Your verified subscription is active.");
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
              : "Subscribe to Jomvera Creator Pro or launch Sponsored Ads via Paystack."}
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

      {accountOverview?.isVerified && (
        <section
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
            accountOverview.subscriptionTier === "BUSINESS"
              ? "border-blue-200 bg-blue-50/80"
              : "border-amber-200 bg-amber-50"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <VerifiedTick
              variant={
                accountOverview.subscriptionTier === "BUSINESS"
                  ? "business"
                  : "creator"
              }
              className="mt-0.5 h-5 w-5"
            />
            <div>
              <p className="text-sm font-extrabold text-neutral-950">
                {SUBSCRIPTION_PLANS[
                  accountOverview.subscriptionTier
                ]?.name || "Verified subscription"} is active
              </p>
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
                    : "Your profile is verified with the yellow creator badge while this subscription is active."}
              </p>
            </div>
          </div>
          {!accountOverview.cancelAtPeriodEnd && accountOverview.canCancel && (
            <button
              type="button"
              onClick={handleCancelRenewal}
              className={`rounded-full border bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-700 ${
                accountOverview.subscriptionTier === "BUSINESS"
                  ? "border-blue-300 hover:bg-blue-100"
                  : "border-amber-300 hover:bg-amber-100"
              }`}
            >
              Cancel auto-renew
            </button>
          )}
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
          BUSINESS_SUBSCRIPTION_ENABLED ? "md:grid-cols-3" : "md:grid-cols-2"
        }`}
      >
        <article className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-4">
          <p className="text-xs font-extrabold text-neutral-950">Standard</p>
          <p className="mt-2 text-xl font-black text-neutral-950">
            ₦{SUBSCRIPTION_PLANS.STANDARD.amount}
            <span className="text-xs font-semibold text-neutral-500">
              /month
            </span>
          </p>
          <p className="mt-2 flex-1 text-[11px] leading-relaxed text-neutral-600">
            {SUBSCRIPTION_PLANS.STANDARD.benefits}
          </p>
          <span className="mt-4 inline-block text-[11px] font-bold text-emerald-700">
            {accountOverview?.subscriptionTier === "STANDARD"
              ? "Current subscription"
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
              id={isBusinessPlan ? "business-profile" : undefined}
              className={`scroll-mt-24 flex flex-col rounded-2xl border p-4 ${
                isBusinessPlan
                  ? "border-blue-300 bg-blue-50/35"
                  : "border-amber-200 bg-amber-50/25"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                  <span>{plan.name}</span>
                  <VerifiedTick
                    variant={isBusinessPlan ? "business" : "creator"}
                    className="h-4 w-4"
                  />
                </span>
                {isBusinessPlan && (
                  <span className="rounded-full bg-[#2563EB] px-2 py-0.5 text-[9px] font-black uppercase text-white">
                    Account Upgrade
                  </span>
                )}
              </div>
              <p className="mt-2 text-xl font-black text-neutral-950">
                ₦{plan.amount.toLocaleString("en-NG")}
                <span className="text-xs font-semibold text-neutral-500">
                  /month
                </span>
              </p>
              <p className="mt-2 min-h-10 flex-1 text-[11px] leading-relaxed text-neutral-600">
                {plan.benefits}
              </p>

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
                className={`mt-4 inline-flex w-full items-center justify-center rounded-full px-3 py-2 text-[11px] font-bold text-white transition disabled:opacity-50 ${
                  isBusinessPlan
                    ? "bg-[#2563EB] hover:bg-[#1D4ED8]"
                    : "bg-neutral-950 hover:bg-neutral-800"
                }`}
              >
                {checkoutPlan === plan.tier
                  ? "Opening checkout..."
                  : isCurrentPlan
                    ? isTestMode
                      ? "Test payment again"
                      : "Current subscription"
                    : !isTestMode && isBlockedByOtherPlan
                      ? "Subscription active"
                      : isBusinessPlan
                        ? "Turn Account into Business (₦5,000/mo)"
                        : "Subscribe"}
              </button>
            </article>
          );
        })}
      </div>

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

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
