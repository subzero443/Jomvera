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
  Users,
  CheckCircle2,
  GraduationCap,
  FileCheck2,
  Radio,
  Star,
} from "lucide-react";

interface CommunityReview {
  id: string;
  name: string;
  role: string;
  badge: string;
  avatar: string;
  rating: string;
  quote: string;
  highlight: string;
  isUniversity: boolean;
}

const COMMUNITY_REVIEWS: readonly CommunityReview[] = [
  {
    id: "futa-tolu",
    name: "Tolu A.",
    role: "300L Computer Science · FUTA",
    badge: "FUTA",
    avatar: "/images/reviews/futa-tolu.jpg",
    rating: "4.8/5",
    quote:
      "Jomvera and its AI really helped me a lot — I debug assignments faster with everyday chat, matched with verified STEM scholarships for my CGPA, and now track my live status instead of refreshing spam folders.",
    highlight: "Everyday AI · Live Tracking",
    isUniversity: true,
  },
  {
    id: "unilag-chidinma",
    name: "Chidinma O.",
    role: "400L Mass Communication · UNILAG",
    badge: "UNILAG",
    avatar: "/images/reviews/unilag-chidinma.jpg",
    rating: "4.7/5",
    quote:
      "The A4 SOP grader and referee request email drafts saved me days of stress. Seeing real official links instead of random Telegram forwards makes every application feel safe and clear.",
    highlight: "SOP Grader · A4 Export",
    isUniversity: true,
  },
  {
    id: "lasu-ibrahim",
    name: "Ibrahim S.",
    role: "200L Economics · LASU",
    badge: "LASU",
    avatar: "/images/reviews/lasu-ibrahim.jpg",
    rating: "4.6/5",
    quote:
      "I use Jomvera AI almost every day now — breaking down tough lecture notes, taking short checkbox quizzes before tests, and finding verified grants open to state university students.",
    highlight: "Study Quizzes · Grants",
    isUniversity: true,
  },
  {
    id: "nysc-damilola",
    name: "Damilola B.",
    role: "NYSC Corps Member · Abuja",
    badge: "Early Career",
    avatar: "/images/reviews/nysc-damilola.jpg",
    rating: "4.8/5",
    quote:
      "I am already out of university and still open Jomvera weekly. The ATS CV Matcher, Mock Interview Coach, and quick work email drafts helped me prep confidently for graduate trainee interviews.",
    highlight: "ATS CV · Mock Interview",
    isUniversity: false,
  },
  {
    id: "designer-ngozi",
    name: "Ngozi E.",
    role: "Freelance Product Designer · Lagos",
    badge: "Creative",
    avatar: "/images/reviews/designer-ngozi.jpg",
    rating: "4.6/5",
    quote:
      "Definitely not just for students — I brainstorm client proposals, tighten portfolio case studies, and spot remote design fellowships and bootcamps all inside one calm workspace.",
    highlight: "Everyday Writing · Fellowships",
    isUniversity: false,
  },
  {
    id: "waec-femi",
    name: "Femi K.",
    role: "WAEC Graduate · Ibadan",
    badge: "Pre-Varsity",
    avatar: "/images/reviews/waec-femi.jpg",
    rating: "4.9/5",
    quote:
      "Checking my WAEC grades and English test requirements before applying kept me from wasting time. I also snap photos of past questions while revising and Jomvera AI explains them step by step.",
    highlight: "WAEC Match · Photo Q&A",
    isUniversity: false,
  },
];

const FEATURED_PHOTO_OPPORTUNITIES = OPPORTUNITIES.filter(
  (opp) => opp.id !== "canada-scholarship" && Boolean(opp.mediaImage)
).slice(0, 2);

const HERO_COPY = [
  "Verified Scholarships. ",
  "Live-Tracked.",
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
    <div className="relative min-h-screen overflow-x-clip text-neutral-950 dark:text-white">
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
        <section className="relative overflow-hidden border-b border-neutral-950/[0.06] pt-5 pb-10 sm:pt-12 sm:pb-20 dark:border-white/[0.06]">
          <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
            <div className="jv-surface grid items-center gap-7 rounded-[24px] p-4 sm:gap-10 sm:rounded-[34px] sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
              {/* Left Copy Column */}
              <div className="min-w-0 lg:col-span-7">
                <h1
                  aria-label={`${HERO_COPY[0]}${HERO_COPY[1]}`}
                  className="text-[1.85rem] font-black leading-[1.08] tracking-[-0.035em] text-neutral-950 sm:text-5xl lg:text-[3.4rem] dark:text-white"
                >
                  {HERO_COPY[0]}
                  <span className="relative inline-block">
                    <span className="relative z-10">{HERO_COPY[1]}</span>
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-0 -z-0 h-2.5 w-full rounded-sm bg-[#FCBC0C]/45 sm:bottom-1 sm:h-3 dark:bg-[#FCBC0C]/30"
                    />
                  </span>
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-relaxed text-neutral-600 sm:mt-5 sm:text-[15.5px] dark:text-neutral-400">
                  {HERO_COPY[2]}
                </p>

                {/* Unified Figma CTA Button Row — cleanly stacks full-width on phones */}
                <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                  <Link
                    href="/opportunities"
                    aria-label={HERO_COPY[3]}
                    className="jv-btn jv-btn-primary jv-btn-lg w-full sm:w-auto"
                  >
                    <Sparkles className="h-4 w-4 shrink-0 text-[#FCBC0C] dark:text-neutral-950" />
                    <span>{HERO_COPY[3]}</span>
                    <ArrowRight className="h-4 w-4 shrink-0 opacity-80" />
                  </Link>
                  <Link
                    href="/partners/portal"
                    aria-label={HERO_COPY[4]}
                    className="jv-btn jv-btn-secondary jv-btn-lg w-full sm:w-auto"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#C98E00]" />
                    <span>{HERO_COPY[4]}</span>
                  </Link>
                  <PwaInstallButton className="jv-btn jv-btn-soft jv-btn-lg w-full sm:w-auto" />
                </div>

                {/* Hairline Proof Metrics */}
                <div className="mt-9 grid grid-cols-1 gap-4 border-t border-neutral-950/[0.08] pt-6 sm:grid-cols-2 dark:border-white/[0.09]">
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
                </div>
              </div>

              {/* Right Figma Product Preview Stack */}
              <div className="min-w-0 lg:col-span-5">
                <div className="relative mx-auto w-full max-w-md space-y-3 rounded-[22px] border border-neutral-950/[0.08] bg-[#F6F6F2]/90 p-3.5 shadow-[0_24px_60px_-24px_rgba(9,9,11,0.22)] sm:space-y-3.5 sm:rounded-[26px] sm:p-5 dark:border-white/[0.1] dark:bg-[#0c0c10]/92">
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
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 text-[10px] font-bold sm:flex-nowrap sm:gap-2 sm:text-[11px]">
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-neutral-300">
                        Submitted
                      </span>
                      <span className="hidden h-px flex-1 bg-white/20 min-[380px]:block" />
                      <span className="rounded-full bg-[#FCBC0C] px-2.5 py-1 font-black text-neutral-950">
                        Shortlisted ✓
                      </span>
                      <span className="hidden h-px flex-1 bg-white/15 min-[380px]:block" />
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

        {/* REVIEWS & RATINGS SECTION */}
        <section
          id="reviews"
          className="scroll-mt-16 border-t border-neutral-950/[0.06] py-16 sm:py-24 dark:border-white/[0.06]"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="jv-surface flex flex-col justify-between gap-5 rounded-3xl p-6 sm:p-8 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <span className="jv-badge">
                  <Star className="h-3.5 w-3.5 fill-[#FCBC0C] text-[#C98E00]" />
                  <span>Reviews &amp; Ratings</span>
                </span>
                <h2 className="mt-3 text-3xl font-black tracking-[-0.03em] text-neutral-950 sm:text-4xl dark:text-white">
                  Trusted by students &amp;{" "}
                  <span className="text-[#C68400] dark:text-[#FCBC0C]">
                    everyday users.
                  </span>
                </h2>
                <p className="mt-2.5 text-sm text-neutral-600 sm:text-base dark:text-neutral-400">
                  From FUTA, UNILAG, and LASU campuses to corps members,
                  freelancers, and recent WAEC graduates using Jomvera AI every
                  day.
                </p>
              </div>

              <div className="inline-flex w-fit items-center gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
                <div className="flex items-center gap-0.5 text-[#E5A00D]">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <Star
                      key={idx}
                      className={`h-4 w-4 ${
                        idx < 5
                          ? "fill-[#FCBC0C] text-[#C98E00]"
                          : "text-neutral-300"
                      }`}
                    />
                  ))}
                </div>
                <div className="border-l border-amber-300/80 pl-3 dark:border-amber-500/30">
                  <p className="text-base font-black leading-none tabular-nums text-neutral-950 dark:text-white">
                    4.7/5
                  </p>
                  <p className="mt-0.5 text-[10.5px] font-bold text-neutral-600 dark:text-neutral-300">
                    Average across 6 reviews
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {COMMUNITY_REVIEWS.map((review) => (
                <article
                  key={review.id}
                  className="jv-card jv-card-hover flex h-full flex-col rounded-3xl p-5 sm:p-6"
                >
                  {/* Top Row: Avatar + Name + Score */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-[#FCBC0C]/65">
                        <Image
                          src={review.avatar}
                          alt={`${review.name} portrait`}
                          fill
                          sizes="48px"
                          className="object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-black text-neutral-950 dark:text-white">
                            {review.name}
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9.5px] font-black uppercase tracking-wide ${
                              review.isUniversity
                                ? "bg-neutral-950 text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950"
                                : "bg-amber-100 text-[#9A6700] dark:bg-amber-500/20 dark:text-[#FCBC0C]"
                            }`}
                          >
                            {review.badge}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                          {review.role}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-black tabular-nums text-neutral-950 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                      <Star className="h-3 w-3 fill-[#FCBC0C] text-[#C98E00]" />
                      <span>{review.rating}</span>
                    </span>
                  </div>

                  {/* Review Quote */}
                  <p className="mt-4 flex-1 text-[13.5px] leading-relaxed text-neutral-700 dark:text-neutral-300">
                    &ldquo;{review.quote}&rdquo;
                  </p>

                  {/* Feature Tag Footer */}
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-neutral-200/70 pt-3.5 text-[11px] dark:border-white/[0.08]">
                    <span className="font-bold text-[#9A6700] dark:text-[#FCBC0C]">
                      {review.highlight}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Active user</span>
                    </span>
                  </div>
                </article>
              ))}
            </div>

            <p className="mt-5 text-center text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Representative community showcase highlighting how students and
              everyday users rely on Jomvera &amp; Jomvera AI.
            </p>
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
                  Jomvera is an AI-powered opportunity discovery platform
                  connecting people to verified scholarships, grants,
                  internships, and career opportunities.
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
