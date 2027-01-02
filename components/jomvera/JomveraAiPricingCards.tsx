"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AI_PLANS,
  AI_TIER_CARD_ORDER,
  formatNgn,
  type AiBillingCycle,
  type AiPlanId,
  type PaidAiPlanId,
} from "@/lib/ai/plans";
import type { UserAiPlanStatus } from "@/lib/ai/entitlements";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

interface JomveraAiPricingCardsProps {
  mode?: "public" | "account";
  callbackPath?: string;
  compactHeader?: boolean;
  layout?: "grid" | "carousel";
  onStatusLoaded?: (status: UserAiPlanStatus | null) => void;
}

function renderPlanFeature(item: string) {
  const match = item.match(/^(Everyday AI|Scholarships):\s*(.+)$/i);
  if (!match) return <span>{item}</span>;
  const [, label, rest] = match;
  return (
    <span>
      <strong className="font-extrabold">{label}:</strong> {rest}
    </span>
  );
}

function UsageBar({
  label,
  used,
  max,
  unlimitedLabel,
}: {
  label: string;
  used: number;
  max: number;
  unlimitedLabel?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const isNearLimit = max > 0 && pct >= 85;
  return (
    <div className="rounded-2xl border border-neutral-200/80 bg-white p-3 dark:border-neutral-800 dark:bg-[#0f0f13]">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-neutral-600 dark:text-neutral-300">
          {label}
        </span>
        <span
          className={`font-black tabular-nums ${
            isNearLimit
              ? "text-amber-600 dark:text-[#FCBC0C]"
              : "text-neutral-950 dark:text-white"
          }`}
        >
          {unlimitedLabel ? `${used} · ${unlimitedLabel}` : `${used} / ${max}`}
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
        <div
          className={`h-full rounded-full transition-all ${
            isNearLimit ? "bg-amber-500" : "bg-neutral-950 dark:bg-[#FCBC0C]"
          }`}
          style={{ width: `${Math.max(used > 0 ? 6 : 0, pct)}%` }}
        />
      </div>
    </div>
  );
}

export default function JomveraAiPricingCards({
  mode = "public",
  callbackPath = "/pricing",
  compactHeader = false,
  layout = "grid",
  onStatusLoaded,
}: JomveraAiPricingCardsProps) {
  const router = useRouter();
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [authenticated, setAuthenticated] = useState<boolean>(mode === "account");
  const [status, setStatus] = useState<UserAiPlanStatus | null>(null);
  const [billingEmail, setBillingEmail] = useState("");
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<PaidAiPlanId | "">("");
  const [verifying, setVerifying] = useState(false);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const carouselPlanIds: readonly AiPlanId[] = [
    ...AI_TIER_CARD_ORDER,
    "AI_SPRINT_7D",
  ];

  const scrollToSlide = useCallback((index: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(carouselPlanIds.length - 1, index));
    const targetCard = el.children[clamped] as HTMLElement | undefined;
    if (targetCard) {
      el.scrollTo({
        left: Math.max(0, targetCard.offsetLeft - el.offsetLeft - 8),
        behavior: "smooth",
      });
    }
    setActiveSlideIndex(clamped);
  }, [carouselPlanIds.length]);

  const handleCarouselScroll = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let closest = 0;
    let minDist = Number.POSITIVE_INFINITY;
    Array.from(el.children).forEach((child, idx) => {
      const node = child as HTMLElement;
      const cardCenter = node.offsetLeft - el.offsetLeft + node.offsetWidth / 2;
      const dist = Math.abs(cardCenter - center);
      if (dist < minDist) {
        minDist = dist;
        closest = idx;
      }
    });
    setActiveSlideIndex(closest);
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/ai/plan/status", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setAuthenticated(Boolean(data.authenticated));
        setStatus(data.status || null);
        if (typeof data.email === "string") setBillingEmail(data.email);
        onStatusLoaded?.(data.status || null);
      }
    } catch {
      // Keep cards rendered cleanly even offline
    } finally {
      setLoadingStatus(false);
    }
  }, [onStatusLoaded]);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/plan/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAuthenticated(Boolean(data.authenticated));
        setStatus(data.status || null);
        if (typeof data.email === "string") setBillingEmail(data.email);
        onStatusLoaded?.(data.status || null);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, [onStatusLoaded]);

  // Automatically verify Paystack redirect for Jomvera AI plans
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    const reference = params.get("reference");
    const purpose = params.get("purpose");
    if (payment !== "success" || !reference || purpose !== "jomvera_ai_plan") {
      return;
    }

    let cancelled = false;
    const verifyPayment = async () => {
      setVerifying(true);
      setBanner(null);
      try {
        const res = await fetch(
          `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setBanner({
            type: "error",
            text:
              data.error ||
              "We could not verify your payment yet. Refresh in a moment.",
          });
          return;
        }
        setBanner({
          type: "success",
          text:
            data.message ||
            "Your Jomvera AI plan is now active. Enjoy your upgraded limits!",
        });
        await fetchStatus();
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("payment");
        cleanUrl.searchParams.delete("reference");
        cleanUrl.searchParams.delete("trxref");
        cleanUrl.searchParams.delete("purpose");
        window.history.replaceState({}, "", cleanUrl.toString());
      } catch {
        if (!cancelled) {
          setBanner({
            type: "error",
            text: "Network error while verifying your Paystack payment.",
          });
        }
      } finally {
        if (!cancelled) setVerifying(false);
      }
    };

    const timer = window.setTimeout(() => {
      void verifyPayment();
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [fetchStatus]);

  const handleCheckout = async (
    aiPlanId: PaidAiPlanId,
    selectedCycle: AiBillingCycle
  ) => {
    if (!authenticated) {
      router.push(`/register?next=${encodeURIComponent(callbackPath)}`);
      return;
    }

    setCheckoutPlan(aiPlanId);
    setBanner(null);
    try {
      const res = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "jomvera_ai_plan",
          aiPlanId,
          billingCycle: selectedCycle,
          billingEmail: billingEmail.trim() || undefined,
          callbackPath,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.authorization_url) {
        setBanner({
          type: "error",
          text: data.error || "Unable to start Paystack checkout right now.",
        });
        return;
      }
      window.location.assign(data.authorization_url);
    } catch {
      setBanner({
        type: "error",
        text: "Network error while launching Paystack checkout.",
      });
    } finally {
      setCheckoutPlan("");
    }
  };

  const activePlanId: AiPlanId = status?.planId || "AI_FREE";
  const sprint = AI_PLANS.AI_SPRINT_7D;
  const formattedExpiry = status?.expiresAt
    ? new Date(status.expiresAt).toLocaleDateString("en-NG", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <section
      aria-label="Jomvera AI Pricing Plans"
      className="space-y-5 sm:space-y-6"
    >
      {/* Header + Billing Cycle Toggle */}
      <div
        className={`flex flex-col gap-4 ${
          compactHeader
            ? "sm:flex-row sm:items-end sm:justify-between"
            : "items-center text-center"
        }`}
      >
        <div className={compactHeader ? "max-w-xl" : "mx-auto max-w-2xl"}>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#9A6700] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#FCBC0C]">
            <Sparkles className="h-3 w-3 text-[#E5A00D]" />
            <span>Jomvera AI Pricing</span>
          </span>
          <h2
            className={`mt-2.5 font-black tracking-tight text-neutral-950 dark:text-white ${
              compactHeader
                ? "text-xl sm:text-2xl"
                : "text-2xl sm:text-4xl lg:text-[42px] lg:leading-[1.12]"
            }`}
          >
            Everyday AI &amp; verified scholarships.{" "}
            <span className="text-[#C98E00] dark:text-[#FCBC0C]">
              Built for anyone.
            </span>
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-neutral-600 sm:text-sm dark:text-neutral-400">
            Use Jomvera AI daily for studying, writing, coding, and planning — plus{" "}
            <strong className="font-extrabold text-neutral-950 dark:text-white">
              100% free
            </strong>{" "}
            verified scholarship discovery and live provider updates.
          </p>
        </div>

        {/* Monthly / Yearly Toggle */}
        <div className="inline-flex max-w-full shrink-0 items-center self-center rounded-full border border-neutral-200 bg-neutral-100 p-1 sm:self-auto dark:border-neutral-700 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => setCycle("monthly")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold transition sm:px-4 ${
              cycle === "monthly"
                ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle("yearly")}
            className={`cursor-pointer inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition sm:px-4 ${
              cycle === "yearly"
                ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                : "text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white"
            }`}
          >
            <span>Yearly</span>
            <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-black uppercase text-emerald-800">
              Save 25%
            </span>
          </button>
        </div>
      </div>

      {/* Status / Verification Banner */}
      {verifying && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950">
          <Loader2 className="h-4 w-4 animate-spin text-[#C98E00]" />
          <span>Verifying your Paystack payment and activating your AI plan…</span>
        </div>
      )}
      {banner && (
        <div
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-bold ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200"
          }`}
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{banner.text}</span>
        </div>
      )}

      {/* Signed-in Live Usage Snapshot */}
      {authenticated && status && (
        <div className="rounded-3xl border border-amber-200/80 bg-amber-50/45 p-4 sm:p-5 dark:border-amber-500/25 dark:bg-amber-500/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C]">
                {status.planId === "AI_PREMIUM" ? (
                  <Crown className="h-4.5 w-4.5" />
                ) : (
                  <Sparkles className="h-4.5 w-4.5" />
                )}
              </span>
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#9A6700] dark:text-[#FCBC0C]">
                  Your Active AI Plan
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-black text-neutral-950 dark:text-white">
                    {status.planName}
                  </p>
                  {formattedExpiry && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-neutral-600 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:text-neutral-300 dark:ring-neutral-700">
                      Active until {formattedExpiry}
                    </span>
                  )}
                </div>
              </div>
            </div>
            {!status.isPaid && (
              <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400">
                Upgrade anytime via Paystack — instant activation
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:gap-2.5 lg:grid-cols-4">
            <UsageBar
              label="AI Chat Today"
              used={status.usage.chatToday}
              max={status.limits.chatPerDay}
              unlimitedLabel={
                status.planId === "AI_PREMIUM" ? "Fair-use ∞" : undefined
              }
            />
            <UsageBar
              label="SOP Grades / mo"
              used={status.usage.sopGradesMonth}
              max={status.limits.sopGradesPerMonth}
              unlimitedLabel={
                status.planId === "AI_PREMIUM" ? "Unlimited" : undefined
              }
            />
            <UsageBar
              label="A4 Exports / mo"
              used={status.usage.draftExportsMonth}
              max={status.limits.draftExportsPerMonth}
              unlimitedLabel={
                status.planId === "AI_PREMIUM" ? "Unlimited" : undefined
              }
            />
            <UsageBar
              label="Vault Documents"
              used={status.usage.vaultDocs}
              max={status.limits.vaultFilesMax}
            />
          </div>
        </div>
      )}

      {/* Plan Cards: Horizontal Swipe Carousel (for popup) or Responsive Grid */}
      {layout === "carousel" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <p className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
              Swipe left or right to compare all {carouselPlanIds.length} plans →
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous plan"
                disabled={activeSlideIndex <= 0}
                onClick={() => scrollToSlide(activeSlideIndex - 1)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition hover:border-[#FCBC0C] disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next plan"
                disabled={activeSlideIndex >= carouselPlanIds.length - 1}
                onClick={() => scrollToSlide(activeSlideIndex + 1)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition hover:border-[#FCBC0C] disabled:cursor-not-allowed disabled:opacity-40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 pr-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {carouselPlanIds.map((planId) => {
              const plan = AI_PLANS[planId];
              const isFree = planId === "AI_FREE";
              const isPremium = planId === "AI_PREMIUM";
              const isBasic = planId === "AI_BASIC";
              const isSprint = planId === "AI_SPRINT_7D";
              const isCurrent = authenticated && activePlanId === planId;
              const priceNgn = isFree
                ? 0
                : isSprint
                  ? plan.oneTimePriceNgn ?? 1000
                  : cycle === "yearly" && plan.yearlyPriceNgn
                    ? plan.yearlyPriceNgn
                    : plan.monthlyPriceNgn;
              const priceSuffix = isFree
                ? "/month"
                : isSprint
                  ? " once"
                  : cycle === "yearly"
                    ? "/year"
                    : "/month";
              const monthlyEq =
                !isFree && !isSprint && cycle === "yearly" && plan.yearlyPriceNgn
                  ? Math.round(plan.yearlyPriceNgn / 12)
                  : null;

              return (
                <article
                  key={plan.id}
                  className={`relative flex w-[84%] max-w-[330px] shrink-0 snap-center flex-col rounded-3xl border p-4 transition sm:w-[320px] sm:p-5 ${
                    isPremium
                      ? "border-[#E5A00D] bg-neutral-950 text-white shadow-[0_18px_40px_-18px_rgba(252,188,12,0.45)]"
                      : isBasic
                        ? "border-amber-300 bg-amber-50/40 text-neutral-950 dark:border-amber-500/40 dark:bg-[#141418] dark:text-white"
                        : isSprint
                          ? "border-amber-300/90 bg-gradient-to-b from-[#FFFBEA] to-white text-neutral-950 dark:border-amber-500/35 dark:from-[#1b170e] dark:to-[#141418] dark:text-white"
                          : "border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-[#141418] dark:text-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-base font-black tracking-tight">
                      {isSprint && <Zap className="h-4 w-4 text-[#C98E00]" />}
                      <span>{plan.shortName}</span>
                    </h3>
                    {isCurrent ? (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          isPremium
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        Active Plan ✓
                      </span>
                    ) : plan.badge ? (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          isPremium
                            ? "bg-[#FCBC0C] text-neutral-950"
                            : "bg-[#FEF08A] text-neutral-950"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    ) : (
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                        Always Free
                      </span>
                    )}
                  </div>

                  <div className="mt-3.5">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="text-3xl font-black tracking-tight">
                        {formatNgn(priceNgn)}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          isPremium
                            ? "text-neutral-400"
                            : "text-neutral-500 dark:text-neutral-400"
                        }`}
                      >
                        {priceSuffix}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[11px] font-bold ${
                        isPremium
                          ? "text-[#FCBC0C]"
                          : "text-[#9A6700] dark:text-[#FCBC0C]"
                      }`}
                    >
                      {isFree
                        ? "$0 · No card required"
                        : isSprint
                          ? "7 full days · Zero auto-renewal"
                          : monthlyEq
                            ? `${formatNgn(monthlyEq)}/mo billed yearly`
                            : `${plan.usdHint} · Paid securely via Paystack`}
                    </p>
                  </div>

                  <p
                    className={`mt-2 text-xs leading-relaxed ${
                      isPremium
                        ? "text-neutral-300"
                        : "text-neutral-600 dark:text-neutral-400"
                    }`}
                  >
                    {plan.tagline}
                  </p>

                  <ul
                    className={`mt-4 flex-1 space-y-2 border-t pt-3.5 text-[11.5px] leading-snug ${
                      isPremium
                        ? "border-neutral-800 text-neutral-200"
                        : "border-neutral-200/80 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                    }`}
                  >
                    {plan.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isPremium
                              ? "text-[#FCBC0C]"
                              : isBasic || isSprint
                                ? "text-[#C98E00]"
                                : "text-emerald-600"
                          }`}
                        />
                        {renderPlanFeature(item)}
                      </li>
                    ))}
                    {plan.lockedHighlights?.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-neutral-400 dark:text-neutral-500"
                      >
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5">
                    {isFree ? (
                      <Link
                        href={authenticated ? "/opportunities" : "/register?next=/opportunities"}
                        className="jv-btn jv-btn-secondary w-full"
                      >
                        <span>
                          {authenticated
                            ? isCurrent
                              ? "Open Jomvera AI"
                              : "Explore Free Tier"
                            : "Start Free Account"}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingStatus || checkoutPlan !== "" || isCurrent}
                        onClick={() =>
                          void handleCheckout(
                            plan.id as PaidAiPlanId,
                            isSprint ? "one_time" : cycle
                          )
                        }
                        className={`jv-btn w-full ${
                          isPremium ? "jv-btn-gold" : "jv-btn-primary"
                        }`}
                      >
                        {checkoutPlan === plan.id ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Opening Paystack…</span>
                          </>
                        ) : isCurrent ? (
                          <span>Current Active Plan ✓</span>
                        ) : (
                          <>
                            <span>
                              {isSprint
                                ? `Buy 7-Day Pass · ${formatNgn(priceNgn)}`
                                : authenticated
                                  ? `Upgrade to ${plan.shortName} · ${formatNgn(priceNgn)}`
                                  : `Get ${plan.shortName} · ${formatNgn(priceNgn)}`}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Clickable Swipe Indicator Dots */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {carouselPlanIds.map((planId, idx) => {
              const plan = AI_PLANS[planId];
              const isActive = idx === activeSlideIndex;
              return (
                <button
                  key={planId}
                  type="button"
                  onClick={() => scrollToSlide(idx)}
                  aria-label={`View ${plan.shortName} plan`}
                  className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                    isActive
                      ? "bg-neutral-950 text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
                      : "bg-neutral-200/80 text-neutral-600 hover:bg-neutral-300 dark:bg-neutral-800 dark:text-neutral-400"
                  }`}
                >
                  {plan.shortName}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
      <>
      {/* Main 3-Column Tier Grid */}
      <div className="grid gap-4 lg:grid-cols-3">
        {AI_TIER_CARD_ORDER.map((planId) => {
          const plan = AI_PLANS[planId];
          const isFree = planId === "AI_FREE";
          const isPremium = planId === "AI_PREMIUM";
          const isBasic = planId === "AI_BASIC";
          const isCurrent = authenticated && activePlanId === planId;
          const priceNgn = isFree
            ? 0
            : cycle === "yearly" && plan.yearlyPriceNgn
              ? plan.yearlyPriceNgn
              : plan.monthlyPriceNgn;
          const priceSuffix = isFree
            ? "/month"
            : cycle === "yearly"
              ? "/year"
              : "/month";
          const monthlyEq =
            !isFree && cycle === "yearly" && plan.yearlyPriceNgn
              ? Math.round(plan.yearlyPriceNgn / 12)
              : null;

          return (
            <article
              key={plan.id}
              className={`relative flex flex-col rounded-3xl border p-4 transition sm:p-6 ${
                isPremium
                  ? "border-[#E5A00D] bg-neutral-950 text-white shadow-[0_20px_50px_-20px_rgba(252,188,12,0.45)]"
                  : isBasic
                    ? "border-amber-300 bg-amber-50/35 text-neutral-950 dark:border-amber-500/40 dark:bg-[#141418] dark:text-white"
                    : "border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-[#141418] dark:text-white"
              }`}
            >
              {/* Top Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-base font-black tracking-tight">
                    {plan.shortName}
                  </h3>
                </div>
                {isCurrent ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      isPremium
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    Active Plan ✓
                  </span>
                ) : plan.badge ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      isPremium
                        ? "bg-[#FCBC0C] text-neutral-950"
                        : "bg-[#FEF08A] text-neutral-950"
                    }`}
                  >
                    {plan.badge}
                  </span>
                ) : (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-extrabold text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
                    Always Free
                  </span>
                )}
              </div>

              {/* Price */}
              <div className="mt-4">
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span className="text-3xl font-black tracking-tight sm:text-4xl">
                    {formatNgn(priceNgn)}
                  </span>
                  <span
                    className={`text-xs font-bold ${
                      isPremium
                        ? "text-neutral-400"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {priceSuffix}
                  </span>
                </div>
                <p
                  className={`mt-1 text-[11px] font-bold ${
                    isPremium
                      ? "text-[#FCBC0C]"
                      : "text-[#9A6700] dark:text-[#FCBC0C]"
                  }`}
                >
                  {isFree
                    ? "$0 · No card required"
                    : monthlyEq
                      ? `${formatNgn(monthlyEq)}/mo billed yearly`
                      : `${plan.usdHint} · Paid securely via Paystack`}
                </p>
              </div>

              <p
                className={`mt-2.5 text-xs leading-relaxed ${
                  isPremium
                    ? "text-neutral-300"
                    : "text-neutral-600 dark:text-neutral-400"
                }`}
              >
                {plan.tagline}
              </p>

              {/* Features List */}
              <ul
                className={`mt-5 flex-1 space-y-2.5 border-t pt-4 text-xs ${
                  isPremium
                    ? "border-neutral-800 text-neutral-200"
                    : "border-neutral-200/80 text-neutral-700 dark:border-neutral-800 dark:text-neutral-300"
                }`}
              >
                {plan.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        isPremium
                          ? "text-[#FCBC0C]"
                          : isBasic
                            ? "text-[#C98E00]"
                            : "text-emerald-600"
                      }`}
                    />
                    {renderPlanFeature(item)}
                  </li>
                ))}
                {plan.lockedHighlights?.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-neutral-400 dark:text-neutral-500"
                  >
                    <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* Action Button */}
              <div className="mt-6">
                {isFree ? (
                  authenticated ? (
                    <Link
                      href="/opportunities"
                      className="jv-btn jv-btn-secondary w-full"
                    >
                      <span>{isCurrent ? "Open Jomvera AI" : "Explore Free Tier"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    <Link
                      href="/register?next=/opportunities"
                      className="jv-btn jv-btn-secondary w-full"
                    >
                      <span>Start Free Account</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )
                ) : (
                  <button
                    type="button"
                    disabled={loadingStatus || checkoutPlan !== "" || isCurrent}
                    onClick={() =>
                      void handleCheckout(
                        plan.id as PaidAiPlanId,
                        cycle
                      )
                    }
                    className={`jv-btn w-full ${
                      isPremium ? "jv-btn-gold" : "jv-btn-primary"
                    }`}
                  >
                    {checkoutPlan === plan.id ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Opening Paystack…</span>
                      </>
                    ) : isCurrent ? (
                      <span>Current Active Plan ✓</span>
                    ) : (
                      <>
                        <span>
                          {authenticated
                            ? `Upgrade to ${plan.shortName} · ${formatNgn(priceNgn)}`
                            : `Get ${plan.shortName} · ${formatNgn(priceNgn)}`}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* 7-Day Deadline Sprint Pass Strip */}
      <div className="flex flex-col gap-4 rounded-3xl border border-amber-200 bg-gradient-to-r from-[#FFFBEA] via-white to-[#FEF9C3]/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 dark:border-amber-500/30 dark:from-[#17140d] dark:via-[#141418] dark:to-[#17140d]">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C]">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-black text-neutral-950 sm:text-base dark:text-white">
                {sprint.name} — {formatNgn(sprint.oneTimePriceNgn ?? 1000)}{" "}
                <span className="text-xs font-bold text-neutral-500">
                  once (no renewal)
                </span>
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black uppercase text-[#9A6700]">
                <Flame className="h-3 w-3" />
                <span>Deadline Booster</span>
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
              {sprint.limits.chatLabel} · {sprint.limits.sopLabel} ·{" "}
              {sprint.limits.exportLabel} · {sprint.limits.vaultLabel} — perfect
              right before PTDF, Chevening, Mastercard, or MTN deadlines.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loadingStatus || checkoutPlan !== ""}
          onClick={() => void handleCheckout("AI_SPRINT_7D", "one_time")}
          className="jv-btn jv-btn-primary w-full shrink-0 sm:w-auto"
        >
          {checkoutPlan === "AI_SPRINT_7D" ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Opening Paystack…</span>
            </>
          ) : (
            <>
              <span>Buy 7-Day Pass · ₦1,000</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
      </>
      )}

      {/* Billing Email Fallback for Signed-In Accounts Without Email */}
      {authenticated && mode === "account" && !billingEmail && (
        <label className="block max-w-sm">
          <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
            Billing email for Paystack receipt
          </span>
          <input
            type="email"
            value={billingEmail}
            onChange={(e) => setBillingEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
        </label>
      )}

      {/* Trust Note */}
      <p className="text-center text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
        Secured by Paystack · Cancel anytime · Everyday AI chat &amp; verified
        scholarship tracking included for everyone.
      </p>
    </section>
  );
}
