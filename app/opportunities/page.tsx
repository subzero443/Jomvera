"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import { OPPORTUNITIES, OpportunityItem, PillarId } from "@/lib/jomvera-data";
import { CampusEventCategory, CampusEventItem } from "@/lib/jomvera-businesses";
import { socialStore } from "@/lib/jomvera-store";
import {
  ALL_NIGERIA_CAMPUSES_VALUE,
  SPONSORED_AD_CAMPUSES,
} from "@/types/database";
import {
  Search,
  GraduationCap,
  Calendar,
  MapPin,
  Bookmark,
  ShieldCheck,
  ExternalLink,
  Megaphone,
  Plus,
  Users,
  X,
  Clock,
  CreditCard,
  Loader2,
  CheckCircle2,
  Trash2,
  Sparkles,
} from "lucide-react";

const EVENT_CATEGORIES: ("All" | CampusEventCategory)[] = [
  "All",
  "Concert",
  "Student Party",
  "Technology Event",
  "Hackathon",
  "Career Fair",
  "Seminar",
  "Entrepreneurship",
  "Fashion Show",
];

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

type LiveCampusEventItem = CampusEventItem & {
  organizerId?: string | null;
  expiresAt?: string | null;
  paymentReference?: string | null;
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
  const pathname = usePathname();
  const [settings] = useState(() => socialStore.getSettings());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [billingEmail, setBillingEmail] = useState("");
  const [mainTab, setMainTab] = useState<"opportunities" | "events">(
    "opportunities"
  );
  const [pillarFilter, setPillarFilter] = useState<
    "all" | Exclude<PillarId, "entertainment">
  >("all");
  const [eventCat, setEventCat] = useState<"All" | CampusEventCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [savedOppIds, setSavedOppIds] = useState<string[]>(() =>
    socialStore.getSavedOppIds()
  );
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<OpportunityItem | null>(null);

  const [communityOpps, setCommunityOpps] = useState<LiveOpportunityItem[]>([]);
  const [liveEvents, setLiveEvents] = useState<LiveCampusEventItem[]>([]);
  const [fallbackEvents] = useState<CampusEventItem[]>(() =>
    socialStore.getEvents()
  );
  const [attendingIds, setAttendingIds] = useState<string[]>([]);

  const [statusBanner, setStatusBanner] = useState("");
  const [statusError, setStatusError] = useState("");

  // Post a Scholarship Modal (free for any signed-in user, auto-deletes after deadline)
  const [scholarshipModalOpen, setScholarshipModalOpen] = useState(false);
  const [schTitle, setSchTitle] = useState("");
  const [schCategory, setSchCategory] = useState(SCHOLARSHIP_CATEGORIES[0]);
  const [schSponsor, setSchSponsor] = useState("");
  const [schReward, setSchReward] = useState("");
  const [schLocation, setSchLocation] = useState(ALL_NIGERIA_CAMPUSES_VALUE);
  const [schDeadlineDate, setSchDeadlineDate] = useState(() =>
    getTomorrowIsoDate()
  );
  const [schExternalUrl, setSchExternalUrl] = useState("");
  const [schEligibility, setSchEligibility] = useState("");
  const [schSummary, setSchSummary] = useState("");
  const [schSubmitting, setSchSubmitting] = useState(false);
  const [schError, setSchError] = useState("");
  const [deletingOppId, setDeletingOppId] = useState("");

  // Paid Weekly Sponsored Campus Event Modal (₦5,000 one-time Paystack, auto-deletes after 7 days)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [evtTitle, setEvtTitle] = useState("");
  const [evtCategory, setEvtCategory] =
    useState<CampusEventCategory>("Hackathon");
  const [evtCampus, setEvtCampus] = useState(ALL_NIGERIA_CAMPUSES_VALUE);
  const [evtVenue, setEvtVenue] = useState("");
  const [evtDate, setEvtDate] = useState("");
  const [evtOrganizer, setEvtOrganizer] = useState("");
  const [evtTicketPrice, setEvtTicketPrice] = useState("Free RSVP");
  const [evtDescription, setEvtDescription] = useState("");
  const [evtRegUrl, setEvtRegUrl] = useState("");
  const [evtSubmitting, setEvtSubmitting] = useState(false);
  const [evtError, setEvtError] = useState("");

  const fetchLiveData = useCallback(async () => {
    try {
      const [oppsRes, evtsRes] = await Promise.all([
        fetch("/api/opportunities", { cache: "no-store" }),
        fetch("/api/events", { cache: "no-store" }),
      ]);
      if (oppsRes.ok) {
        const oppsJson: { opportunities?: LiveOpportunityItem[] } =
          await oppsRes.json();
        if (Array.isArray(oppsJson.opportunities)) {
          setCommunityOpps(oppsJson.opportunities);
        }
      }
      if (evtsRes.ok) {
        const evtsJson: { events?: LiveCampusEventItem[] } =
          await evtsRes.json();
        if (Array.isArray(evtsJson.events)) {
          setLiveEvents(evtsJson.events);
        }
      }
    } catch {
      // Keep local curated fallback quietly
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
            user?: { id?: string; email?: string | null };
            profile?: { email?: string | null; full_name?: string | null };
          } = await meRes.json();
          setCurrentUserId(meJson.user?.id || null);
          const resolvedEmail = meJson.user?.email || meJson.profile?.email || "";
          if (resolvedEmail) setBillingEmail(resolvedEmail);
          if (meJson.profile?.full_name) {
            setEvtOrganizer((prev) => prev || meJson.profile?.full_name || "");
          }
        }

        if (active && oppsRes.ok) {
          const oppsJson: { opportunities?: LiveOpportunityItem[] } =
            await oppsRes.json();
          if (Array.isArray(oppsJson.opportunities)) {
            setCommunityOpps(oppsJson.opportunities);
          }
        }

        if (active && evtsRes.ok) {
          const evtsJson: { events?: LiveCampusEventItem[] } =
            await evtsRes.json();
          if (Array.isArray(evtsJson.events)) {
            setLiveEvents(evtsJson.events);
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

  // Verify Paystack redirect callback for ₦5,000 Weekly Sponsored Campus Event Ad
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference");
    const purpose = params.get("purpose");
    if (!reference || purpose !== "sponsored_event") return;

    let active = true;
    const verifyEventPayment = async () => {
      try {
        const res = await fetch(
          `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error || "Unable to verify Sponsored Event payment."
          );
        }
        if (!active) return;
        setStatusBanner(
          data.message ||
            "Sponsored Campus Event Ad verified and live for 7 days!"
        );
        setMainTab("events");
        await fetchLiveData();
      } catch (err: unknown) {
        if (active) {
          setStatusError(
            err instanceof Error
              ? err.message
              : "Unable to verify Sponsored Event payment."
          );
        }
      } finally {
        if (active) {
          params.delete("reference");
          params.delete("payment");
          params.delete("purpose");
          const query = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${query ? `?${query}` : ""}`
          );
        }
      }
    };
    void verifyEventPayment();
    return () => {
      active = false;
    };
  }, [fetchLiveData]);

  const allOpportunities = useMemo<LiveOpportunityItem[]>(() => {
    const ids = new Set(communityOpps.map((o) => o.id));
    return [
      ...communityOpps,
      ...OPPORTUNITIES.filter((item) => !ids.has(item.id)),
    ];
  }, [communityOpps]);

  const allEvents = useMemo<LiveCampusEventItem[]>(() => {
    const liveIds = new Set(liveEvents.map((e) => e.id));
    return [
      ...liveEvents,
      ...fallbackEvents.filter((item) => !liveIds.has(item.id)),
    ];
  }, [liveEvents, fallbackEvents]);

  const toggleSaveOpp = (id: string) => {
    setSavedOppIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      socialStore.saveSavedOppIds(next);
      return next;
    });
  };

  const filteredOpps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allOpportunities.filter((opp) => {
      const matchesPillar =
        pillarFilter === "all" || opp.pillar === pillarFilter;
      const matchesQuery =
        !q ||
        opp.title.toLowerCase().includes(q) ||
        opp.summary.toLowerCase().includes(q) ||
        opp.reward.toLowerCase().includes(q) ||
        opp.sponsor.toLowerCase().includes(q) ||
        opp.location.toLowerCase().includes(q) ||
        opp.categoryLabel.toLowerCase().includes(q) ||
        opp.tags.some((t) => t.toLowerCase().includes(q));
      return matchesPillar && matchesQuery;
    });
  }, [allOpportunities, pillarFilter, searchQuery]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEvents.filter((evt) => {
      const matchesCat = eventCat === "All" || evt.category === eventCat;
      const matchesQuery =
        !q ||
        evt.title.toLowerCase().includes(q) ||
        evt.campus.toLowerCase().includes(q) ||
        evt.organizer.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [allEvents, eventCat, searchQuery]);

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
      setPillarFilter("education");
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

  const handlePayAndPublishEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (evtSubmitting) return;
    setEvtError("");
    setStatusBanner("");
    setStatusError("");

    if (!evtTitle.trim()) {
      setEvtError("Enter your campus event title.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
      setEvtError("Enter a valid billing email for your Paystack receipt.");
      return;
    }

    setEvtSubmitting(true);
    try {
      const safeCallback = /^\/(?:[a-z0-9_]{3,24}\/)?opportunities$/i.test(
        pathname || ""
      )
        ? pathname
        : "/opportunities";

      const res = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "sponsored_event",
          title: evtTitle.trim(),
          category: evtCategory,
          campus: evtCampus.trim() || ALL_NIGERIA_CAMPUSES_VALUE,
          venue: evtVenue.trim(),
          dateLabel: evtDate.trim() || "Upcoming",
          organizer: evtOrganizer.trim() || "Campus Organiser",
          ticketPrice: evtTicketPrice.trim() || "Free RSVP",
          description: evtDescription.trim(),
          registrationUrl: evtRegUrl.trim(),
          billingEmail: billingEmail.trim(),
          callbackPath: safeCallback,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        throw new Error(
          "Sign in to pay ₦5,000 and publish your Sponsored Event Ad."
        );
      }
      if (!res.ok || typeof data.authorization_url !== "string") {
        throw new Error(
          data.error || "Unable to initialize Paystack checkout."
        );
      }

      window.location.assign(data.authorization_url);
    } catch (err: unknown) {
      setEvtError(
        err instanceof Error
          ? err.message
          : "Unable to start Paystack checkout."
      );
      setEvtSubmitting(false);
    }
  };

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
              Opportunities &amp; Campus Events
            </h1>
            <p className="mt-1 text-xs text-neutral-500 sm:text-sm">
              Verified scholarships (auto-removed after deadline), internships,
              grants, and 7-day Sponsored Campus Events.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSchError("");
                setScholarshipModalOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a]"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Post Scholarship</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEvtError("");
                setEventModalOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800"
            >
              <Plus className="h-3.5 w-3.5 text-[#FCBC0C]" />
              <span>Promote Event · ₦5,000/wk</span>
            </button>
          </div>
        </div>

        {/* Status Alerts */}
        {statusBanner && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{statusBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner("")}
              className="rounded-full p-1 hover:bg-emerald-100"
              aria-label="Dismiss message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {statusError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
          >
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError("")}
              className="rounded-full p-1 hover:bg-rose-100"
              aria-label="Dismiss error"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Top Switcher + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-full rounded-full border border-neutral-200 bg-white p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setMainTab("opportunities")}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition sm:flex-initial sm:px-5 ${
                mainTab === "opportunities"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <GraduationCap className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Scholarships &amp; Jobs ({allOpportunities.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab("events")}
              className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition sm:flex-initial sm:px-5 ${
                mainTab === "events"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <Calendar className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Campus Events ({allEvents.length})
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
              className="w-full rounded-full border border-neutral-300 bg-white py-2 pl-10 pr-4 text-xs outline-none focus:border-neutral-950"
            />
          </div>
        </div>

        {/* TAB 1: SCHOLARSHIPS & OPPORTUNITIES */}
        {mainTab === "opportunities" && (
          <div className="space-y-5">
            {/* Helpful Banner Explaining Scholarship Posting + Auto-Deletion */}
            <div className="flex flex-col justify-between gap-3 rounded-3xl border border-amber-200 bg-amber-50/75 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-neutral-950 sm:text-sm">
                    Know a scholarship? Share it with students across Nigeria.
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
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] hover:bg-neutral-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Post a Scholarship</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: "All Opportunities" },
                  { id: "education", label: "🎓 Scholarships & Fellowships" },
                  { id: "careers", label: "💼 Internships & Remote Jobs" },
                  { id: "earnings", label: "💰 Grants & Competitions" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPillarFilter(tab.id)}
                  className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    pillarFilter === tab.id
                      ? "bg-[#FCBC0C] text-neutral-950"
                      : "border border-neutral-200 bg-white text-neutral-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredOpps.map((opp) => {
                const isSaved = savedOppIds.includes(opp.id);
                const isOwner = Boolean(
                  currentUserId && opp.posterId && opp.posterId === currentUserId
                );
                const daysLeft = formatDaysLeft(opp.deadlineAt);
                return (
                  <div
                    key={opp.id}
                    className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs transition hover:border-[#E5A00D]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-2xl">
                          {opp.emoji}
                        </span>
                        <div className="flex items-center gap-1.5">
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
                            aria-label="Save opportunity"
                            className="cursor-pointer rounded-full border border-neutral-200 p-2 text-neutral-500 hover:text-neutral-950"
                          >
                            <Bookmark
                              className={`h-4 w-4 ${
                                isSaved ? "fill-[#E5A00D] text-[#E5A00D]" : ""
                              }`}
                            />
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
                            Verified Source
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-extrabold text-[#A36D00]">
                            Community Shared
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2.5 text-base font-extrabold text-neutral-950">
                        {opp.title}
                      </h2>
                      <p className="mt-0.5 text-[11px] font-bold text-neutral-500">
                        {opp.sponsor} · {opp.location}
                      </p>
                      <p className="mt-1.5 inline-block rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-800">
                        {opp.reward}
                      </p>
                      <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-neutral-600">
                        {opp.summary}
                      </p>
                      <p className="mt-2 text-[11px] font-semibold text-neutral-500">
                        Eligibility: {opp.eligibility[0]}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-neutral-100 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-neutral-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-[#E5A00D]" />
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
                            className="inline-flex items-center gap-1 font-bold text-[#C68400] hover:underline"
                          >
                            <span>Apply Link</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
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

        {/* TAB 2: CAMPUS EVENTS (₦5,000 WEEKLY SPONSORED EVENT ADS) */}
        {mainTab === "events" && (
          <div className="space-y-5">
            <div className="flex flex-col justify-between gap-3 rounded-3xl border border-amber-200 bg-amber-50/75 p-4 sm:flex-row sm:items-center sm:px-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C]">
                  <Megaphone className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-neutral-950 sm:text-sm">
                    Promote Your Campus Event — ₦5,000 Weekly Sponsored Ad
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
                    One-time Paystack payment of ₦5,000 promotes your event for
                    7 days across Jomvera campuses. Once 7 days pass, the event
                    ad is automatically deleted.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEvtError("");
                  setEventModalOpen(true);
                }}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 hover:bg-[#eab00a]"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Promote Event · ₦5,000</span>
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEventCat(cat)}
                  className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    eventCat === cat
                      ? "bg-neutral-950 text-white"
                      : "border border-neutral-200 bg-white text-neutral-700"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((evt) => {
                const isGoing = attendingIds.includes(evt.id);
                const eventDaysLeft = formatDaysLeft(evt.expiresAt);
                return (
                  <div
                    key={evt.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-3xl border bg-white shadow-2xs ${
                      evt.isSponsored
                        ? "jomvera-sponsored-post border-amber-300"
                        : "border-neutral-200"
                    }`}
                  >
                    <div>
                      <div className="relative h-36 w-full bg-neutral-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={evt.imageUrl}
                          alt={evt.title}
                          className="h-full w-full object-cover opacity-85"
                        />
                        {evt.isSponsored && (
                          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase text-neutral-950">
                            <Megaphone className="h-3 w-3" />
                            Sponsored
                          </span>
                        )}
                        <span className="absolute right-3 top-3 rounded-full bg-neutral-950/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {evt.emoji} {evt.category}
                        </span>
                      </div>

                      <div className="p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-[11px] font-extrabold text-[#C68400]">
                            {evt.dateLabel} · {evt.campus}
                          </p>
                          {eventDaysLeft && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-[#A36D00]">
                              <Clock className="h-3 w-3" />
                              {eventDaysLeft}
                            </span>
                          )}
                        </div>
                        <h2 className="mt-1 text-base font-extrabold text-neutral-950">
                          {evt.title}
                        </h2>
                        <p className="mt-2 line-clamp-2 text-xs text-neutral-600">
                          {evt.description}
                        </p>

                        <div className="mt-3 space-y-1 text-[11px] text-neutral-500">
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                            <span>{evt.venue}</span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                            <span>
                              {evt.attendeesCount + (isGoing ? 1 : 0)} attending
                              · {evt.ticketPrice}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t border-neutral-100 p-4">
                      <button
                        type="button"
                        onClick={() =>
                          setAttendingIds((prev) =>
                            prev.includes(evt.id)
                              ? prev.filter((id) => id !== evt.id)
                              : [...prev, evt.id]
                          )
                        }
                        className={`flex-1 cursor-pointer rounded-xl py-2.5 text-xs font-extrabold transition ${
                          isGoing
                            ? "bg-emerald-600 text-white"
                            : "bg-neutral-950 text-white hover:bg-neutral-800"
                        }`}
                      >
                        {isGoing ? "RSVP Confirmed ✓" : "RSVP / Attend"}
                      </button>
                      {evt.registrationUrl && (
                        <a
                          href={evt.registrationUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2.5 text-xs font-extrabold text-neutral-900 hover:border-neutral-950"
                        >
                          <span>Link</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* POST A SCHOLARSHIP MODAL (AUTO-DELETES AFTER DEADLINE DATE) */}
      {scholarshipModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-xs"
          onClick={() => !schSubmitting && setScholarshipModalOpen(false)}
        >
          <form
            onSubmit={handlePublishScholarship}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl space-y-3.5 sm:p-6"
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
                  min={getTomorrowIsoDate()}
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

      {/* PUBLISH / PROMOTE CAMPUS EVENT MODAL (PAID ₦5,000 WEEKLY SPONSORED AD VIA PAYSTACK) */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-xs"
          onClick={() => !evtSubmitting && setEventModalOpen(false)}
        >
          <form
            onSubmit={handlePayAndPublishEvent}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl space-y-3.5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                  <Megaphone className="h-3 w-3" />
                  <span>Sponsored Event Ad · ₦5,000 / 7 Days</span>
                </span>
                <h3 className="mt-1.5 text-base font-extrabold text-neutral-950 sm:text-lg">
                  Publish &amp; Promote Campus Event
                </h3>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  One-time weekly Paystack payment of <strong>₦5,000</strong>.
                  Your event ad runs for 7 days and is automatically deleted
                  once it reaches 7 days.
                </p>
              </div>
              <button
                type="button"
                disabled={evtSubmitting}
                onClick={() => setEventModalOpen(false)}
                className="cursor-pointer rounded-full bg-neutral-100 p-1.5 text-neutral-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {evtError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800"
              >
                {evtError}
              </p>
            )}

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-neutral-700">
                Event Title *
              </span>
              <input
                type="text"
                required
                value={evtTitle}
                onChange={(e) => setEvtTitle(e.target.value)}
                placeholder="e.g. FUTA TechFest & Startup Pitch 2026"
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Event Category
                </span>
                <select
                  value={evtCategory}
                  onChange={(e) =>
                    setEvtCategory(e.target.value as CampusEventCategory)
                  }
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs font-bold outline-none focus:border-neutral-950 focus:bg-white"
                >
                  {EVENT_CATEGORIES.filter((c) => c !== "All").map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Target Campus (Select or Write)
                </span>
                <input
                  type="text"
                  list="nigeria-event-campuses"
                  value={evtCampus}
                  onChange={(e) => setEvtCampus(e.target.value)}
                  placeholder="e.g. FUTA, UNILAG, or All Campuses in Nigeria"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
                <datalist id="nigeria-event-campuses">
                  {SPONSORED_AD_CAMPUSES.map((c) => (
                    <option key={c.code} value={c.code} />
                  ))}
                </datalist>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Date &amp; Time *
                </span>
                <input
                  type="text"
                  required
                  value={evtDate}
                  onChange={(e) => setEvtDate(e.target.value)}
                  placeholder="e.g. Sat, Dec 20 · 4:00 PM"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Organiser Name *
                </span>
                <input
                  type="text"
                  required
                  value={evtOrganizer}
                  onChange={(e) => setEvtOrganizer(e.target.value)}
                  placeholder="e.g. GDG Campus FUTA"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Venue / Location *
                </span>
                <input
                  type="text"
                  required
                  value={evtVenue}
                  onChange={(e) => setEvtVenue(e.target.value)}
                  placeholder="e.g. Main Auditorium, FUTA"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Ticket Price / Entry
                </span>
                <input
                  type="text"
                  value={evtTicketPrice}
                  onChange={(e) => setEvtTicketPrice(e.target.value)}
                  placeholder="e.g. Free RSVP or ₦2,000"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs font-bold text-neutral-700">
                Event Description *
              </span>
              <textarea
                rows={2}
                required
                value={evtDescription}
                onChange={(e) => setEvtDescription(e.target.value)}
                placeholder="Tell students what to expect, speakers, performances, or giveaways..."
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs outline-none focus:border-neutral-950 focus:bg-white"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  RSVP / Ticket Link (Optional)
                </span>
                <input
                  type="url"
                  value={evtRegUrl}
                  onChange={(e) => setEvtRegUrl(e.target.value)}
                  placeholder="https://tickets.your-event.com"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-neutral-700">
                  Billing Email for Paystack Receipt *
                </span>
                <input
                  type="email"
                  required
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between font-extrabold text-neutral-950">
                <span>Weekly Sponsored Event Ad (One-Time)</span>
                <span className="text-base font-black">₦5,000</span>
              </div>
              <p className="text-[11px] font-semibold text-amber-900">
                Runs for 7 days across campuses with a visible Sponsored label.
                Automatically deleted once 7 days elapse.
              </p>
            </div>

            <button
              type="submit"
              disabled={evtSubmitting}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] py-3 text-xs font-black text-neutral-950 shadow-xs transition hover:bg-[#eab00a] disabled:opacity-60"
            >
              {evtSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Opening Paystack Checkout...</span>
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  <span>Pay ₦5,000 &amp; Publish 7-Day Event Ad</span>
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
