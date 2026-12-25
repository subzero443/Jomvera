"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import JomveraLogo from "@/components/JomveraLogo";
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
  Zap,
  Smile,
  Store,
  Calendar,
  Video,
  Megaphone,
  Users,
  CheckCircle2,
  X,
  GraduationCap,
} from "lucide-react";

const FEATURED_PHOTO_OPPORTUNITIES = OPPORTUNITIES.filter(
  (opp) => opp.id !== "canada-scholarship" && Boolean(opp.mediaImage)
).slice(0, 2);

const HERO_COPY = [
  "Discover more ",
  "and Connect",
  "One place for culture, careers and growth.",
  "Built for students, creators, and campus businesses.",
  "Share moments, grow your audience, and access verified scholarships, jobs, grants, and businesses — all in one place.",
  "Explore Opportunities",
  "Explore Discover",
] as const;

export default function LandingPageClient() {
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<OpportunityItem | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribedEmail, setSubscribedEmail] = useState("");
  const [newsletterPopupOpen, setNewsletterPopupOpen] = useState(false);
  const [newsletterStatus, setNewsletterStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  const footerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!newsletterPopupOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setNewsletterPopupOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [newsletterPopupOpen]);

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

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const submitted = newsletterEmail.trim();
    if (!submitted) return;
    setNewsletterStatus("loading");
    try {
      await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: submitted }),
      });
    } catch {
      // Fallback gracefully if backend DB isn't configured in local preview
    } finally {
      setSubscribedEmail(submitted);
      setNewsletterStatus("success");
      setNewsletterEmail("");
      setNewsletterPopupOpen(true);
    }
  };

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
                <a
                  href="#opportunities"
                  aria-label={HERO_COPY[5]}
                  className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-6 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-neutral-800"
                >
                  {HERO_COPY[5]}
                  <ArrowRight className="h-4 w-4 text-[#F5B800]" />
                </a>
                <Link
                  href="/discover"
                  aria-label={HERO_COPY[6]}
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-6 py-3.5 text-sm font-bold text-neutral-900 transition hover:border-neutral-950 hover:bg-neutral-50"
                >
                  <Smile className="h-4 w-4 text-[#C98E00]" />
                  {HERO_COPY[6]}
                </Link>
                <PwaInstallButton />
              </div>

              {/* Quick Proof Bar */}
              <div className="mt-10 grid grid-cols-1 gap-4 border-t border-neutral-200 pt-6 sm:grid-cols-3">
                <div>
                  <p className="text-2xl font-extrabold text-neutral-950">
                    100%
                  </p>
                  <p className="text-xs font-medium text-neutral-500">
                    Funded Global Scholarships
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-neutral-950">
                    $500+
                  </p>
                  <p className="text-xs font-medium text-neutral-500">
                    Remote Monthly Internships
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-extrabold text-neutral-950">
                    ₦2M+
                  </p>
                  <p className="text-xs font-medium text-neutral-500">
                    Startup Prizes & Grants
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
        className="relative overflow-hidden border-b border-neutral-200/50 py-16 sm:py-24"
      >
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl rounded-3xl border border-white/60 bg-[#FAFAF8]/78 px-5 py-6 text-center shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:px-8 sm:py-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50/90 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-900 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>Three pillars. One ecosystem.</span>
            </span>

            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl lg:text-5xl lg:leading-[1.12]">
              Discover Opportunities.{" "}
              <span className="text-[#C68400] dark:text-[#FCBC0C]">
                Build Connections.
              </span>{" "}
              Grow Together.
            </h2>

            <p className="mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed text-neutral-700 dark:text-neutral-200 sm:text-lg">
              An AI-powered student opportunity, discovery and campus commerce
              network connecting students, businesses and organisations across
              Africa.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                title: "Opportunities",
                description: "Scholarships, grants and careers.",
                icon: GraduationCap,
                iconWrap: "bg-amber-100 text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]",
                accent: "from-[#FCBC0C]/60 to-transparent",
              },
              {
                title: "Commerce",
                description: "Business discovery and advertising.",
                icon: Store,
                iconWrap: "bg-neutral-950 text-[#FCBC0C] dark:bg-[#FCBC0C] dark:text-neutral-950",
                accent: "from-neutral-950/30 to-transparent dark:from-[#FCBC0C]/50",
              },
              {
                title: "Connections",
                description: "Networking and skill growth.",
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
        </div>
      </section>

      {/* LIFE-CHANGING OPPORTUNITIES HUB */}
      <section id="opportunities" className="py-16 sm:py-24">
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

      {/* HOW TO EARN & REACH CAMPUS AUDIENCES SECTION */}
      <section
        id="earn"
        className="border-t border-neutral-200/50 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl rounded-3xl border border-white/60 bg-[#FAFAF8]/78 p-6 text-center shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-900">
              <Zap className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>How to earn &amp; reach students</span>
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
              Grow as a creator or reach student &amp; campus audiences.
            </h2>
            <p className="mt-3 text-base text-neutral-600 sm:text-lg">
              Monetize your campus content as a verified creator, list your
              local business around campus, or promote directly to students
              through Jomvera Sponsored Ads.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            {/* 1. Jomvera Creator Pro */}
            <article className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-[#A36D00]">
                  <Video className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#FCBC0C] px-3 py-1 text-xs font-black text-neutral-950">
                  ₦1,500 / month
                </span>
              </div>
              <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C68400]">
                Jomvera Creator Pro
              </p>
              <h3 className="mt-2 text-xl font-extrabold leading-tight text-neutral-950">
                Grow &amp; monetize your campus audience
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                Share student projects, opportunities, knowledge, photos, and
                short videos. Upgrade to Creator Pro for the verified yellow
                badge, Creator Studio analytics, and wider discovery across
                universities.
              </p>
              <ol className="mt-5 space-y-2.5">
                {[
                  "Share original campus content & videos",
                  "Upgrade to Creator Pro (₦1,500/month)",
                  "Unlock Creator Studio analytics & paid collaborations",
                ].map((step, index) => (
                  <li
                    key={step}
                    className="flex items-center gap-2.5 text-xs font-bold text-neutral-800"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px]">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </article>

            {/* 2. Campus Business Profile Listing */}
            <article className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C]">
                  <Store className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-neutral-950 px-3 py-1 text-xs font-black text-[#FCBC0C]">
                  ₦8,000 – ₦12,000 / mo
                </span>
              </div>
              <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C68400]">
                Campus Business Listing
              </p>
              <h3 className="mt-2 text-xl font-extrabold leading-tight text-neutral-950">
                Put your business in front of students around campus
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                Food vendors, fashion brands, hostels, barbers, tech services,
                and delivery shops can launch a dedicated Campus Business page
                in Discover with photos, videos, WhatsApp link, offers, and
                catalog—kept separate from your personal account.
              </p>
              <ol className="mt-5 space-y-2.5">
                {[
                  "Create your dedicated Campus Business page in Discover",
                  "Choose Basic (₦8,000/mo) or Premium (₦12,000/mo) plan",
                  "Reach students with WhatsApp orders, offers & followers",
                ].map((step, index) => (
                  <li
                    key={step}
                    className="flex items-center gap-2.5 text-xs font-bold text-neutral-800"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px]">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </article>

            {/* 3. Jomvera Sponsored Ads */}
            <article className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xs">
              <div className="flex items-center justify-between gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-[#A36D00]">
                  <Megaphone className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-black text-[#A36D00]">
                  From ₦2,000
                </span>
              </div>
              <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#C68400]">
                Jomvera Sponsored Ads
              </p>
              <h3 className="mt-2 text-xl font-extrabold leading-tight text-neutral-950">
                Promote products, events &amp; brands to campus feeds
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-neutral-600">
                Reach student and campus audiences directly in feeds and
                Discover with clearly labelled Sponsored photo or video posts,
                WhatsApp or website links, and live impression &amp; click
                tracking.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3">
                {[
                  { duration: "1-day promotion", price: "₦2,000" },
                  { duration: "3-day promotion", price: "₦5,000" },
                  { duration: "7-day promotion", price: "₦10,000" },
                  { duration: "14-day promotion", price: "₦20,000" },
                  { duration: "30-day promotion", price: "₦35,000" },
                ].map((tier, index) => (
                  <div
                    key={tier.duration}
                    className={`rounded-xl border border-neutral-200/80 bg-white px-2.5 py-2 ${
                      index === 4 ? "col-span-2" : ""
                    }`}
                  >
                    <p className="text-[10px] font-bold text-neutral-500">
                      {tier.duration}
                    </p>
                    <p className="mt-0.5 text-sm font-black text-neutral-950">
                      {tier.price}
                    </p>
                  </div>
                ))}
              </div>

              <ol className="mt-4 space-y-2">
                {[
                  "Upload ad image/video & add WhatsApp or website link",
                  "Select target campus & preview before payment",
                  "Monitor live impressions, clicks & campaign receipts",
                ].map((step, index) => (
                  <li
                    key={step}
                    className="flex items-center gap-2.5 text-xs font-bold text-neutral-800"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px]">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </article>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-4 rounded-3xl border border-neutral-200 bg-neutral-950 px-6 py-5 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-[#F5B800]">
                <Users className="h-5 w-5" />
              </span>
              <div>
                <p className="font-sans text-sm font-extrabold tracking-tight text-white">
                  Reach student &amp; campus audiences with transparent pricing.
                </p>
                <p className="mt-0.5 font-sans text-xs font-bold text-neutral-300">
                  Creator Pro ₦1,500/mo · Campus Business Basic ₦8,000/mo &amp;
                  Premium ₦12,000/mo · Sponsored Ads ₦2,000–₦35,000 via Paystack.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link
                href="/subscriptions"
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-white/20"
              >
                <span>View Plans</span>
              </Link>
              <Link
                href="/register"
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#F5B800] px-5 py-2.5 text-xs font-black text-neutral-950 shadow-md shadow-[#F5B800]/25 transition hover:bg-[#e0a700]"
              >
                <span>Get Started</span>
                <ArrowRight className="h-3.5 w-3.5 text-neutral-950" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CAMPUS BUSINESSES, ADVERTISING & TARGET USERS SECTION */}
      <section
        id="discover"
        className="border-t border-neutral-200/50 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col justify-between gap-6 rounded-3xl border border-white/60 bg-[#FAFAF8]/78 p-6 shadow-sm backdrop-blur-md dark:border-neutral-800/70 dark:bg-[#09090b]/74 sm:p-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                <Store className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Built for the Entire Campus Ecosystem</span>
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-neutral-950 sm:text-4xl">
                Students, Creators, Local Businesses, Corporate Brands &amp;
                Organisations.
              </h2>
              <p className="mt-3 text-base text-neutral-600">
                Discover businesses around your university, explore verified
                scholarships &amp; campus events, and advertise directly to
                campus communities with clearly labelled sponsored placements.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-5 py-3 text-xs sm:text-sm font-extrabold text-white hover:bg-neutral-800"
              >
                <Store className="h-4 w-4 text-[#FCBC0C]" />
                <span>Discover Businesses</span>
              </Link>
              <Link
                href="/opportunities"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs sm:text-sm font-extrabold text-neutral-900 hover:border-neutral-950"
              >
                <Calendar className="h-4 w-4 text-[#E5A00D]" />
                <span>Campus Events &amp; Opps</span>
              </Link>
            </div>
          </div>

          {/* 5 Target User Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                emoji: "🎓",
                title: "Students",
                desc: "Discover campus content, local businesses, jobs, scholarships, events & services.",
              },
              {
                emoji: "🎬",
                title: "Content Creators",
                desc: "Publish photos & short videos and build engaged campus audiences.",
              },
              {
                emoji: "🍲",
                title: "Local Businesses",
                desc: "Food vendors, fashion designers, barbers, laundry, hostels, tech & delivery.",
              },
              {
                emoji: "📣",
                title: "Corporate Brands",
                desc: "Fintechs, telcos & consumer brands running clearly labelled campus campaigns.",
              },
              {
                emoji: "🌍",
                title: "Organisations",
                desc: "Scholarship providers, employers, NGOs & event organisers reaching campuses.",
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

      {/* THE BIGGER VISION / STORYTELLING SECTION */}
      <section
        id="vision"
        className="border-t border-neutral-200/50 py-16 sm:py-24"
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
              JOMVERA — Discover Opportunities. Build Connections. Grow Together.
            </p>
          </div>

          <div className="mx-auto max-w-3xl">
            <div className="rounded-3xl border border-neutral-200 bg-[#FAFAF8] p-7 text-neutral-950 shadow-sm sm:p-10">
              <JomveraLogo size="md" whiteBg={true} />
              <h3 className="mt-5 text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
                One platform. More possibilities.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600 sm:text-base">
                Get weekly verified scholarships, remote internships, paid
                contracts, and grant alerts straight to your inbox.
              </p>

              {newsletterStatus === "success" ? (
                <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-sm font-semibold text-neutral-950 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#E5A00D]" />
                    <span>
                      You&apos;re subscribed! Watch{" "}
                      <span className="font-extrabold">{subscribedEmail}</span>{" "}
                      for weekly verified scholarships, internships, and grant
                      alerts.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewsletterStatus("idle")}
                    className="shrink-0 self-start rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 sm:self-center cursor-pointer"
                  >
                    Add another email
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleNewsletterSubmit}
                  className="mt-6 flex flex-col gap-3 sm:flex-row"
                >
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your student or personal email"
                    className="flex-1 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm text-neutral-950 outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    disabled={newsletterStatus === "loading"}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-neutral-800 disabled:opacity-60"
                  >
                    <span>
                      {newsletterStatus === "loading"
                        ? "Joining..."
                        : "Get Drops"}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
                  </button>
                </form>
              )}
            </div>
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
                An AI-powered student opportunity, discovery and campus commerce
                network connecting students, businesses and organisations across
                Africa.
              </p>
            </div>

            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#FCBC0C]">
                Explore
              </p>
              <div className="mt-4 flex flex-col gap-3 text-sm font-semibold text-neutral-600">
                <Link href="/home" className="transition hover:text-neutral-950">
                  Campus feed
                </Link>
                <Link href="/discover" className="transition hover:text-neutral-950">
                  Discover
                </Link>
                <Link href="/opportunities" className="transition hover:text-neutral-950">
                  Opportunities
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
              © 2026 Jomvera. All rights reserved.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Jomvera on Instagram"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black text-white transition hover:border-[#FDE047] hover:bg-[#FDE047] hover:text-black"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
                  <path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8A3.6 3.6 0 0 0 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6A3.6 3.6 0 0 0 16.4 4H7.6Zm4.4 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm4.8-2.7a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z" />
                </svg>
              </a>
              <a
                href="https://x.com"
                target="_blank"
                rel="noreferrer"
                aria-label="Jomvera on X"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black text-white transition hover:border-[#FDE047] hover:bg-[#FDE047] hover:text-black"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
                  <path d="M18.9 2H22l-6.8 7.8L23.2 22H17l-4.9-6.4L6.5 22H3.3l7.2-8.2L2.8 2h6.4l4.4 5.8L18.9 2Zm-1.1 17.9h1.7L8.1 4H6.3l11.5 15.9Z" />
                </svg>
              </a>
              <a
                href="https://wa.me/"
                target="_blank"
                rel="noreferrer"
                aria-label="Chat with Jomvera on WhatsApp"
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

      {/* NEWSLETTER SUBSCRIPTION CONFIRMATION POPUP */}
      {newsletterPopupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="newsletter-subscribed-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-sm"
          onClick={() => setNewsletterPopupOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-2xl sm:p-7"
          >
            <button
              type="button"
              onClick={() => setNewsletterPopupOpen(false)}
              aria-label="Close popup"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-600 transition hover:border-neutral-950 hover:text-neutral-950 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950 shadow-[0_10px_28px_rgba(252,188,12,0.4)]">
              <CheckCircle2 className="h-7 w-7 stroke-[2.4]" />
            </div>

            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#A36D00]">
              Jomvera Drops
            </span>

            <h3
              id="newsletter-subscribed-title"
              className="mt-3 text-2xl font-black tracking-tight text-neutral-950"
            >
              You&apos;ve Subscribed!
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              <span className="font-extrabold text-neutral-950">
                {subscribedEmail}
              </span>{" "}
              is now subscribed to Jomvera Drops. Watch your inbox for weekly
              verified scholarships, remote internships, paid contracts, and
              grant alerts.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => setNewsletterPopupOpen(false)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 sm:w-auto cursor-pointer"
              >
                <span>Awesome, got it</span>
              </button>
              <Link
                href="/register"
                onClick={() => setNewsletterPopupOpen(false)}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-6 py-2.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#eab00a] sm:w-auto"
              >
                <span>Join Jomvera</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
