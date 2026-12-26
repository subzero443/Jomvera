"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import {
  CAMPUS_BUSINESS_PLANS,
  type CampusBusinessPlanTier,
} from "@/types/database";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Store,
  User,
} from "lucide-react";

type SelectedIntent = CampusBusinessPlanTier | "ads_only";

const BUSINESS_ONBOARDING_STORAGE_KEY = "jomvera_business_onboarding_v1";

function BusinessRegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const planParam = searchParams.get("plan");
  const initialPlan: SelectedIntent =
    planParam === "basic" || planParam === "premium" || planParam === "ads_only"
      ? planParam
      : "ads_only";

  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState<
    "Local Business" | "Entrepreneur / Startup" | "Tech Company / Partner"
  >("Local Business");
  const [contactName, setContactName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [campus, setCampus] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedPlan, setSelectedPlan] = useState<SelectedIntent>(initialPlan);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: contactName.trim() || businessName.trim(),
          email: email.trim().toLowerCase(),
          phone: whatsapp.trim(),
          campus: campus.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        session?: unknown;
      };

      if (!res.ok) {
        throw new Error(
          data.error || "Unable to create your business account right now."
        );
      }

      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            BUSINESS_ONBOARDING_STORAGE_KEY,
            JSON.stringify({
              businessName: businessName.trim(),
              businessType,
              whatsapp: whatsapp.trim(),
              campus: campus.trim(),
              plan: selectedPlan,
              email: email.trim().toLowerCase(),
              createdAt: new Date().toISOString(),
            })
          );
        } catch {
          // Ignore storage restrictions
        }
      }

      if (data.session) {
        const dest =
          selectedPlan === "ads_only"
            ? "/business/dashboard?tab=ads"
            : "/business/dashboard";
        router.push(dest);
        router.refresh();
        return;
      }

      setVerificationSent(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to create your business account right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950 dark:bg-[#0D0D10] dark:text-white">
      <header className="border-b border-neutral-200/80 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-[#121216]/95">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <JomveraLogo size="sm" whiteBg={false} />
            <span className="hidden rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#A36D00] sm:inline-flex dark:bg-amber-500/15 dark:text-[#FCBC0C]">
              Business Portal
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <ThemeToggle variant="compact" />
            <Link
              href="/business"
              className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-800 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
        {verificationSent ? (
          <div className="rounded-3xl border border-amber-200 bg-white p-7 text-center shadow-lg sm:p-10 dark:border-neutral-800 dark:bg-[#16161a]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-500/15">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h1 className="mt-4 text-2xl font-black">
              Verify your email to activate{" "}
              <span className="text-[#E5A00D]">
                {businessName || "your business portal"}
              </span>
            </h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
              We sent a verification link to <strong>{email}</strong>. Click it,
              then sign in to launch your business page or sponsored ad
              campaign.
            </p>
            <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
              <Link
                href="/login?redirect=%2Fbusiness%2Fdashboard"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-3 text-sm font-black text-[#FCBC0C] transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
              >
                <span>Sign In to Business Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/business"
                className="inline-flex items-center justify-center rounded-full border border-neutral-200 px-6 py-3 text-sm font-bold text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:text-neutral-300"
              >
                Back to Portal
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-sm sm:p-9 dark:border-neutral-800 dark:bg-[#16161a]">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950">
                <Store className="h-5 w-5" />
              </span>
              <div>
                <h1 className="text-xl font-black tracking-tight sm:text-2xl">
                  Create your Business Account
                </h1>
                <p className="mt-1 text-xs font-medium text-neutral-600 sm:text-sm dark:text-neutral-400">
                  For local businesses, entrepreneurs &amp; tech companies
                  advertising to students — skips student onboarding completely.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                >
                  {errorMsg}
                </p>
              )}

              {/* Plan / Goal picker */}
              <div>
                <span className="mb-2 block text-xs font-extrabold text-neutral-800 dark:text-neutral-200">
                  What would you like to start with?
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {[
                    {
                      id: "ads_only" as const,
                      title: "Campaign Ads",
                      price: "From ₦2,000",
                    },
                    {
                      id: "basic" as const,
                      title: "Business Basic",
                      price: `₦${CAMPUS_BUSINESS_PLANS.basic.amount.toLocaleString()}/mo`,
                    },
                    {
                      id: "premium" as const,
                      title: "Business Premium",
                      price: `₦${CAMPUS_BUSINESS_PLANS.premium.amount.toLocaleString()}/mo`,
                    },
                  ].map((opt) => {
                    const active = selectedPlan === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedPlan(opt.id)}
                        className={`cursor-pointer rounded-2xl border px-3 py-2.5 text-left transition ${
                          active
                            ? "border-[#FCBC0C] bg-amber-50 ring-1 ring-[#FCBC0C] dark:bg-amber-500/15"
                            : "border-neutral-200 bg-[#FAFAF8] hover:border-neutral-400 dark:border-neutral-700 dark:bg-neutral-900"
                        }`}
                      >
                        <span className="block text-xs font-black text-neutral-950 dark:text-white">
                          {opt.title}
                        </span>
                        <span className="block text-[11px] font-bold text-[#A36D00] dark:text-[#FCBC0C]">
                          {opt.price}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                    Business / Brand Name *
                  </span>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      required
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. PayFlow Tech or Tasty Bite"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                    Business Type *
                  </span>
                  <select
                    value={businessType}
                    onChange={(e) =>
                      setBusinessType(
                        e.target.value as
                          | "Local Business"
                          | "Entrepreneur / Startup"
                          | "Tech Company / Partner"
                      )
                    }
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm font-medium outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                  >
                    <option value="Local Business">Local / Campus Business</option>
                    <option value="Entrepreneur / Startup">
                      Young Entrepreneur / Startup
                    </option>
                    <option value="Tech Company / Partner">
                      Tech Company / Partner Brand
                    </option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                    Contact Person Name *
                  </span>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                    WhatsApp / Phone Number *
                  </span>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="tel"
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="e.g. +234 803 123 4567"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                    />
                  </div>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  Target Campus or City (Optional)
                </span>
                <div className="relative">
                  <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="text"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    placeholder="e.g. FUTA, UNILAG, Lagos, or Nationwide"
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                  />
                </div>
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                    Business Email *
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                    Password (min 8 chars) *
                  </span>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:focus:border-[#FCBC0C]"
                    />
                  </div>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-3.5 text-sm font-black text-[#FCBC0C] shadow-sm transition hover:bg-neutral-800 disabled:opacity-60 dark:bg-[#FCBC0C] dark:text-neutral-950 dark:hover:bg-[#e5aa06]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating Business Account...</span>
                  </>
                ) : (
                  <>
                    <span>Create Business Account &amp; Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-5 text-center text-xs font-medium text-neutral-600 dark:text-neutral-400">
              Already have a Jomvera account?{" "}
              <Link
                href="/login?redirect=%2Fbusiness%2Fdashboard"
                className="font-extrabold text-[#A36D00] hover:underline dark:text-[#FCBC0C]"
              >
                Sign in to Business Dashboard →
              </Link>
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default function BusinessRegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <BusinessRegisterForm />
    </Suspense>
  );
}
