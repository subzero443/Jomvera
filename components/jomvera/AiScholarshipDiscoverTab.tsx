"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  ShieldCheck,
  ExternalLink,
  Bookmark,
  Flag,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Sparkles,
  Loader2,
  FileText,
  Share2,
} from "lucide-react";
import ShareResultCardModal, {
  type ShareCardPayload,
} from "@/components/jomvera/ShareResultCardModal";
import AiPrepKitModal, {
  type PrepKitTarget,
} from "@/components/jomvera/AiPrepKitModal";
import { OpportunityLogoTile } from "@/components/jomvera/OpportunityBrandVisual";
import { resolveOpportunityVisual } from "@/lib/opportunities/ai-matcher";
import { resolveScholarshipAsset } from "@/lib/opportunities/scholarship-images";

interface ScholarshipRecord {
  id: string;
  slug?: string | null;
  title: string;
  sponsor: string;
  summary: string;
  reward: string;
  fundingType: string;
  fundingCoverage: string;
  location: string;
  deadline: string;
  deadlineAt: string | null;
  externalUrl: string | null;
  logoUrl?: string | null;
  coverUrl?: string | null;
  sourceName: string;
  sourceDomain: string;
  verifiedSource: boolean;
  sourceOrigin?: "verified_db" | "web_discovery";
  ogImage?: string | null;
  iconUrl?: string | null;
  linkStatus: string;
  lastVerifiedAt: string | null;
  minCgpa5: number | null;
  verifiedCriteria: string[];
  requiredDocuments: Array<{ docType: string; label: string; required: boolean }>;
  assessment: {
    matchScore: number;
    eligibilityStatus: "eligible" | "partially_eligible" | "missing_info" | "not_eligible";
    fundingCoverage: string;
    reasons: string[];
    missingRequirements: string[];
    disqualifyingConditions: string[];
    verifiedCriteria: string[];
    aiExplanation: string;
  };
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  eligible: {
    label: "Eligible",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  partially_eligible: {
    label: "Partially Eligible",
    cls: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:border-amber-500/30",
  },
  missing_info: {
    label: "Complete Profile",
    cls: "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
  },
  not_eligible: {
    label: "Check Blocker",
    cls: "bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
};

export default function AiScholarshipDiscoverTab({
  onDraftForScholarship,
}: {
  onDraftForScholarship?: (title: string, sponsor: string) => void;
}) {
  const [items, setItems] = useState<ScholarshipRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [profilePct, setProfilePct] = useState(0);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [fundingType, setFundingType] = useState("all");
  const [degreeLevel, setDegreeLevel] = useState("");
  const [country, setCountry] = useState("");
  const [toast, setToast] = useState("");
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("broken_link");
  const [reportDetails, setReportDetails] = useState("");
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(null);
  const [prepKitTarget, setPrepKitTarget] = useState<PrepKitTarget | null>(null);

  const fetchScholarships = async () => {
    setLoading(true);
    try {
      const hasSearch = query.trim().length >= 2 || Boolean(categoryFilter);
      const sp = new URLSearchParams({ match: "1" });
      if (!hasSearch) {
        sp.set("verifiedOnly", "1");
      } else {
        sp.set("web", "1");
      }
      if (query.trim()) sp.set("q", query.trim());
      if (categoryFilter) sp.set("category", categoryFilter);
      if (fundingType !== "all") sp.set("fundingType", fundingType);
      if (degreeLevel) sp.set("degreeLevel", degreeLevel);
      if (country.trim()) sp.set("country", country.trim());
      const res = await fetch(`/api/ai/scholarships?${sp.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (data?.ok) {
        setItems(data.scholarships || []);
        setProfilePct(Number(data.profileCompletionPct || 0));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/ai/scholarships?match=1&verifiedOnly=1", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.ok) {
          setItems(data.scholarships || []);
          setProfilePct(Number(data.profileCompletionPct || 0));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleTrack = async (item: ScholarshipRecord) => {
    setToast("");
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      item.id
    );
    const res = await fetch("/api/ai/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opportunityId: item.id,
        opportunityDbId: isUuid ? item.id : null,
        title: item.title,
        sponsor: item.sponsor,
        status: "saved",
        sourceUrl: item.externalUrl,
        deadline: item.deadline,
        deadlineAt: item.deadlineAt,
        checklistState: item.requiredDocuments.map((d, i) => ({
          id: `${d.docType}-${i}`,
          label: d.label,
          done: false,
          required: d.required,
        })),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setToast(
      res.ok
        ? `Saved "${item.title}" to your Application Tracker.`
        : data.error || "Sign in to save scholarships."
    );
  };

  const handleSubmitReport = async (oppId: string) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      oppId
    );
    const res = await fetch("/api/ai/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        opportunityId: oppId,
        opportunityDbId: isUuid ? oppId : null,
        reason: reportReason,
        details: reportDetails,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setToast(
      res.ok
        ? "Report submitted for Admin verification. Thank you!"
        : data.error || "Sign in to report an issue."
    );
    setReportingId(null);
    setReportDetails("");
  };

  return (
    <div className="space-y-4">
      {/* Opportunity Type Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {[
          { id: "", label: "All Types" },
          { id: "scholarship", label: "Scholarships" },
          { id: "grant", label: "Grants" },
          { id: "internship", label: "Internships" },
          { id: "graduate", label: "Jobs / Graduate" },
          { id: "fellowship", label: "Fellowships" },
          { id: "hackathon", label: "Hackathons" },
          { id: "bootcamp", label: "Bootcamps / Certs" },
          { id: "conference", label: "Conferences" },
          { id: "nysc", label: "NYSC / Research" },
        ].map((chip) => (
          <button
            key={chip.id || "all"}
            type="button"
            onClick={() => {
              setCategoryFilter(chip.id);
              const sp = new URLSearchParams({ match: "1" });
              if (!chip.id && query.trim().length < 2) sp.set("verifiedOnly", "1");
              else sp.set("web", "1");
              if (query.trim()) sp.set("q", query.trim());
              if (chip.id) sp.set("category", chip.id);
              if (fundingType !== "all") sp.set("fundingType", fundingType);
              if (degreeLevel) sp.set("degreeLevel", degreeLevel);
              if (country.trim()) sp.set("country", country.trim());
              setLoading(true);
              fetch(`/api/ai/scholarships?${sp.toString()}`, { cache: "no-store" })
                .then((r) => r.json())
                .then((d) => {
                  if (d?.ok) setItems(d.scholarships || []);
                })
                .finally(() => setLoading(false));
            }}
            className={`shrink-0 cursor-pointer rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
              categoryFilter === chip.id
                ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C]"
                : "border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-[#141418] dark:text-neutral-200"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void fetchScholarships();
        }}
        className="grid grid-cols-1 gap-2.5 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:grid-cols-2 lg:grid-cols-5 dark:border-neutral-800 dark:bg-[#141418]"
      >
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search MTN, Chevening, engineering, UK..."
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pr-3 pl-9 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
        </div>
        <select
          value={fundingType}
          onChange={(e) => setFundingType(e.target.value)}
          className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
        >
          <option value="all">All Funding</option>
          <option value="fully_funded">Fully Funded</option>
          <option value="partially_funded">Partially Funded</option>
          <option value="grant">Grant / Seed</option>
          <option value="prize">Competition Prize</option>
        </select>
        <select
          value={degreeLevel}
          onChange={(e) => setDegreeLevel(e.target.value)}
          className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
        >
          <option value="">All Levels</option>
          <option value="undergrad">Undergraduate</option>
          <option value="master">Masters / MSc</option>
          <option value="phd">Doctoral / PhD</option>
        </select>
        <div className="flex gap-2">
          <input
            type="text"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            placeholder="Country"
            className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
          <button
            type="submit"
            className="shrink-0 cursor-pointer rounded-xl bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C]"
          >
            Filter
          </button>
        </div>
      </form>

      {toast && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {toast}
        </div>
      )}

      {profilePct < 15 && !loading && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Complete the <strong>Profile</strong> tab to unlock match percentages, eligibility checks, and missing-requirement analysis on every scholarship below.
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-neutral-200 bg-white py-14 text-xs font-semibold text-neutral-500 dark:border-neutral-800 dark:bg-[#141418]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E5A00D]" />
          {query.trim().length >= 2
            ? `Searching verified database & live web for "${query.trim()}"...`
            : "Loading verified scholarships..."}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-xs text-neutral-500 dark:border-neutral-800 dark:bg-[#141418]">
          No verified scholarships matched your filter. Try clearing the search term or funding filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((item) => {
            const badge = STATUS_BADGE[item.assessment.eligibilityStatus] || STATUS_BADGE.missing_info;
            const isWebResult = item.sourceOrigin === "web_discovery" || !item.verifiedSource;
            const fallbackAsset = resolveScholarshipAsset({
              slug: item.slug,
              title: item.title,
              location: item.location,
              sponsor: item.sponsor,
            });
            const asset = item.coverUrl
              ? { src: item.coverUrl, kind: "photo" as const }
              : item.logoUrl
                ? {
                    src: item.logoUrl,
                    kind: "logo" as const,
                    bgClass: "bg-gradient-to-br from-neutral-50 via-white to-amber-50/40",
                  }
                : isWebResult && item.ogImage
                  ? { src: item.ogImage, kind: "photo" as const }
                  : isWebResult && item.iconUrl
                    ? {
                        src: item.iconUrl,
                        kind: "logo" as const,
                        bgClass: "bg-gradient-to-br from-sky-50 via-white to-neutral-100",
                      }
                    : fallbackAsset;
            const isLogoBanner = asset.kind === "logo";
            const visual = resolveOpportunityVisual({
              mediaImage: asset.src,
              title: item.title,
              sponsor: item.sponsor,
              sourceUrl: item.externalUrl,
            });
            return (
              <article
                key={item.id}
                className="group flex flex-col justify-between overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xs transition hover:shadow-md dark:border-neutral-800 dark:bg-[#141418]"
              >
                {/* Real Official Scholarship Provider Banner Photo or Crisp Official Logo Card */}
                <div
                  className={`relative h-44 w-full overflow-hidden ${
                    isLogoBanner
                      ? asset.bgClass || "bg-gradient-to-br from-neutral-50 via-white to-amber-50/40"
                      : "bg-neutral-100 dark:bg-neutral-900"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset.src}
                    alt={`${item.sponsor} — ${item.title}`}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.src.endsWith("/images/students-reading-together.jpg")) {
                        img.src = "/images/students-reading-together.jpg";
                      }
                    }}
                    className={
                      isLogoBanner
                        ? "mx-auto h-full w-auto max-w-[60%] object-contain p-7 pb-14 transition duration-500 group-hover:scale-105"
                        : "h-full w-full object-cover object-center transition duration-500 group-hover:scale-105"
                    }
                  />
                  <div
                    className={
                      isLogoBanner
                        ? "absolute inset-0 bg-gradient-to-t from-neutral-950/85 via-neutral-950/15 to-transparent"
                        : "absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/10"
                    }
                  />

                  {/* Top overlay badges */}
                  <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                    {isWebResult ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-sky-700 shadow-xs backdrop-blur-xs">
                        <Search className="h-3 w-3" />
                        Live Web Result
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700 shadow-xs backdrop-blur-xs">
                        <ShieldCheck className="h-3 w-3" />
                        Verified Source
                      </span>
                    )}
                    {item.assessment.matchScore > 0 && (
                      <div className="shrink-0 rounded-full bg-neutral-950/90 px-3 py-1 text-center text-[#FCBC0C] shadow-xs backdrop-blur-xs">
                        <span className="text-xs font-black">
                          {item.assessment.matchScore}% Match
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Bottom overlay: Official Logo + Title */}
                  <div className="absolute inset-x-3.5 bottom-3 flex items-end gap-3 text-white">
                    <OpportunityLogoTile
                      visual={visual}
                      alt={item.sponsor}
                      size="sm"
                      className="border-white/80 bg-white shadow-md"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="line-clamp-2 text-sm font-black leading-tight text-white drop-shadow-xs">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] font-semibold text-white/85">
                        {item.sponsor} · {item.location}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      {item.fundingCoverage}
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <span className="ml-auto text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                      {item.deadline}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                    <strong className="text-neutral-950 dark:text-white">{item.reward}.</strong>{" "}
                    {item.summary}
                  </p>

                  {/* Strictly separated: Verified Provider Criteria */}
                  <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/5">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Verified Provider Criteria
                    </p>
                    <ul className="mt-1.5 space-y-1 text-[11px] text-neutral-700 dark:text-neutral-300">
                      {item.verifiedCriteria.slice(0, 4).map((c, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                          <span>{c}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Strictly separated: AI Match Explanation & Warnings */}
                  <div className="rounded-2xl border border-amber-200/70 bg-amber-50/40 p-3 dark:border-amber-500/20 dark:bg-amber-500/5">
                    <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#A36D00] dark:text-[#FCBC0C]">
                      <Sparkles className="h-3 w-3" />
                      <span>AI Eligibility Assessment</span>
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-700 dark:text-neutral-300">
                      {item.assessment.aiExplanation}
                    </p>
                    {item.assessment.missingRequirements.map((m, i) => (
                      <p key={i} className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{m}</span>
                      </p>
                    ))}
                    {item.assessment.disqualifyingConditions.map((d, i) => (
                      <p key={i} className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                        <XCircle className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{d}</span>
                      </p>
                    ))}
                  </div>

                  <p className="text-[10px] font-medium text-neutral-400">
                    Source: {item.sourceName}
                    {item.lastVerifiedAt
                      ? ` · Verified ${new Date(item.lastVerifiedAt).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                  {item.externalUrl && (
                    <a
                      href={item.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] hover:bg-neutral-800"
                    >
                      <ExternalLink className="h-3 w-3" />
                      <span>Official Portal</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleTrack(item)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                  >
                    <Bookmark className="h-3 w-3" />
                    <span>Save &amp; Track</span>
                  </button>
                  {onDraftForScholarship && (
                    <button
                      type="button"
                      onClick={() => onDraftForScholarship(item.title, item.sponsor)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                    >
                      <FileText className="h-3 w-3" />
                      <span>Draft Docs</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPrepKitTarget({
                        title: item.title,
                        sponsor: item.sponsor,
                        deadline: item.deadline || "Check official portal",
                        summary: item.summary,
                        requiredDocs: item.requiredDocuments.map((d) => d.label),
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 hover:border-emerald-400 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Prep Kit</span>
                  </button>
                  {item.assessment.matchScore > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSharePayload({
                          kind: "match",
                          badge: isWebResult ? "Web Discovery" : "Verified Match",
                          metric: `${item.assessment.matchScore}%`,
                          headline: item.title,
                          subtext: `${item.sponsor} · ${item.reward} · Checked on Jomvera AI`,
                          shareCaption: `Jomvera AI gave me a ${item.assessment.matchScore}% match for ${item.title} (${item.sponsor})! Check your own verified scholarship matches free at https://jomvera.vercel.app (@JomveraHQ · @jomvera_)`,
                        })
                      }
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:border-[#FCBC0C] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#FCBC0C]"
                    >
                      <Share2 className="h-3 w-3" />
                      <span>Share</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setReportingId(reportingId === item.id ? null : item.id)}
                    className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1.5 text-[10px] font-semibold text-neutral-400 hover:text-rose-600"
                  >
                    <Flag className="h-3 w-3" />
                    <span>Report</span>
                  </button>
                </div>

                {reportingId === item.id && (
                  <div className="mt-3 space-y-2 rounded-2xl border border-rose-200 bg-rose-50/50 p-3 text-xs dark:border-rose-500/30 dark:bg-rose-500/10">
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                    >
                      <option value="broken_link">Broken / dead link</option>
                      <option value="expired">Opportunity expired</option>
                      <option value="wrong_deadline">Wrong deadline</option>
                      <option value="wrong_eligibility">Wrong eligibility criteria</option>
                      <option value="scam_or_fake">Suspicious / fake</option>
                      <option value="duplicate">Duplicate listing</option>
                    </select>
                    <input
                      type="text"
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Optional details for Admin review"
                      className="w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-700 dark:bg-neutral-900"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSubmitReport(item.id)}
                      className="cursor-pointer rounded-full bg-rose-600 px-3.5 py-1 text-[11px] font-bold text-white"
                    >
                      Submit Report
                    </button>
                  </div>
                )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <ShareResultCardModal payload={sharePayload} onClose={() => setSharePayload(null)} />
      <AiPrepKitModal target={prepKitTarget} onClose={() => setPrepKitTarget(null)} />
    </div>
  );
}
