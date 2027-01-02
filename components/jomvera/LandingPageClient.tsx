"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import JomveraLogo from "@/components/JomveraLogo";
import JomveraAiPricingCards from "@/components/jomvera/JomveraAiPricingCards";
import PublicSiteIntro from "@/components/PublicSiteIntro";
import { PwaInstallButton } from "@/components/jomvera/PwaInstallPrompt";
import {
  buildSupportGmailUrl,
  JOMVERA_SUPPORT_EMAIL,
} from "@/lib/support";
import { OPPORTUNITIES, OpportunityItem } from "@/lib/jomvera-data";
import {
  Sparkles,
  ArrowRight,
  MapPin,
  Clock,
  ShieldCheck,
  Store,
  Calendar,
  Users,
  CheckCircle2,
  GraduationCap,
  FileCheck2,
  Radio,
} from "lucide-react";

const FEATURED_PHOTO_OPPORTUNITIES = OPPORTUNITIES.filter(
  (opp) => opp.id !== "canada-scholarship" && Boolean(opp.mediaImage)
).slice(0, 2);

const HERO_COPY = [
  "Verified Scholarships. ",
  "Live-Tracked.",
  "Africa's AI opportunity pipeline — zero fake links, zero radio silence.",
  "Free for students — funded by scholarship bodies, tech companies & employers reaching verified talent.",
  "Match with verified Nigerian and global scholarships by CGPA, WAEC & IELTS/Duolingo, grade your A4 SOP with Jomvera AI, and track real provider updates (Submitted → Shortlisted → Awarded).",
  "Try Jomvera AI (Free)",
  "Post Verified Opportunity",
] as const;

export default function LandingPageClient() {
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<OpportunityItem | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const footer = footerRef.current;
    if (!footer || !("IntersectionObserver" in window)) return;

    footer.classList.add("is-pending");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          footer.classList.remove("is-pending");
          footer.classList.add("is-visible");
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(footer);
    return () => {
      observer.disconnect();
      footer.classList.remove("is-pending");
    };
  }, []);

  return (
    <div className="relative min-h-screen text-neutral-950 dark:text-white">
      {/* Subtle Studio-Tinted Campus Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <Image
          src="/images/students-reading-together.jpg"
          alt="African university students reading and studying together"
          fill
          priority
          sizes="100vw"
          quality={75}
          className="object-cover object-[center_35%] scale-[1.01]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAFAF8]/78 via-[#FAFAF8]/68 to-[#FAFAF8]/86 dark:from-[#09090b]/84 dark:via-[#09090b]/78 dark:to-[#09090b]/92" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(252,188,12,0.16),transparent_55%)]" />
        <div className="jv-dot-grid absolute inset-0 opacity-35" />
      </div>

      <div className="relative z-10">
        <PublicSiteIntro />
        <Navbar />

        {/* HERO SECTION — Split Editorial SaaS Layout */}
        <section className="relative overflow-hidden border-b border-neutral-950/[0.06] pt-8 pb-14 sm:pt-12 sm:pb-20 dark:border-white/[0.06]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jv-surface grid items-center gap-10 rounded-[28px] p-6 sm:rounded-[34px] sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
              {/* Left Copy Column */}
              <div className="lg:col-span-7">
                <div className="jv-badge">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,0.22)]" />
                  <span>Verified Nigerian &amp; Global Scholarships</span>
                </div>

                <h1
                  aria-label={`${HERO_COPY[0]}${HERO_COPY[1]} ${HERO_COPY[2]}`}
                  className="mt-5 text-[2.2rem] font-black leading-[1.06] tracking-[-0.035em] text-neutral-950 sm:text-5xl lg:text-[3.4rem] dark:text-white"
                >
                  {HERO_COPY[0]}
                  <span className="relative inline-block">
                    <span className="relative z-10">{HERO_COPY[1]}</span>
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 left-0 -z-0 h-3 w-full rounded-sm bg-[#FCBC0C]/45 dark:bg-[#FCBC0C]/30"
                    />
                  </span>
                  <span className="mt-3 block text-2xl font-bold leading-[1.2] tracking-[-0.025em] text-neutral-600 sm:text-3xl dark:text-neutral-300">
                    {HERO_COPY[2]}
                  </span>
                </h1>

                <p className="mt-5 max-w-xl text-[15px] font-bold leading-snug text-neutral-900 sm:text-[17px] dark:text-neutral-100">
                  {HERO_COPY[3]}
                </p>

                <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-[15.5px] dark:text-neutral-400">
                  {HERO_COPY[4]}
                </p>

                {/* Unified Figma CTA Button Row */}
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="/opportunities"
                    aria-label={HERO_COPY[5]}
                    className="jv-btn jv-btn-primary jv-btn-lg"
                  >
                    <Sparkles className="h-4 w-4 text-[#FCBC0C] dark:text-neutral-950" />
                    <span>{HERO_COPY[5]}</span>
                    <ArrowRight className="h-4 w-4 opacity-80" />
                  </Link>
                  <Link
                    href="/partners/portal"
                    aria-label={HERO_COPY[6]}
                    className="jv-btn jv-btn-secondary jv-btn-lg"
                  >
                    <ShieldCheck className="h-4 w-4 text-[#C98E00]" />
                    <span>{HERO_COPY[6]}</span>
                  </Link>
                  <PwaInstallButton className="jv-btn jv-btn-soft jv-btn-lg" />
                </div>

                {/* Hairline Proof Metrics */}
                <div className="mt-9 grid grid-cols-1 gap-4 border-t border-neutral-950/[0.08] pt-6 sm:grid-cols-3 dark:border-white/[0.09]">
                  <div>
                    <p className="text-xl font-black tracking-tight tabular-nums text-neutral-950 sm:text-2xl dark:text-white">
                      100% Verified
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Official links checked before going live
                    </p>
                  </div>
                  <div>
                    <p className="text-xl font-black tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
                      Live Status
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Submitted → Shortlisted → Awarded
                    </p>
                  </div>
                  <div>
                    <p className="text-xl font-black tracking-tight tabular-nums text-neutral-950 sm:text-2xl dark:text-white">
                      ₦0 To Start
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-neutral-500 dark:text-neutral-400">
                      Discovery, AI match &amp; live tracking
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Figma Product Preview Stack */}
              <div className="lg:col-span-5">
                <div className="relative mx-auto max-w-md space-y-3.5 rounded-[26px] border border-neutral-950/[0.08] bg-[#F6F6F2]/90 p-4 shadow-[0_24px_60px_-24px_rgba(9,9,11,0.22)] sm:p-5 dark:border-white/[0.1] dark:bg-[#0c0c10]/92">
                  {/* Top Bar Chrome */}
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                      <span className="h-2.5 w-2.5 rounded-full bg-neutral-300 dark:bg-neutral-700" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FCBC0C]" />
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-neutral-500 ring-1 ring-neutral-200/80 dark:bg-neutral-900 dark:text-neutral-400 dark:ring-white/10">
                      Jomvera AI · Live Pipeline
                    </span>
                  </div>

                  {/* Card 1 — Verified Match */}
                  <div className="jv-card rounded-2xl p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          Verified Scholarship Match
                        </p>
                        <p className="mt-1 text-sm font-black text-neutral-950 dark:text-white">
                          PTDF Overseas Scholarship
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black tabular-nums text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                        96% Fit
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] font-bold">
                      {["CGPA 4.35/5.0 ✓", "WAEC Verified ✓", "IELTS 7.0 ✓"].map(
                        (pill) => (
                          <span
                            key={pill}
                            className="rounded-full bg-neutral-100 px-2.5 py-1 text-neutral-700 dark:bg-white/[0.07] dark:text-neutral-200"
                          >
                            {pill}
                          </span>
                        )
                      )}
                    </div>
                  </div>

                  {/* Card 2 — SOP Grader */}
                  <div className="jv-card rounded-2xl p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-neutral-950 dark:text-white">
                        <FileCheck2 className="h-4 w-4 text-[#C98E00]" />
                        <span>A4 SOP Readiness Score</span>
                      </span>
                      <span className="text-sm font-black tabular-nums text-neutral-950 dark:text-[#FCBC0C]">
                        92/100
                      </span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {[
                        { label: "Clarity & Flow", w: "w-[92%]" },
                        { label: "Scholarship Fit", w: "w-[95%]" },
                        { label: "Measurable Impact", w: "w-[88%]" },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                            <span>{bar.label}</span>
                            <span>Strong</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r from-[#FCBC0C] to-emerald-500 ${bar.w}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card 3 — Live Provider Status */}
                  <div className="rounded-2xl border border-amber-300/60 bg-neutral-950 p-4 text-white shadow-lg dark:border-[#FCBC0C]/40">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FCBC0C]">
                        <Radio className="h-3.5 w-3.5" />
                        <span>Partner-Verified Live Status</span>
                      </span>
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-neutral-300">
                        Submitted
                      </span>
                      <span className="h-px flex-1 bg-white/20" />
                      <span className="rounded-full bg-[#FCBC0C] px-2.5 py-1 font-black text-neutral-950">
                        Shortlisted ✓
                      </span>
                      <span className="h-px flex-1 bg-white/15" />
                      <span className="rounded-full bg-white/5 px-2.5 py-1 text-neutral-500">
                        Awarded
                      </span>
                    </div>
                    <p className="mt-2.5 text-[11px] text-neutral-300">
                      Zero radio silence — real provider updates notify you
                      instantly.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FROM DISCOVERY TO VERIFIED AWARD */}
        <section
          id="ecosystem"
          className="relative scroll-mt-16 border-b border-neutral-950/[0.06] py-16 sm:py-24 dark:border-white/[0.06]"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jv-surface mx-auto max-w-3xl rounded-3xl px-6 py-7 text-center sm:px-10 sm:py-9">
              <span className="jv-badge">
                <Sparkles className="h-3.5 w-3.5 text-[#C98E00]" />
                <span>One clear pipeline. Zero black hole.</span>
              </span>

              <h2 className="mt-4 text-3xl font-black tracking-[-0.03em] text-neutral-950 sm:text-4xl lg:text-5xl lg:leading-[1.1] dark:text-white">
                From Discovery to{" "}
                <span className="text-[#C68400] dark:text-[#FCBC0C]">
                  Verified Award.
                </span>
              </h2>

              <p className="mx-auto mt-4 max-w-2xl text-sm font-medium leading-relaxed text-neutral-700 sm:text-base dark:text-neutral-300">
                We&apos;re Africa&apos;s verified AI scholarship &amp;
                early-career pipeline — zero fake links, zero radio silence. We
                monetize through partners and self-serve ads targeting that
                verified audience.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
              {[
                {
                  title: "01 · Match & Prepare",
                  description:
                    "CGPA, WAEC & IELTS/Duolingo checks, SOP Grader, A4 exports & quick quizzes.",
                  icon: GraduationCap,
                  iconWrap:
                    "bg-amber-50 text-[#9A6700] ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:ring-amber-500/25",
                  accent: "from-[#FCBC0C]/70 via-amber-200/40 to-transparent",
                },
                {
                  title: "02 · Track Live Status",
                  description:
                    "Approved providers update Shortlisted, Interview & Awarded directly to your tracker.",
                  icon: ShieldCheck,
                  iconWrap:
                    "bg-neutral-950 text-[#FCBC0C] shadow-xs dark:bg-[#FCBC0C] dark:text-neutral-950",
                  accent: "from-neutral-950/35 via-neutral-400/20 to-transparent dark:from-[#FCBC0C]/55",
                },
                {
                  title: "03 · Partner & Brand Engine",
                  description:
                    "Scholarship bodies & tech companies post via /partners/portal and run ads on /business.",
                  icon: Users,
                  iconWrap:
                    "bg-amber-50 text-[#9A6700] ring-1 ring-amber-200/80 dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:ring-amber-500/25",
                  accent: "from-[#FCBC0C]/70 via-amber-200/40 to-transparent",
                },
              ].map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <article
                    key={pillar.title}
                    className="jv-card jv-card-hover group relative flex flex-col items-center overflow-hidden rounded-3xl p-7 text-center"
                  >
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${pillar.accent}`}
                    />
                    <div
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl transition duration-300 group-hover:scale-105 ${pillar.iconWrap}`}
                    >
                      <Icon className="h-6 w-6 stroke-[2.2]" />
                    </div>
                    <h3 className="mt-5 text-lg font-black tracking-tight text-neutral-950 dark:text-white">
                      {pillar.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                      {pillar.description}
                    </p>
                  </article>
                );
              })}
            </div>

            {/* The Winning Business Loop */}
            <div className="jv-surface mt-10 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#9A6700] dark:text-[#FCBC0C]">
                    How Jomvera Works
                  </p>
                  <h3 className="mt-1 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl dark:text-white">
                    The Winning Ecosystem Loop
                  </h3>
                </div>
                <Link
                  href="/partners"
                  className="jv-btn jv-btn-primary jv-btn-sm self-start sm:self-auto"
                >
                  <span>Partner on Jomvera</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                {[
                  {
                    step: "01",
                    badge: "Free for Students",
                    title: "Verified Scholarships & Builder Profiles",
                    desc: "Verified scholarships, Jomvera AI matching, CV/SOP assistance, student builder profiles, and cross-university collaborations — bringing ambitious, verified students in fast.",
                    href: "/opportunities",
                    cta: "Open Jomvera AI",
                  },
                  {
                    step: "02",
                    badge: "Credibility & Supply",
                    title: "Partner With Scholarship Bodies",
                    desc: "We verify official scholarship & grant calls and deliver exact eligible applicants filtered by course, level, and CGPA — making Jomvera the #1 source students check first.",
                    href: "/partners?bundle=opportunity-drop",
                    cta: "Verify a Scholarship",
                  },
                  {
                    step: "03",
                    badge: "Revenue Engine (/partners)",
                    title: "Tech Companies, Employers & EdTech",
                    desc: "Brands, employers, bootcamps, and study-abroad partners pay for verified access to that exact audience — featured roles, hackathons, bootcamp drops, graduate recruiting, and campus launches.",
                    href: "/partners?bundle=campus-launch",
                    cta: "Explore B2B Packs",
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="jv-card jv-card-hover flex flex-col justify-between rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-950 text-xs font-black tabular-nums text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950">
                          {item.step}
                        </span>
                        <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#8f6000] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#FCBC0C]">
                          {item.badge}
                        </span>
                      </div>
                      <h4 className="mt-4 text-base font-black tracking-tight text-neutral-950 dark:text-white">
                        {item.title}
                      </h4>
                      <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {item.desc}
                      </p>
                    </div>
                    <Link
                      href={item.href}
                      className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#9A6700] transition hover:gap-2 hover:text-neutral-950 dark:text-[#FCBC0C] dark:hover:text-white"
                    >
                      <span>{item.cta}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* LIFE-CHANGING OPPORTUNITIES HUB */}
        <section id="opportunities" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jv-surface flex flex-col justify-between gap-4 rounded-3xl p-6 sm:p-7 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <span className="jv-badge">
                  <Sparkles className="h-3.5 w-3.5 text-[#C98E00]" />
                  <span>Verified Opportunities</span>
                </span>
                <h2 className="mt-3 text-3xl font-black tracking-[-0.03em] text-neutral-950 sm:text-4xl dark:text-white">
                  Opportunities that genuinely change lives.
                </h2>
                <p className="mt-2.5 text-sm text-neutral-600 sm:text-base dark:text-neutral-400">
                  Click any opportunity to view full details, eligibility, and
                  apply through verified official portals.
                </p>
              </div>

              <Link
                href="/opportunities"
                className="jv-btn jv-btn-primary self-start lg:self-auto"
              >
                <span>Explore All Opportunities</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              {FEATURED_PHOTO_OPPORTUNITIES.map((opp) => (
                <article
                  key={opp.id}
                  className="jv-card jv-card-hover group flex flex-col overflow-hidden rounded-3xl"
                >
                  <div className="relative h-56 w-full overflow-hidden bg-neutral-100 sm:h-64 dark:bg-neutral-900">
                    {opp.mediaImage && (
                      <Image
                        src={opp.mediaImage}
                        alt={opp.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="object-cover transition duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                    <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-neutral-950/75 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#FCBC0C] backdrop-blur-md">
                      <Sparkles className="h-3 w-3" />
                      <span>Verified</span>
                    </div>
                    <span className="absolute bottom-3 left-3.5 rounded-full bg-[#FCBC0C] px-3 py-1 text-[11px] font-black text-neutral-950 shadow-sm">
                      {opp.reward}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-extrabold text-neutral-700 dark:bg-white/[0.08] dark:text-neutral-200">
                        {opp.categoryLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                        <Clock className="h-3 w-3 text-[#C98E00]" />
                        {opp.deadline}
                      </span>
                    </div>

                    <h3 className="mt-3 text-base font-black leading-snug tracking-tight text-neutral-950 sm:text-lg dark:text-white">
                      {opp.title}
                    </h3>

                    <p className="mt-1 text-[11px] font-bold text-[#9A6700] dark:text-[#FCBC0C]">
                      Sponsored by {opp.sponsor}
                    </p>

                    <p className="mt-2.5 text-xs leading-relaxed text-neutral-600 sm:text-[13px] dark:text-neutral-400">
                      {opp.summary}
                    </p>

                    <ul className="mt-4 space-y-1.5 border-t border-neutral-200/70 pt-3.5 text-xs text-neutral-700 dark:border-white/[0.08] dark:text-neutral-300">
                      {opp.highlights.slice(0, 3).map((point) => (
                        <li key={point} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-auto pt-4">
                      <div className="mb-3.5 flex items-center gap-1.5 border-t border-neutral-200/70 pt-3 text-[11px] font-semibold text-neutral-500 dark:border-white/[0.08] dark:text-neutral-400">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C98E00]" />
                        <span className="truncate">{opp.location}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedOpportunity(opp)}
                        className="jv-btn jv-btn-primary w-full"
                      >
                        <span>View Full Details &amp; Apply</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ECOSYSTEM PILLARS SECTION */}
        <section
          id="discover"
          className="scroll-mt-16 border-t border-neutral-950/[0.06] py-16 sm:py-24 dark:border-white/[0.06]"
        >
          <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="jv-surface flex flex-col justify-between gap-6 rounded-3xl p-6 sm:p-8 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <span className="jv-badge">
                  <Store className="h-3.5 w-3.5 text-[#C98E00]" />
                  <span>Built for the Entire Campus Ecosystem</span>
                </span>
                <h2 className="mt-3 text-3xl font-black tracking-[-0.03em] text-neutral-950 sm:text-4xl dark:text-white">
                  Opportunities, Business &amp; Partners.
                </h2>
                <p className="mt-2.5 text-sm text-neutral-600 sm:text-base dark:text-neutral-400">
                  Verified scholarships with Jomvera AI &amp; A4 SOPs for youth,
                  business profiles &amp; Sponsored Ads for brands, and targeted
                  campaigns for scholarship bodies &amp; tech companies.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link href="/opportunities" className="jv-btn jv-btn-primary">
                  <Calendar className="h-4 w-4" />
                  <span>Explore Opportunities</span>
                </Link>
                <Link href="/business" className="jv-btn jv-btn-secondary">
                  <Store className="h-4 w-4 text-[#C98E00]" />
                  <span>Business Portal</span>
                </Link>
                <Link href="/partners" className="jv-btn jv-btn-secondary">
                  <Users className="h-4 w-4 text-[#C98E00]" />
                  <span>Partner With Us</span>
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  emoji: "🎓",
                  title: "Opportunities",
                  desc: "Verified local & global scholarships, Jomvera AI eligibility matching, CV review, deadline alerts, and A4 SOP drafting.",
                },
                {
                  emoji: "🏪",
                  title: "Business",
                  desc: "Dedicated business profiles and self-serve Paystack Sponsored Ads (₦2,000–₦35,000) to reach youth nationwide or by campus.",
                },
                {
                  emoji: "🤝",
                  title: "Partners",
                  desc: "Scholarship bodies, EdTechs & tech companies reaching verified students with managed drops, hiring, and campaign reports.",
                },
              ].map((u) => (
                <div
                  key={u.title}
                  className="jv-card jv-card-hover rounded-3xl p-6"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-xl dark:bg-white/[0.07]">
                    {u.emoji}
                  </span>
                  <h3 className="mt-4 text-base font-black tracking-tight text-neutral-950 dark:text-white">
                    {u.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 sm:text-[13px] dark:text-neutral-400">
                    {u.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* JOMVERA AI PRICING SECTION */}
        <section
          id="pricing"
          className="scroll-mt-16 border-t border-neutral-950/[0.06] bg-white/88 py-16 backdrop-blur-md sm:py-24 dark:border-white/[0.07] dark:bg-[#09090b]/88"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <JomveraAiPricingCards mode="public" callbackPath="/pricing" />
          </div>
        </section>

        {/* OUR VISION SECTION */}
        <section
          id="vision"
          className="scroll-mt-16 border-t border-neutral-950/[0.06] py-16 sm:py-24 dark:border-white/[0.06]"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jv-surface mx-auto max-w-4xl rounded-[32px] p-7 text-center sm:p-12">
              <span className="jv-badge">
                <Sparkles className="h-3.5 w-3.5 text-[#C98E00]" />
                <span>Our Vision</span>
              </span>

              <h2 className="mt-4 text-3xl font-black tracking-[-0.03em] text-neutral-950 sm:text-4xl dark:text-white">
                Built for Africa&apos;s next generation.
              </h2>

              <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-neutral-700 sm:text-base dark:text-neutral-300">
                We envision a future where a student, regardless of their
                institution, financial background or geographical location, can
                access relevant opportunities, discover pathways for personal
                development, connect with other ambitious young people and
                participate in a growing digital economy.
              </p>

              <div className="mt-7 grid gap-4 text-left sm:grid-cols-2">
                <div className="jv-card rounded-2xl p-5 sm:p-6">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#9A6700] dark:text-[#FCBC0C]">
                    Where we&apos;re going
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-relaxed text-neutral-800 dark:text-neutral-200">
                    Jomvera aims to become one of Africa&apos;s leading
                    AI-powered student opportunity and discovery ecosystems.
                  </p>
                </div>
                <div className="jv-card rounded-2xl p-5 sm:p-6">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#9A6700] dark:text-[#FCBC0C]">
                    How Jomvera works
                  </p>
                  <p className="mt-2 text-sm font-semibold leading-relaxed text-neutral-800 dark:text-neutral-200">
                    Jomvera makes money primarily by helping businesses and
                    organisations reach students, while using AI and technology
                    to improve students&apos; access to opportunities.
                  </p>
                </div>
              </div>

              <p className="mt-8 inline-flex items-center gap-2 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold tracking-wide text-[#FCBC0C] shadow-md sm:text-sm dark:bg-[#FCBC0C] dark:text-neutral-950">
                JOMVERA — Verified Scholarships. Live-Tracked.
              </p>
            </div>
          </div>
        </section>

        {/* FOOTER — High-Contrast Crisp Studio Layout */}
        <footer
          ref={footerRef}
          className="footer-motion border-t border-neutral-950/[0.08] bg-white/94 text-neutral-950 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#09090b]/94 dark:text-white"
        >
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
            <div className="grid gap-10 border-b border-neutral-950/[0.08] pb-10 lg:grid-cols-[1.4fr_0.6fr_0.6fr] dark:border-white/[0.08]">
              <div>
                <JomveraLogo size="md" whiteBg={true} />
                <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-600 dark:text-neutral-400">
                  Jomvera is an AI-powered platform where African students
                  discover verified scholarships, grants, and career
                  opportunities they actually qualify for, build profiles to
                  network and collaborate across universities, and connect
                  directly with scholarship bodies, tech companies, and
                  employers.
                </p>
              </div>

              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#9A6700] dark:text-[#FCBC0C]">
                  Explore
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-sm font-semibold text-neutral-600 dark:text-neutral-400">
                  <Link
                    href="/opportunities"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Opportunities
                  </Link>
                  <Link
                    href="/pricing"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Jomvera AI Pricing
                  </Link>
                  <Link
                    href="/business"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Business Portal
                  </Link>
                  <Link
                    href="/partners"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Partners
                  </Link>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#9A6700] dark:text-[#FCBC0C]">
                  Jomvera
                </p>
                <div className="mt-4 flex flex-col gap-2.5 text-sm font-semibold text-neutral-600 dark:text-neutral-400">
                  <Link
                    href="/activity"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Activity
                  </Link>
                  <Link
                    href="/tobi_unilag/profile"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Profile
                  </Link>
                  <Link
                    href="/login"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/register"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Join Jomvera
                  </Link>
                  <Link
                    href="/ambassadors"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Become an Ambassador
                  </Link>
                  <Link
                    href="/support"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Contact &amp; Support
                  </Link>
                  <Link
                    href="/privacy"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Privacy Policy
                  </Link>
                  <Link
                    href="/terms"
                    className="transition hover:text-neutral-950 dark:hover:text-[#FCBC0C]"
                  >
                    Terms of Service
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center justify-between gap-5 pt-6 sm:flex-row">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                © 2027 Jomvera. All rights reserved.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href="https://instagram.com/jomvera_"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Jomvera on Instagram (@jomvera_)"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-950/12 bg-neutral-950 text-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#F5B800] hover:bg-[#FCBC0C] hover:text-neutral-950 dark:border-white/15"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
                    <path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8A3.6 3.6 0 0 0 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6A3.6 3.6 0 0 0 16.4 4H7.6Zm4.4 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm4.8-2.7a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" />
                  </svg>
                </a>
                <a
                  href="https://x.com/JomveraHQ"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Jomvera on X (@JomveraHQ)"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-950/12 bg-neutral-950 text-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#F5B800] hover:bg-[#FCBC0C] hover:text-neutral-950 dark:border-white/15"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
                    <path d="M18.9 2H22l-6.8 7.8L23.2 22H17l-4.9-6.4L6.5 22H3.3l7.2-8.2L2.8 2h6.4l4.4 5.8L18.9 2Zm-1.1 17.9h1.7L8.1 4H6.3l11.5 15.9Z" />
                  </svg>
                </a>
                <a
                  href="https://wa.me/2348126401707"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Chat with Jomvera on WhatsApp (+234 812 640 1707)"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-neutral-950/12 bg-neutral-950 text-white shadow-2xs transition hover:-translate-y-0.5 hover:border-[#F5B800] hover:bg-[#FCBC0C] hover:text-neutral-950 dark:border-white/15"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
                    <path d="M12.1 2a9.8 9.8 0 0 0-8.4 14.9L2.2 22l5.3-1.4A9.9 9.9 0 1 0 12.1 2Zm0 17.9c-1.5 0-3-.4-4.2-1.2l-.3-.2-3.1.8.8-3-.2-.3A8 8 0 1 1 12.1 19Zm4.4-6c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.6.2-.2.2-.7.8-.8 1-.2.2-.3.2-.6.1a6.6 6.6 0 0 1-2-1.2 7.3 7.3 0 0 1-1.4-1.7c-.1-.2 0-.4.1-.5l.4-.5.2-.4c.1-.2 0-.3 0-.5l-.7-1.7c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2.1 3.3 5.2 4.6.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.4-.6 1.6-1.1.2-.5.2-1 .1-1.1-.1-.1-.3-.2-.5-.3Z" />
                  </svg>
                </a>
                <a
                  href={buildSupportGmailUrl({
                    subject: "Jomvera Review, Complaint, or Support Inquiry",
                    body: "Hi Jomvera Team,\n\n",
                  })}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Email ${JOMVERA_SUPPORT_EMAIL} in Google Gmail`}
                  title={`Open Google Gmail to message ${JOMVERA_SUPPORT_EMAIL}`}
                  className="jv-btn jv-btn-secondary jv-btn-sm"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 fill-current">
                    <path d="M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm9 8 8.5-6H3.5l8.5 6Zm-9 4h18V9l-9 6.4L3 9v8Z" />
                  </svg>
                  <span>{JOMVERA_SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>
          </div>
        </footer>

        {/* OPPORTUNITY DETAILS & QUICK APPLY MODAL */}
        <OpportunityModal
          opportunity={selectedOpportunity}
          onClose={() => setSelectedOpportunity(null)}
        />
      </div>
    </div>
  );
}
