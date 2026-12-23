"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "@/components/jomvera/AppShell";
import CampusEventsSection from "@/components/jomvera/CampusEventsSection";
import JomveraAiOpportunityPanel from "@/components/jomvera/JomveraAiOpportunityPanel";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import { type OpportunityItem } from "@/lib/jomvera-data";
import {
  PILLAR_ONE_CATEGORIES,
  getMergedPillarOneCatalog,
  type ApplicationTrackStatus,
  type ExtendedOpportunityItem,
  type PillarOneCategoryId,
} from "@/lib/opportunities/ai-matcher";
import { socialStore } from "@/lib/jomvera-store";
import { ALL_NIGERIA_CAMPUSES_VALUE } from "@/types/database";
import {
  Search,
  GraduationCap,
  Calendar,
  Bookmark,
  ShieldCheck,
  ExternalLink,
  Plus,
  X,
  Clock,
  Loader2,
  CheckCircle2,
  Trash2,
  Sparkles,
} from "lucide-react";

const SCHOLARSHIP_CATEGORIES = [
  "Undergraduate Scholarship",
  "Postgraduate Scholarship",
  "STEM & Tech Fellowship",
  "Merit Bursary",
  "International Scholarship",
  "Student Research Grant",
];

type LiveOpportunityItem = OpportunityItem & {
  posterId?: string | null;
  deadlineAt?: string | null;
};

function formatDaysLeft(iso?: string | null): string | null {
  if (!iso) return null;
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Expiring soon";
  const hours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `${hours}h left`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} left`;
}

function getTomorrowIsoDate(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export default function OpportunitiesAndEventsPage() {
  const [settings] = useState(() => socialStore.getSettings());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [mainTab, setMainTab] = useState<"opportunities" | "events">(
    "opportunities"
  );
  const [eventsCount, setEventsCount] = useState(
    () => socialStore.getEvents().length
  );
  const [eventModalSignal, setEventModalSignal] = useState(0);
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | PillarOneCategoryId
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [savedOppIds, setSavedOppIds] = useState<string[]>(() =>
    socialStore.getSavedOppIds()
  );
  const [oppStatuses, setOppStatuses] = useState<
    Record<string, ApplicationTrackStatus>
  >(() => socialStore.getOppStatuses());
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<OpportunityItem | null>(null);

  const [communityOpps, setCommunityOpps] = useState<LiveOpportunityItem[]>([]);

  const [statusBanner, setStatusBanner] = useState("");
  const [statusError, setStatusError] = useState("");

  // Post a Scholarship Modal (free for any signed-in user, auto-deletes after deadline)
  const [scholarshipModalOpen, setScholarshipModalOpen] = useState(false);
  const [schTitle, setSchTitle] = useState("");
  const [schCategory, setSchCategory] = useState(SCHOLARSHIP_CATEGORIES[0]);
  const [schSponsor, setSchSponsor] = useState("");
  const [schReward, setSchReward] = useState("");
  const [schLocation, setSchLocation] = useState(ALL_NIGERIA_CAMPUSES_VALUE);
  const [minDeadlineDate, setMinDeadlineDate] = useState("");
  const [schDeadlineDate, setSchDeadlineDate] = useState("");

  useEffect(() => {
    const tomorrow = getTomorrowIsoDate();
    setMinDeadlineDate(tomorrow);
    setSchDeadlineDate((prev) => prev || tomorrow);
  }, []);
  const [schExternalUrl, setSchExternalUrl] = useState("");
  const [schEligibility, setSchEligibility] = useState("");
  const [schSummary, setSchSummary] = useState("");
  const [schSubmitting, setSchSubmitting] = useState(false);
  const [schError, setSchError] = useState("");
  const [deletingOppId, setDeletingOppId] = useState("");

  const fetchLiveData = useCallback(async () => {
    try {
      const oppsRes = await fetch("/api/opportunities", { cache: "no-store" });
      if (oppsRes.ok) {
        const oppsJson: { opportunities?: LiveOpportunityItem[] } =
          await oppsRes.json();
        if (Array.isArray(oppsJson.opportunities)) {
          setCommunityOpps(oppsJson.opportunities);
        }
      }
    } catch {
      // Keep local curated fallback quietly
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get("purpose") === "sponsored_event" ||
      params.get("view") === "events"
    ) {
      const timer = window.setTimeout(() => {
        setMainTab("events");
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [meRes, oppsRes, evtsRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/opportunities", { cache: "no-store" }),
          fetch("/api/events", { cache: "no-store" }),
        ]);

        if (active && meRes.ok) {
          const meJson: {
            user?: { id?: string };
          } = await meRes.json();
          setCurrentUserId(meJson.user?.id || null);
        }

        if (active && oppsRes.ok) {
          const oppsJson: { opportunities?: LiveOpportunityItem[] } =
            await oppsRes.json();
          if (Array.isArray(oppsJson.opportunities)) {
            setCommunityOpps(oppsJson.opportunities);
          }
        }

        if (active && evtsRes.ok) {
          const evtsJson: { events?: Array<{ id: string }> } =
            await evtsRes.json();
          if (Array.isArray(evtsJson.events)) {
            const fallback = socialStore.getEvents();
            const liveIds = new Set(evtsJson.events.map((e) => e.id));
            setEventsCount(
              evtsJson.events.length +
                fallback.filter((item) => !liveIds.has(item.id)).length
            );
          }
        }
      } catch {
        // Ignore offline fallback
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const allOpportunities = useMemo<ExtendedOpportunityItem[]>(() => {
    return getMergedPillarOneCatalog(communityOpps);
  }, [communityOpps]);

  const toggleSaveOpp = (id: string) => {
    setSavedOppIds((prev) => {
      const exists = prev.includes(id);
      const next = exists
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      socialStore.saveSavedOppIds(next);
      setOppStatuses((prevStatuses) => {
        const current = prevStatuses[id];
        if (!exists && (!current || current === "not_applied")) {
          const updated = { ...prevStatuses, [id]: "saved" as const };
          socialStore.saveOppStatuses(updated);
          return updated;
        }
        if (exists && current === "saved") {
          const updated = { ...prevStatuses, [id]: "not_applied" as const };
          socialStore.saveOppStatuses(updated);
          return updated;
        }
        return prevStatuses;
      });
      return next;
    });
  };

  const handleUpdateOppStatus = (id: string, status: ApplicationTrackStatus) => {
    setOppStatuses((prev) => {
      const next = { ...prev, [id]: status };
      socialStore.saveOppStatuses(next);
      return next;
    });
    if (status !== "not_applied") {
      setSavedOppIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id];
        socialStore.saveSavedOppIds(next);
        return next;
      });
    }
  };

  const openJomveraAiSection = () => {
    setMainTab("opportunities");
    window.setTimeout(() => {
      document
        .getElementById("jomvera-ai")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  const filteredOpps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allOpportunities.filter((opp) => {
      const matchesCategory =
        categoryFilter === "all" || opp.aiCategory === categoryFilter;
      const matchesQuery =
        !q ||
        opp.title.toLowerCase().includes(q) ||
        opp.summary.toLowerCase().includes(q) ||
        opp.reward.toLowerCase().includes(q) ||
        opp.sponsor.toLowerCase().includes(q) ||
        opp.location.toLowerCase().includes(q) ||
        opp.categoryLabel.toLowerCase().includes(q) ||
        opp.tags.some((t) => t.toLowerCase().includes(q));
      return matchesCategory && matchesQuery;
    });
  }, [allOpportunities, categoryFilter, searchQuery]);

  const handlePublishScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (schSubmitting) return;
    setSchError("");
    setStatusBanner("");
    setStatusError("");
    setSchSubmitting(true);

    try {
      const res = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: schTitle.trim(),
          category: schCategory,
          sponsor: schSponsor.trim(),
          reward: schReward.trim(),
          location: schLocation.trim() || ALL_NIGERIA_CAMPUSES_VALUE,
          deadlineDate: schDeadlineDate,
          externalUrl: schExternalUrl.trim(),
          eligibility: schEligibility,
          summary: schSummary.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to publish scholarship.");
      }

      if (data.opportunity) {
        setCommunityOpps((prev) => [
          data.opportunity as LiveOpportunityItem,
          ...prev,
        ]);
      } else {
        await fetchLiveData();
      }

      setStatusBanner(
        data.message ||
          "Scholarship published! It will automatically be deleted once the deadline passes."
      );
      setSchTitle("");
      setSchSponsor("");
      setSchReward("");
      setSchExternalUrl("");
      setSchEligibility("");
      setSchSummary("");
      setSchDeadlineDate(getTomorrowIsoDate());
      setScholarshipModalOpen(false);
      setMainTab("opportunities");
      setCategoryFilter("scholarships");
    } catch (err: unknown) {
      setSchError(
        err instanceof Error ? err.message : "Unable to publish scholarship."
      );
    } finally {
      setSchSubmitting(false);
    }
  };

  const handleDeleteScholarship = async (oppId: string) => {
    setDeletingOppId(oppId);
    setStatusError("");
    try {
      const res = await fetch(
        `/api/opportunities?id=${encodeURIComponent(oppId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to delete scholarship.");
      }
      setCommunityOpps((prev) => prev.filter((item) => item.id !== oppId));
      setStatusBanner("Scholarship removed.");
    } catch (err: unknown) {
      setStatusError(
        err instanceof Error ? err.message : "Unable to delete scholarship."
      );
    } finally {
      setDeletingOppId("");
    }
  };

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto w-full max-w-6xl overflow-x-clip px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-neutral-200 pb-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
              Opportunities &amp; Jomvera AI
            </h1>
            <p className="mt-1 text-xs text-neutral-500 sm:text-sm">
              AI-powered opportunity discovery for scholarships, grants,
              fellowships, internships, startup programmes &amp; campus events.
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={openJomveraAiSection}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800 sm:w-auto sm:py-2"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Jomvera AI Matcher</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSchError("");
                setScholarshipModalOpen(true);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a] sm:w-auto sm:py-2"
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0" />
              <span>Post Scholarship</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMainTab("events");
                setEventModalSignal((prev) => prev + 1);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 sm:w-auto sm:py-2"
            >
              <Plus className="h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
              <span>Promote Event · ₦10,000/wk</span>
            </button>
          </div>
        </div>

        {/* Status Alerts */}
        {statusBanner && (
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-bold text-emerald-900 sm:items-center sm:px-4">
            <span className="flex min-w-0 items-start gap-2 sm:items-center">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 sm:mt-0" />
              <span className="break-words">{statusBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner("")}
              className="shrink-0 rounded-full p-1 hover:bg-emerald-100"
              aria-label="Dismiss message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {statusError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-semibold text-rose-800 sm:items-center sm:px-4"
          >
            <span className="min-w-0 break-words">{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError("")}
              className="shrink-0 rounded-full p-1 hover:bg-rose-100"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Top Switcher + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid w-full grid-cols-2 rounded-full border border-neutral-200 bg-white p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setMainTab("opportunities")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-extrabold transition sm:flex-initial sm:px-5 sm:text-xs ${
                mainTab === "opportunities"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <GraduationCap className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">
                Scholarships &amp; Jobs ({allOpportunities.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab("events")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-extrabold transition sm:flex-initial sm:px-5 sm:text-xs ${
                mainTab === "events"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">
                Campus Events ({eventsCount})
              </span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scholarships, hackathons..."
              className="w-full rounded-full border border-neutral-300 bg-white py-2.5 pl-10 pr-4 text-xs outline-none focus:border-neutral-950 sm:py-2"
            />
          </div>
        </div>

        {/* TAB 1: PILLAR 1 — JOMVERA AI & OPPORTUNITIES */}
        {mainTab === "opportunities" && (
          <div className="space-y-5 sm:space-y-6">
            {/* Jomvera AI Personal Opportunity Discovery Assistant */}
            <JomveraAiOpportunityPanel
              savedOppIds={savedOppIds}
              oppStatuses={oppStatuses}
              onToggleSave={toggleSaveOpp}
              onUpdateStatus={handleUpdateOppStatus}
              onSelectOpportunity={setSelectedOpportunity}
            />

            {/* Helpful Banner Explaining Scholarship Posting + Auto-Deletion */}
            <div className="flex flex-col justify-between gap-3 rounded-3xl border border-amber-200 bg-amber-50/75 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-neutral-950 sm:text-sm">
                    Know a scholarship? Share it with students across Africa.
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
                    Include the title, provider, award value, eligibility,
                    application link, and deadline date. Once the deadline date
                    passes, the post is automatically deleted.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSchError("");
                  setScholarshipModalOpen(true);
                }}
                className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-[#FCBC0C] hover:bg-neutral-800 sm:w-auto sm:py-2"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Post a Scholarship</span>
              </button>
            </div>

            {/* 6 Pillar 1 Category Filter Pills */}
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:px-4 ${
                  categoryFilter === "all"
                    ? "bg-[#FCBC0C] text-neutral-950"
                    : "border border-neutral-200 bg-white text-neutral-700"
                }`}
              >
                All Opportunities
              </button>
              {PILLAR_ONE_CATEGORIES.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:px-4 ${
                    categoryFilter === tab.id
                      ? "bg-[#FCBC0C] text-neutral-950"
                      : "border border-neutral-200 bg-white text-neutral-700"
                  }`}
                >
                  {tab.emoji} {tab.shortLabel}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
              {filteredOpps.map((opp) => {
                const isSaved = savedOppIds.includes(opp.id);
                const oppStatus =
                  oppStatuses[opp.id] || (isSaved ? "saved" : "not_applied");
                const isOwner = Boolean(
                  currentUserId && opp.posterId && opp.posterId === currentUserId
                );
                const daysLeft = formatDaysLeft(opp.deadlineAt);
                return (
                  <div
                    key={opp.id}
                    className="flex min-w-0 flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs transition hover:border-[#E5A00D] sm:p-5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-2xl">
                          {opp.emoji}
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {isOwner && (
                            <button
                              type="button"
                              disabled={deletingOppId === opp.id}
                              onClick={() => void handleDeleteScholarship(opp.id)}
                              aria-label="Delete scholarship"
                              title="Delete scholarship"
                              className="cursor-pointer rounded-full border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                            >
                              {deletingOppId === opp.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleSaveOpp(opp.id)}
                            aria-pressed={isSaved}
                            aria-label={isSaved ? "Remove saved opportunity" : "Save opportunity"}
                            title={isSaved ? "Saved" : "Save opportunity"}
                            className={`jomvera-action-btn jomvera-btn-save cursor-pointer rounded-full border border-neutral-200 p-2 text-neutral-500 ${
                              isSaved ? "is-active" : ""
                            }`}
                          >
                            <Bookmark className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700">
                          {opp.categoryLabel}
                        </span>
                        {opp.verifiedSource ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            <ShieldCheck className="h-3 w-3" />
                            Independently Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#A36D00]">
                            <Sparkles className="h-3 w-3" />
                            AI Recommendation
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2.5 break-words text-base font-extrabold text-neutral-950">
                        {opp.title}
                      </h2>
                      <p className="mt-0.5 break-words text-[11px] font-bold text-neutral-500">
                        {opp.sponsor} · {opp.location}
                      </p>
                      <p className="mt-1.5 inline-block break-words rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800">
                        {opp.reward}
                      </p>
                      <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-neutral-600">
                        {opp.summary}
                      </p>
                      <p className="mt-2 break-words text-[11px] font-semibold text-neutral-500">
                        Eligibility: {opp.eligibility[0]}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-neutral-100 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-neutral-500">
                        <span className="inline-flex flex-wrap items-center gap-1">
                          <Clock className="h-3 w-3 shrink-0 text-[#E5A00D]" />
                          <span>{opp.deadline}</span>
                          {daysLeft && (
                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-[#A36D00]">
                              {daysLeft}
                            </span>
                          )}
                        </span>
                        {opp.sourceUrl && (
                          <a
                            href={opp.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex shrink-0 items-center gap-1 font-bold text-[#C68400] hover:underline"
                          >
                            <span>Apply Link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <select
                        aria-label="Track application status"
                        value={oppStatus}
                        onChange={(e) =>
                          handleUpdateOppStatus(
                            opp.id,
                            e.target.value as ApplicationTrackStatus
                          )
                        }
                        className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2 text-[11px] font-bold text-neutral-700 outline-none focus:border-neutral-950"
                      >
                        <option value="not_applied">Track: Not Started</option>
                        <option value="saved">Track: Saved</option>
                        <option value="in_progress">Track: In Progress</option>
                        <option value="applied">Track: Applied</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setSelectedOpportunity(opp)}
                        className="w-full cursor-pointer rounded-xl bg-neutral-950 py-2.5 text-xs font-bold text-white hover:bg-neutral-800"
                      >
                        View Details &amp; Apply
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CAMPUS EVENTS (₦10,000 WEEKLY SPONSORED EVENT ADS) */}
        {mainTab === "events" && (
          <CampusEventsSection
            callbackPath="/opportunities"
            searchQuery={searchQuery}
            showSearchInput={false}
            openModalSignal={eventModalSignal}
            onEventsCountChange={setEventsCount}
          />
        )}
      </div>

      {/* POST A SCHOLARSHIP MODAL (AUTO-DELETES AFTER DEADLINE DATE) */}
      {scholarshipModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => !schSubmitting && setScholarshipModalOpen(false)}
        >
          <form
            onSubmit={handlePublishScholarship}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl space-y-3.5 sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#A36D00]">
                  <GraduationCap className="h-3 w-3" />
                  <span>Open to All Members</span>
                </span>
                <h3 className="mt-1 text-base font-extrabold text-neutral-950 sm:text-lg">
                  Post a Scholarship
                </h3>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Fill in the scholarship details and application deadline. The
                  post will automatically be deleted once the deadline passes.
                </p>
              </div>
              <button
                type="button"
                disabled={schSubmitting}
                onClick={() => setScholarshipModalOpen(false)}
                className="cursor-pointer rounded-full bg-neutral-100 p-1.5 text-neutral-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {schError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800"
              >
                {schError}
              </p>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-neutral-700">
                Scholarship Title *
              </span>
              <input
                type="text"
                required
                value={schTitle}
                onChange={(e) => setSchTitle(e.target.value)}
                placeholder="e.g. MTN Foundation Science & Technology Scholarship 2026"
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Provider / Organization *
                </span>
                <input
                  type="text"
                  required
                  value={schSponsor}
                  onChange={(e) => setSchSponsor(e.target.value)}
                  placeholder="e.g. MTN Foundation / NNPC / FUTA Alumni"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Scholarship Type
                </span>
                <select
                  value={schCategory}
                  onChange={(e) => setSchCategory(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs font-bold outline-none focus:border-neutral-950 focus:bg-white"
                >
                  {SCHOLARSHIP_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Award / Funding Amount *
                </span>
                <input
                  type="text"
                  required
                  value={schReward}
                  onChange={(e) => setSchReward(e.target.value)}
                  placeholder="e.g. ₦300,000/year or Full Tuition"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Application Deadline Date * (Auto-Deletes After)
                </span>
                <input
                  type="date"
                  required
                  min={minDeadlineDate || undefined}
                  value={schDeadlineDate}
                  onChange={(e) => setSchDeadlineDate(e.target.value)}
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs font-bold outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Eligible Campus / Location
                </span>
                <input
                  type="text"
                  value={schLocation}
                  onChange={(e) => setSchLocation(e.target.value)}
                  placeholder="e.g. All Campuses in Nigeria, FUTA, UNILAG"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Official Application URL
                </span>
                <input
                  type="url"
                  value={schExternalUrl}
                  onChange={(e) => setSchExternalUrl(e.target.value)}
                  placeholder="https://organization.org/scholarship"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-neutral-700">
                Eligibility Requirements (comma or new line separated)
              </span>
              <textarea
                rows={2}
                value={schEligibility}
                onChange={(e) => setSchEligibility(e.target.value)}
                placeholder="e.g. 200L–400L Nigerian undergraduates, Minimum 3.5 CGPA, Valid student ID"
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs outline-none focus:border-neutral-950 focus:bg-white"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-neutral-700">
                Scholarship Details &amp; How to Apply *
              </span>
              <textarea
                rows={3}
                required
                value={schSummary}
                onChange={(e) => setSchSummary(e.target.value)}
                placeholder="Explain required documents, selection process, benefits, and steps to apply..."
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs outline-none focus:border-neutral-950 focus:bg-white"
              />
            </label>

            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-[11px] font-semibold text-amber-950">
              <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
              <span>
                Automatic deadline expiry: once{" "}
                <strong>{schDeadlineDate || "the deadline date"}</strong>{" "}
                passes, this scholarship listing is automatically deleted from
                Jomvera.
              </span>
            </div>

            <button
              type="submit"
              disabled={schSubmitting}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] py-3 text-xs font-black text-neutral-950 shadow-xs transition hover:bg-[#eab00a] disabled:opacity-60"
            >
              {schSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Publishing Scholarship...</span>
                </>
              ) : (
                <>
                  <GraduationCap className="h-4 w-4" />
                  <span>Publish Scholarship</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      <OpportunityModal
        opportunity={selectedOpportunity}
        onClose={() => setSelectedOpportunity(null)}
      />
    </AppShell>
  );
}
