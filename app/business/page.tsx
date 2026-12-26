"use client";

import React from "react";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import {
  CAMPUS_BUSINESS_PLANS,
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
} from "@/types/database";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Megaphone,
  Rocket,
  ShieldCheck,
  Sparkles,
  Store,
  Users,
} from "lucide-react";

const AUDIENCES = [
  {
    id: "vendors",
    icon: Store,
    badge: "Campus Vendors",
    title: "Local Businesses & Hostels",
    desc: "Food vendors, fashion brands, barbers, salons, delivery riders, and hostels — list your shop in Discover with direct WhatsApp ordering.",
    accent: "bg-amber-100 text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]",
  },
  {
    id: "entrepreneurs",
    icon: Sparkles,
    badge: "Young Entrepreneurs",
    title: "Side Hustles & Student Brands",
    desc: "Keep your business catalog, offers, and customer enquiries separate from your personal Jomvera profile.",
    accent: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    id: "tech",
    icon: Rocket,
    badge: "Tech Companies & Partners",
    title: "Apps, Hackathons & Campaigns",
    desc: "Launch instant self-serve Sponsored Ads to reach students nationwide or target specific campuses — with live impression and click tracking.",
    accent: "bg-neutral-950 text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Create your Business Account",
    body: "Sign up through the Business Portal — no student onboarding clutter. Already on Jomvera? Use your existing login.",
  },
  {
    step: "02",
    title: "List a Business or Build an Ad",
    body: "Set up your storefront in Discover or upload a photo/video campaign ad targeting specific Nigerian campuses or nationwide.",
  },
  {
    step: "03",
    title: "Pay via Paystack & Track Reach",
    body: "Checkout securely in Naira, go live fast, receive WhatsApp/website leads, and track impressions, clicks, and receipts in one dashboard.",
  },
];

export default function BusinessPortalPage() {
  const basic = CAMPUS_BUSINESS_PLANS.basic;
  const premium = CAMPUS_BUSINESS_PLANS.premium;

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950 dark:bg-[#0D0D10] dark:text-white">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-[2rem] border border-amber-200/80 bg-gradient-to-br from-neutral-950 via-[#15130d] to-[#1e190b] p-7 text-white shadow-xl sm:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#FCBC0C]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />

          <div className="relative max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#FCBC0C]/40 bg-[#FCBC0C]/15 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FCBC0C]">
              <Megaphone className="h-3.5 w-3.5" />
              <span>Jomvera Business &amp; Campaign Ads Portal</span>
            </span>

            <h1 className="mt-5 text-3xl font-black leading-[1.08] tracking-tight sm:text-5xl">
              Reach Students &amp; Grow Your Brand{" "}
              <span className="text-[#FCBC0C]">Directly on Jomvera</span>
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-base">
              Built specifically for local businesses, young entrepreneurs, and
              tech companies running campaign ads — separate from personal user
              accounts. Launch your storefront or promote your product, event,
              or hiring drop with transparent Paystack pricing.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/business/register"
                className="inline-flex items-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3 text-sm font-black text-neutral-950 shadow-lg transition hover:bg-[#e5aa06]"
              >
                <Store className="h-4 w-4" />
                <span>Create Business Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/business/dashboard?tab=ads"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3 text-sm font-extrabold text-white backdrop-blur transition hover:border-[#FCBC0C] hover:text-[#FCBC0C]"
              >
                <Megaphone className="h-4 w-4" />
                <span>Launch Campaign Ad</span>
              </Link>
              <Link
                href="/partners"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold text-neutral-300 underline-offset-4 hover:text-[#FCBC0C] hover:underline"
              >
                <span>Need an enterprise partner pack?</span>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-bold text-neutral-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#FCBC0C]" />
                Separate from student feed profiles
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-[#FCBC0C]" />
                Instant Paystack checkout
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="h-4 w-4 text-[#FCBC0C]" />
                Live impressions &amp; click tracking
              </span>
            </div>
          </div>
        </section>

        {/* Already have an account callout */}
        <div className="mt-6 flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-5 py-4 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="flex items-start gap-2.5">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#A36D00] dark:text-[#FCBC0C]" />
            <p className="text-xs font-semibold leading-relaxed text-neutral-800 sm:text-sm dark:text-neutral-200">
              <strong className="font-black text-neutral-950 dark:text-white">
                Already a Jomvera user or entrepreneur?
              </strong>{" "}
              You don&apos;t need a second email — sign in with your existing
              account to manage your business page and ad campaigns.
            </p>
          </div>
          <Link
            href="/business/dashboard"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
          >
            <span>Open Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Who it's for */}
        <section className="mt-14">
          <div className="max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A36D00] dark:text-[#FCBC0C]">
              Built for Growth
            </p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
              One portal for vendors, founders &amp; tech brands
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {AUDIENCES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-3xl border border-neutral-200/80 bg-white p-6 shadow-2xs dark:border-neutral-800 dark:bg-[#16161a]"
                >
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl ${item.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="mt-4 text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                    {item.badge}
                  </p>
                  <h3 className="mt-1 text-lg font-black text-neutral-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Self-Serve Sponsored Campaign Ads (Tech companies + Businesses) */}
        <section id="campaign-ads" className="mt-16 scroll-mt-24">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A36D00] dark:text-[#FCBC0C]">
                Campaign Ads · Paystack Self-Serve
              </p>
              <h2 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
                Run Sponsored Ads to students in minutes
              </h2>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                Ideal for tech companies launching products, internships, or
                hackathons — and businesses promoting offers across feeds and
                Discover.
              </p>
            </div>
            <Link
              href="/business/dashboard?tab=ads"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-black text-[#FCBC0C] transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
            >
              <span>Create Ad Campaign</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {SPONSORED_AD_CAMPAIGN_IDS.map((id) => {
              const plan = SPONSORED_AD_CAMPAIGNS[id];
              const featured = id === "PROMO_7_DAYS";
              return (
                <div
                  key={id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                    featured
                      ? "border-[#FCBC0C] bg-amber-50/60 shadow-sm dark:bg-amber-500/10"
                      : "border-neutral-200/90 bg-white dark:border-neutral-800 dark:bg-[#16161a]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold capitalize text-neutral-700 dark:text-neutral-300">
                        {plan.label}
                      </span>
                      {featured && (
                        <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[9px] font-black uppercase text-[#FCBC0C]">
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-2xl font-black text-neutral-950 dark:text-white">
                      ₦{plan.amount.toLocaleString()}
                    </p>
                    <p className="mt-2 text-[11.5px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {plan.summary}
                    </p>
                  </div>
                  <Link
                    href={`/business/dashboard?tab=ads&plan=${id}`}
                    className="mt-4 inline-flex items-center justify-center gap-1 rounded-full bg-neutral-950 px-3 py-2 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
                  >
                    <span>Start {plan.durationDays}d Ad</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* Campus Business Profile Plans */}
        <section id="business-plans" className="mt-16 scroll-mt-24">
          <div className="max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A36D00] dark:text-[#FCBC0C]">
              Storefront Subscriptions
            </p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
              Campus Business Profile Plans
            </h2>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              Give your brand a permanent, verified storefront in Jomvera
              Discover with photos, videos, offers, catalog, and WhatsApp order
              links.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {[basic, premium].map((plan) => {
              const isPremium = plan.id === "premium";
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-3xl border p-6 sm:p-7 ${
                    isPremium
                      ? "border-[#FCBC0C] bg-neutral-950 text-white shadow-xl"
                      : "border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-[#16161a] dark:text-white"
                  }`}
                >
                  <div>
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-[10px] font-black uppercase tracking-wider ${
                        isPremium
                          ? "bg-[#FCBC0C] text-neutral-950"
                          : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                      }`}
                    >
                      {plan.badge}
                    </span>
                    <h3 className="mt-4 text-xl font-black">{plan.name}</h3>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-3xl font-black">
                        ₦{plan.amount.toLocaleString()}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          isPremium ? "text-neutral-400" : "text-neutral-500"
                        }`}
                      >
                        / month
                      </span>
                    </div>
                    <p
                      className={`mt-2 text-sm ${
                        isPremium
                          ? "text-neutral-300"
                          : "text-neutral-600 dark:text-neutral-400"
                      }`}
                    >
                      {plan.tagline}
                    </p>

                    <ul className="mt-5 space-y-2.5 text-xs font-semibold sm:text-[13px]">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isPremium ? "text-[#FCBC0C]" : "text-emerald-600"
                            }`}
                          />
                          <span
                            className={
                              isPremium
                                ? "text-neutral-200"
                                : "text-neutral-700 dark:text-neutral-300"
                            }
                          >
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={`/business/register?plan=${plan.id}`}
                    className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-black transition ${
                      isPremium
                        ? "bg-[#FCBC0C] text-neutral-950 hover:bg-[#e5aa06]"
                        : "bg-neutral-950 text-[#FCBC0C] hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
                    }`}
                  >
                    <span>Get Started with {isPremium ? "Premium" : "Basic"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section className="mt-16">
          <div className="max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A36D00] dark:text-[#FCBC0C]">
              Simple Setup
            </p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight sm:text-3xl">
              Go live in 3 steps
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
            {STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-3xl border border-neutral-200/80 bg-white p-6 dark:border-neutral-800 dark:bg-[#16161a]"
              >
                <span className="text-2xl font-black text-[#FCBC0C]">
                  {item.step}
                </span>
                <h3 className="mt-2 text-base font-black text-neutral-950 dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 sm:text-sm dark:text-neutral-400">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Enterprise Tech Partner Upsell */}
        <section className="mt-16 rounded-[2rem] border border-neutral-200 bg-white p-7 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:p-10 dark:border-neutral-800 dark:bg-[#16161a]">
          <div className="max-w-2xl">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#A36D00] dark:text-[#FCBC0C]">
              For Large Tech Companies, Scholarship Bodies &amp; Agencies
            </p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight">
              Need Campus Ambassadors, targeted student drops, or a custom
              recruitment campaign?
            </h2>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              Our managed Partner Campaigns (₦50,000 – ₦1,500,000+) include
              course/level/CGPA targeting, Jomvera AI featured placement, and an
              official PDF Campaign Report.
            </p>
          </div>
          <Link
            href="/partners"
            className="mt-5 inline-flex shrink-0 items-center gap-2 rounded-full bg-neutral-950 px-6 py-3.5 text-sm font-black text-[#FCBC0C] transition hover:bg-neutral-800 sm:mt-0 dark:bg-[#FCBC0C] dark:text-neutral-950"
          >
            <span>Explore Partner Packs</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      </main>
    </div>
  );
}
