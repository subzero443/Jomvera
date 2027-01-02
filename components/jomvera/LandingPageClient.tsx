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
  X,
  GraduationCap,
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
    <div className="relative min-h-screen text-neutral-950">
      {/* Full-Website Fixed Campus Background Photo */}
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
          className="object-cover object-[center_35%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FAFAF8]/58 via-[#FAFAF8]/44 to-[#FAFAF8]/64 dark:from-[#09090b]/68 dark:via-[#09090b]/54 dark:to-[#09090b]/76" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(252,188,12,0.16),transparent_60%)]" />
      </div>

      <div className="relative z-10">
      <PublicSiteIntro />
      <Navbar />

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-neutral-200/50 pt-10 pb-14 sm:pt-16 sm:pb-20">
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 rounded-[32px] border border-white/60 bg-[#FAFAF8]/78 p-6 shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:p-10 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-12">
              <h1
                aria-label={`${HERO_COPY[0]}${HERO_COPY[1]} ${HERO_COPY[2]}`}
                className="mt-6 text-4xl font-extrabold tracking-tight text-neutral-950 sm:text-5xl lg:text-6xl lg:leading-[1.08]"
              >
                {HERO_COPY[0]}
                <span className="relative inline-block">
                  <span className="relative z-10">{HERO_COPY[1]}</span>
                  <span className="absolute bottom-1 left-0 -z-0 h-3 w-full bg-[#FCBC0C]/45" />
                </span>
                <span className="mt-2 block text-neutral-600">
                  {HERO_COPY[2]}
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-lg font-bold leading-snug text-neutral-900 sm:text-xl">
                {HERO_COPY[3]}
              </p>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-neutral-600 sm:text-lg">
                {HERO_COPY[4]}
              </p>

              {/* Hero CTAs */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/opportunities"
                  aria-label={HERO_COPY[5]}
                  className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-neutral-800"
                >
                  <Sparkles className="h-4 w-4 text-[#F5B800]" />
                  <span>{HERO_COPY[5]}</span>
                  <ArrowRight className="h-4 w-4 text-[#F5B800]" />
                </Link>
                <Link
                  href="/partners/portal"
                  aria-label={HERO_COPY[6]}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-6 py-3.5 text-sm font-bold text-neutral-900 transition hover:border-neutral-950 hover:bg-neutral-50"
                >
                  <ShieldCheck className="h-4 w-4 text-[#C98E00]" />
                  <span>{HERO_COPY[6]}</span>
                </Link>
                <PwaInstallButton />
              </div>

              {/* Quick Proof Bar */}
              <div className="mt-10 grid grid-cols-1 gap-4 border-t border-neutral-200 pt-6 sm:grid-cols-3">
                <div>
                  <p className="text-2xl font-extrabold text-neutral-950">
                    100% Verified
                  </p>
                  <p className="text-xs font-medium text-neutral-500">
                    Official links checked before going live
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-neutral-950">
                    Live Status
                  </p>
                  <p className="text-xs font-medium text-neutral-500">
                    Submitted → Shortlisted → Awarded
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-neutral-950">
                    ₦0 For Students
                  </p>
                  <p className="text-xs font-medium text-neutral-500">
                    Jomvera AI, SOP Grader &amp; Tracking
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* THREE PILLARS. ONE ECOSYSTEM. */}
      <section
        id="ecosystem"
        className="relative scroll-mt-16 overflow-hidden border-b border-neutral-200/50 py-16 sm:py-24"
      >
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl rounded-3xl border border-white/60 bg-[#FAFAF8]/78 px-5 py-6 text-center shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:px-8 sm:py-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-900 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>One clear pipeline. Zero black hole.</span>
            </span>

            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              From Discovery to{" "}
              <span className="text-[#C68400] dark:text-[#FCBC0C]">
                Verified Award.
              </span>
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed text-neutral-700 dark:text-neutral-200 sm:text-lg">
              We&apos;re Africa&apos;s verified AI scholarship &amp; early-career pipeline —
              zero fake links, zero radio silence. We monetize through partners
              and self-serve ads targeting that verified audience.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                title: "01 · Match & Prepare",
                description: "CGPA, WAEC & IELTS/Duolingo checks, SOP Grader, A4 exports & quick quizzes.",
                icon: GraduationCap,
                iconWrap: "bg-amber-100 text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]",
                accent: "from-[#FCBC0C]/60 to-transparent",
              },
              {
                title: "02 · Track Live Status",
                description: "Approved providers update Shortlisted, Interview & Awarded directly to your tracker.",
                icon: ShieldCheck,
                iconWrap: "bg-neutral-950 text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950",
                accent: "from-neutral-950/30 to-transparent dark:from-[#FCBC0C]/50",
              },
              {
                title: "03 · Partner & Brand Engine",
                description: "Scholarship bodies & tech companies post via /partners/portal and run ads on /business.",
                icon: Users,
                iconWrap: "bg-amber-100 text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]",
                accent: "from-[#FCBC0C]/60 to-transparent",
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="group relative flex flex-col items-center overflow-hidden rounded-3xl border border-neutral-200/90 bg-white/90 p-7 text-center shadow-sm backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-[#FCBC0C]/70 hover:shadow-xl"
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${pillar.accent}`}
                  />
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-sm transition duration-300 group-hover:scale-105 ${pillar.iconWrap}`}
                  >
                    <Icon className="h-7 w-7 stroke-[2.2]" />
                  </div>
                  <h3 className="mt-5 text-xl font-extrabold tracking-tight text-neutral-950">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm font-medium leading-relaxed text-neutral-600">
                    {pillar.description}
                  </p>
                </article>
              );
            })}
          </div>

          {/* The Winning Business Loop */}
          <div className="mt-10 rounded-3xl border border-white/60 bg-[#FAFAF8]/82 p-6 shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/78 sm:p-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#C68400] dark:text-[#FCBC0C]">
                  How Jomvera Works
                </p>
                <h3 className="mt-1 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
                  The Winning Ecosystem Loop
                </h3>
              </div>
              <Link
                href="/partners"
                className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 sm:self-auto"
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
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-white/95 p-5 shadow-2xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-950 text-xs font-black text-[#FCBC0C]">
                        {item.step}
                      </span>
                      <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#A36D00]">
                        {item.badge}
                      </span>
                    </div>
                    <h4 className="mt-4 text-base font-black text-neutral-950">
                      {item.title}
                    </h4>
                    <p className="mt-2 text-xs leading-relaxed text-neutral-600">
                      {item.desc}
                    </p>
                  </div>
                  <Link
                    href={item.href}
                    className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#C68400] hover:underline"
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
          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/60 bg-[#FAFAF8]/78 p-5 shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:p-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                <Sparkles className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Verified Opportunities</span>
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
                Opportunities that genuinely change lives.
              </h2>
              <p className="mt-3 text-base text-neutral-600">
                Click any opportunity to view full details, eligibility, and
                express-apply in seconds.
              </p>
            </div>

            <Link
              href="/opportunities"
              className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 lg:self-auto"
            >
              <span>Explore All Opportunities</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#F5B800]" />
            </Link>
          </div>

          {/* Informative Photo-Backed Verified Opportunity Cards (2 clear featured opps) */}
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {FEATURED_PHOTO_OPPORTUNITIES.map((opp) => (
              <article
                key={opp.id}
                className="group flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="relative h-56 w-full overflow-hidden bg-neutral-100 sm:h-64">
                  {opp.mediaImage && (
                    <Image
                      src={opp.mediaImage}
                      alt={opp.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover transition duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                  <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-neutral-950/80 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#F5B800] backdrop-blur-sm">
                    <Sparkles className="h-3 w-3" />
                    <span>Verified</span>
                  </div>
                  <span className="absolute bottom-3 left-3.5 rounded-full bg-[#F5B800] px-3 py-1 text-[11px] font-black text-neutral-950 shadow-sm">
                    {opp.reward}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-extrabold text-neutral-700">
                      {opp.categoryLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-neutral-500">
                      <Clock className="h-3 w-3 text-[#C98E00]" />
                      {opp.deadline}
                    </span>
                  </div>

                  <h3 className="mt-3 text-base font-black leading-snug text-neutral-950">
                    {opp.title}
                  </h3>

                  <p className="mt-1 text-[11px] font-bold text-[#C98E00]">
                    Sponsored by {opp.sponsor}
                  </p>

                  <p className="mt-2.5 text-xs leading-relaxed text-neutral-600">
                    {opp.summary}
                  </p>

                  <ul className="mt-3.5 space-y-1.5 border-t border-neutral-100 pt-3 text-[11px] text-neutral-700">
                    {opp.highlights.slice(0, 3).map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C98E00]" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-4">
                    <div className="mb-3 flex items-center gap-1.5 border-t border-neutral-100 pt-3 text-[11px] font-semibold text-neutral-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C98E00]" />
                      <span className="truncate">{opp.location}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedOpportunity(opp)}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
                    >
                      <span>View Full Details &amp; Apply</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#F5B800]" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CAMPUS BUSINESSES, ADVERTISING & TARGET USERS SECTION */}
      <section
        id="discover"
        className="scroll-mt-16 border-t border-neutral-200/50 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/60 bg-[#FAFAF8]/78 p-6 shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:p-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                <Store className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Built for the Entire Campus Ecosystem</span>
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
                Opportunities, Business &amp; Partners.
              </h2>
              <p className="mt-3 text-base text-neutral-600">
                Verified scholarships with Jomvera AI &amp; A4 SOPs for youth,
                business profiles &amp; Sponsored Ads for brands, and targeted
                campaigns for scholarship bodies &amp; tech companies.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/opportunities"
                className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-5 py-3 text-xs sm:text-sm font-extrabold text-white hover:bg-neutral-800"
              >
                <Calendar className="h-4 w-4 text-[#FCBC0C]" />
                <span>Explore Opportunities</span>
              </Link>
              <Link
                href="/business"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs sm:text-sm font-extrabold text-neutral-900 hover:border-neutral-950"
              >
                <Store className="h-4 w-4 text-[#E5A00D]" />
                <span>Business Portal</span>
              </Link>
              <Link
                href="/partners"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs sm:text-sm font-extrabold text-neutral-900 hover:border-neutral-950"
              >
                <Users className="h-4 w-4 text-[#E5A00D]" />
                <span>Partner With Us</span>
              </Link>
            </div>
          </div>

          {/* 3 Focused Pillar Cards */}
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
                className="rounded-3xl border border-neutral-200 bg-[#FAFAF8] p-5"
              >
                <span className="text-2xl">{u.emoji}</span>
                <h3 className="mt-3 text-sm font-extrabold text-neutral-950">
                  {u.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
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
        className="scroll-mt-16 border-t border-neutral-200/60 bg-white/80 py-16 backdrop-blur-xs sm:py-24 dark:border-neutral-800/70 dark:bg-[#09090b]/80"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <JomveraAiPricingCards mode="public" callbackPath="/pricing" />
        </div>
      </section>

      {/* THE BIGGER VISION / STORYTELLING SECTION */}
      <section
        id="vision"
        className="scroll-mt-16 border-t border-neutral-200/50 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Our Vision Statement */}
          <div className="mx-auto max-w-4xl rounded-3xl border border-white/60 bg-[#FAFAF8]/82 p-6 text-center shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/78 sm:p-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-900">
              <Sparkles className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>Our Vision</span>
            </span>

            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl lg:leading-[1.15]">
              Our Vision
            </h2>

            <p className="mt-4 text-base leading-relaxed text-neutral-700 sm:text-lg">
              We envision a future where a student, regardless of their
              institution, financial background or geographical location, can
              access relevant opportunities, discover pathways for personal
              development, connect with other ambitious young people and
              participate in a growing digital economy.
            </p>

            <div className="mt-6 grid gap-4 text-left sm:grid-cols-2">
              <div className="rounded-3xl border border-neutral-200 bg-[#FAFAF8] p-5 sm:p-6">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#C68400]">
                  Where we&apos;re going
                </p>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-neutral-800">
                  Jomvera aims to become one of Africa&apos;s leading AI-powered
                  student opportunity and discovery ecosystems.
                </p>
              </div>
              <div className="rounded-3xl border border-neutral-200 bg-[#FAFAF8] p-5 sm:p-6">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#C68400]">
                  How Jomvera works
                </p>
                <p className="mt-2 text-sm font-semibold leading-relaxed text-neutral-800">
                  Jomvera makes money primarily by helping businesses and
                  organisations reach students, while using AI and technology to
                  improve students&apos; access to opportunities.
                </p>
              </div>
            </div>

            <p className="mt-7 inline-block rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold tracking-wide text-[#FCBC0C] sm:text-sm">
              JOMVERA — Verified Scholarships. Live-Tracked.
            </p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer
        ref={footerRef}
        className="footer-motion border-t border-neutral-200/70 bg-[#FAFAF8]/85 text-neutral-950 backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/82"
      >
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
          <div className="grid gap-10 border-b border-neutral-200 pb-10 lg:grid-cols-[1.35fr_0.65fr_0.65fr]">
            <div>
              <JomveraLogo size="md" whiteBg={true} />
              <p className="mt-5 max-w-md text-sm leading-relaxed text-neutral-600">
                Jomvera is an AI-powered platform where African students
                discover verified scholarships, grants, and career opportunities
                they actually qualify for, build profiles to network and
                collaborate across universities, and connect directly with
                scholarship bodies, tech companies, and employers.
              </p>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FCBC0C]">
                Explore
              </p>
              <div className="mt-4 flex flex-col gap-3 text-sm font-semibold text-neutral-600">
                <Link href="/opportunities" className="transition hover:text-neutral-950">
                  Opportunities
                </Link>
                <Link href="/business" className="transition hover:text-neutral-950">
                  Business Portal
                </Link>
                <Link href="/partners" className="transition hover:text-neutral-950">
                  Partners
                </Link>
              </div>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FCBC0C]">
                Jomvera
              </p>
              <div className="mt-4 flex flex-col gap-3 text-sm font-semibold text-neutral-600">
                <Link href="/activity" className="transition hover:text-neutral-950">
                  Activity
                </Link>
                <Link
                  href="/tobi_unilag/profile"
                  className="transition hover:text-neutral-950"
                >
                  Profile
                </Link>
                <Link href="/login" className="transition hover:text-neutral-950">
                  Sign in
                </Link>
                <Link href="/register" className="transition hover:text-[#FCBC0C]">
                  Join Jomvera
                </Link>
                <Link
                  href="/ambassadors"
                  className="transition hover:text-[#FDE047]"
                >
                  Become an Ambassador
                </Link>
                <Link
                  href="/business"
                  className="transition hover:text-[#FDE047]"
                >
                  Business Portal
                </Link>
                <Link
                  href="/partners"
                  className="transition hover:text-[#FDE047]"
                >
                  Partner With Us
                </Link>
                <Link
                  href="/support"
                  className="transition hover:text-[#FDE047]"
                >
                  Contact &amp; Support
                </Link>
                <Link
                  href="/privacy"
                  className="transition hover:text-[#FDE047]"
                >
                  Privacy Policy
                </Link>
                <Link
                  href="/terms"
                  className="transition hover:text-[#FDE047]"
                >
                  Terms of Service
                </Link>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-5 pt-6 sm:flex-row">
            <p className="text-xs text-neutral-500">
              © 2027 Jomvera. All rights reserved.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <a
                href="https://instagram.com/jomvera_"
                target="_blank"
                rel="noreferrer"
                aria-label="Jomvera on Instagram (@jomvera_)"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black text-white transition hover:border-[#FDE047] hover:bg-[#FDE047] hover:text-black"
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
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black text-white transition hover:border-[#FDE047] hover:bg-[#FDE047] hover:text-black"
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
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black text-white transition hover:border-[#FDE047] hover:bg-[#FDE047] hover:text-black"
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
                className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 text-xs font-extrabold text-neutral-800 transition hover:border-[#FDE047] hover:bg-[#FEF08A] hover:text-neutral-950"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 shrink-0 fill-current">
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
