"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import type { CampusEventCategory, CampusEventItem } from "@/lib/jomvera-businesses";
import { socialStore } from "@/lib/jomvera-store";
import {
  ALL_NIGERIA_CAMPUSES_VALUE,
  SPONSORED_AD_CAMPUSES,
  SPONSORED_EVENT_TIER_IDS,
  SPONSORED_EVENT_TIERS,
  type SponsoredEventTierId,
} from "@/types/database";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  Megaphone,
  Search,
  Users,
  X,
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

export type LiveCampusEventItem = CampusEventItem & {
  organizerId?: string | null;
  expiresAt?: string | null;
  paymentReference?: string | null;
};

interface CampusEventsSectionProps {
  callbackPath?: string;
  searchQuery?: string;
  campusFilter?: string;
  showSearchInput?: boolean;
  openModalSignal?: number;
  onEventsCountChange?: (count: number) => void;
}

function formatDaysLeft(iso?: string | null): string | null {
  if (!iso) return null;
  const diffMs = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(diffMs) || diffMs <= 0) return "Expiring soon";
  const hours = Math.ceil(diffMs / (1000 * 60 * 60));
  if (hours < 24) return `${hours}h left`;
  const days = Math.ceil(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} left`;
}

function CampusEventsSectionInner({
  callbackPath = "/discover",
  searchQuery: externalSearchQuery,
  campusFilter = "all",
  showSearchInput = true,
  openModalSignal = 0,
  onEventsCountChange,
}: CampusEventsSectionProps) {
  const pathname = usePathname();
  const [billingEmail, setBillingEmail] = useState("");
  const [eventCat, setEventCat] = useState<"All" | CampusEventCategory>("All");
  const [internalSearchQuery, setInternalSearchQuery] = useState("");
  const activeSearchQuery =
    typeof externalSearchQuery === "string"
      ? externalSearchQuery
      : internalSearchQuery;

  const [liveEvents, setLiveEvents] = useState<LiveCampusEventItem[]>([]);
  const [fallbackEvents] = useState<CampusEventItem[]>(() =>
    socialStore.getEvents()
  );
  const [attendingIds, setAttendingIds] = useState<string[]>([]);

  const [statusBanner, setStatusBanner] = useState("");
  const [statusError, setStatusError] = useState("");

  // Paid Sponsored Campus Event Modal (₦50,000 – ₦500,000 by budget & large reserved seats via Paystack)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventTierId, setEventTierId] =
    useState<SponsoredEventTierId>("EVENT_50K");
  const selectedEventTier = SPONSORED_EVENT_TIERS[eventTierId];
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

  const lastModalSignalRef = useRef(0);

  useEffect(() => {
    if (openModalSignal <= 0 || openModalSignal === lastModalSignalRef.current) {
      return;
    }
    lastModalSignalRef.current = openModalSignal;
    const timer = window.setTimeout(() => {
      setEvtError("");
      setEventModalOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [openModalSignal]);

  const fetchLiveEvents = useCallback(async () => {
    try {
      const evtsRes = await fetch("/api/events", { cache: "no-store" });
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
        const [meRes, evtsRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/events", { cache: "no-store" }),
        ]);

        if (active && meRes.ok) {
          const meJson: {
            user?: { id?: string; email?: string | null };
            profile?: { email?: string | null; full_name?: string | null };
          } = await meRes.json();
          const resolvedEmail = meJson.user?.email || meJson.profile?.email || "";
          if (resolvedEmail) setBillingEmail(resolvedEmail);
          if (meJson.profile?.full_name) {
            setEvtOrganizer((prev) => prev || meJson.profile?.full_name || "");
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

  // Verify Paystack redirect callback for Sponsored Campus Event (₦50,000 – ₦500,000)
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
        await fetchLiveEvents();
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
  }, [fetchLiveEvents]);

  const allEvents = useMemo<LiveCampusEventItem[]>(() => {
    const liveIds = new Set(liveEvents.map((e) => e.id));
    return [
      ...liveEvents,
      ...fallbackEvents.filter((item) => !liveIds.has(item.id)),
    ];
  }, [liveEvents, fallbackEvents]);

  useEffect(() => {
    onEventsCountChange?.(allEvents.length);
  }, [allEvents.length, onEventsCountChange]);

  const filteredEvents = useMemo(() => {
    const q = activeSearchQuery.trim().toLowerCase();
    return allEvents.filter((evt) => {
      const matchesCat = eventCat === "All" || evt.category === eventCat;
      const evtCampusLower = (evt.campus || "").toLowerCase();
      const matchesCampus =
        !campusFilter ||
        campusFilter === "all" ||
        evtCampusLower.includes("all campuses") ||
        evtCampusLower.includes(campusFilter.toLowerCase());
      const matchesQuery =
        !q ||
        evt.title.toLowerCase().includes(q) ||
        evt.campus.toLowerCase().includes(q) ||
        evt.organizer.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        evt.description.toLowerCase().includes(q);
      return matchesCat && matchesCampus && matchesQuery;
    });
  }, [allEvents, eventCat, campusFilter, activeSearchQuery]);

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
      const safeCallback = /^\/(?:[a-z0-9_]{3,24}\/)?(?:discover|opportunities)$/i.test(
        pathname || ""
      )
        ? pathname!
        : callbackPath;

      const res = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "sponsored_event",
          eventTierId,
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
          `Sign in to pay ₦${selectedEventTier.amount.toLocaleString()} and publish your Sponsored Event (${selectedEventTier.reservedSeatsLabel}).`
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
    <div className="space-y-4 sm:space-y-5">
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
            className="shrink-0 cursor-pointer rounded-full p-1 hover:bg-emerald-100"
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
            className="shrink-0 cursor-pointer rounded-full p-1 hover:bg-rose-100"
            aria-label="Dismiss error"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Promote Event Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-3xl border border-amber-200 bg-amber-50/75 p-4 sm:flex-row sm:items-center sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C]">
            <Megaphone className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-neutral-950 sm:text-sm">
              Promote Your Campus Event — ₦50,000 to ₦500,000
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
              Choose your campaign budget and large reserved audience seats via
              Paystack (7 to 30 days across Jomvera campuses).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setEvtError("");
            setEventModalOpen(true);
          }}
          className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a] sm:w-auto sm:py-2"
        >
          <CreditCard className="h-3.5 w-3.5" />
          <span>Promote Event · ₦50k–₦500k</span>
        </button>
      </div>

      {/* Optional Search Input (shown on Discover page) */}
      {showSearchInput && (
        <div className="relative w-full">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={internalSearchQuery}
            onChange={(e) => setInternalSearchQuery(e.target.value)}
            placeholder="Search campus events, concerts, hackathons, campuses..."
            className="w-full rounded-full border border-neutral-300 bg-white py-2.5 pl-11 pr-4 text-xs sm:text-sm outline-none focus:border-neutral-950"
          />
        </div>
      )}

      {/* Horizontal-Scrollable Category Pills */}
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1.5 sm:flex-wrap sm:overflow-visible">
        {EVENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setEventCat(cat)}
            className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition sm:px-4 ${
              eventCat === cat
                ? "bg-neutral-950 text-white"
                : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Responsive Events Grid */}
      {filteredEvents.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 text-center sm:p-12">
          <p className="text-sm font-extrabold text-neutral-950">
            No matching campus events found
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Try clearing your search filter or be the first to promote an
            upcoming campus event (₦50,000 – ₦500,000 depending on budget &amp;
            reserved audience seats).
          </p>
          <button
            type="button"
            onClick={() => {
              setEvtError("");
              setEventModalOpen(true);
            }}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 hover:bg-[#eab00a]"
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Promote Event · From ₦50,000</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-5">
          {filteredEvents.map((evt) => {
            const isGoing = attendingIds.includes(evt.id);
            const eventDaysLeft = formatDaysLeft(evt.expiresAt);
            return (
              <div
                key={evt.id}
                className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-3xl border bg-white shadow-2xs ${
                  evt.isSponsored
                    ? "jomvera-sponsored-post border-amber-300"
                    : "border-neutral-200"
                }`}
              >
                <div className="min-w-0">
                  <div className="relative h-40 w-full bg-neutral-900 sm:h-36">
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
                    <span className="absolute right-3 top-3 max-w-[60%] truncate rounded-full bg-neutral-950/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {evt.emoji} {evt.category}
                    </span>
                  </div>

                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="min-w-0 break-words text-[11px] font-extrabold text-[#C68400]">
                        {evt.dateLabel} · {evt.campus}
                      </p>
                      {eventDaysLeft && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-[#A36D00]">
                          <Clock className="h-3 w-3" />
                          {eventDaysLeft}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 break-words text-base font-extrabold text-neutral-950">
                      {evt.title}
                    </h2>
                    <p className="mt-2 line-clamp-2 text-xs text-neutral-600">
                      {evt.description}
                    </p>

                    <div className="mt-3 space-y-1 text-[11px] text-neutral-500">
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        <span className="min-w-0 break-words">{evt.venue}</span>
                      </p>
                      <p className="flex items-start gap-1.5">
                        <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-400" />
                        <span className="min-w-0 break-words">
                          {evt.attendeesCount + (isGoing ? 1 : 0)} attending ·{" "}
                          {evt.ticketPrice}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 p-3.5 sm:p-4">
                  <button
                    type="button"
                    onClick={() =>
                      setAttendingIds((prev) =>
                        prev.includes(evt.id)
                          ? prev.filter((id) => id !== evt.id)
                          : [...prev, evt.id]
                      )
                    }
                    className={`flex-1 cursor-pointer rounded-xl px-3 py-2.5 text-xs font-extrabold transition ${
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
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2.5 text-xs font-extrabold text-neutral-900 hover:border-neutral-950"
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
      )}

      {/* PUBLISH / PROMOTE CAMPUS EVENT MODAL (₦50,000 – ₦500,000 BY BUDGET & RESERVED SEATS) */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => !evtSubmitting && setEventModalOpen(false)}
        >
          <form
            onSubmit={handlePayAndPublishEvent}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl space-y-3.5 sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                  <Megaphone className="h-3 w-3" />
                  <span>Sponsored Event · ₦50,000 – ₦500,000</span>
                </span>
                <h3 className="mt-1.5 text-base font-extrabold text-neutral-950 sm:text-lg">
                  Publish &amp; Promote Campus Event
                </h3>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Select your budget tier below based on campaign duration and
                  large reserved audience seats.
                </p>
              </div>
              <button
                type="button"
                disabled={evtSubmitting}
                onClick={() => setEventModalOpen(false)}
                aria-label="Close promote event modal"
                className="shrink-0 cursor-pointer rounded-full bg-neutral-100 p-1.5 text-neutral-500"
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

            {/* Event Budget & Reserved Audience Seats Selector */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-neutral-900">
                Select Budget &amp; Reserved Audience Seats *
              </span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SPONSORED_EVENT_TIER_IDS.map((tid) => {
                  const tier = SPONSORED_EVENT_TIERS[tid];
                  const active = eventTierId === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => setEventTierId(tid)}
                      className={`cursor-pointer rounded-2xl border p-3 text-left transition ${
                        active
                          ? "border-[#FCBC0C] bg-amber-50 ring-1 ring-[#FCBC0C]"
                          : "border-neutral-200 bg-[#FAFAF8] hover:border-neutral-400"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-neutral-950">
                          {tier.label}
                        </span>
                        <span className="text-sm font-black text-[#A36D00]">
                          ₦{tier.amount.toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-[10.5px] font-bold text-neutral-700">
                        {tier.reservedSeatsLabel} · {tier.durationDays} days
                      </p>
                      <p className="mt-0.5 text-[10px] leading-snug text-neutral-500">
                        {tier.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs space-y-1">
              <div className="flex items-center justify-between gap-2 font-extrabold text-neutral-950">
                <span>
                  {selectedEventTier.label} ({selectedEventTier.durationDays} days)
                </span>
                <span className="shrink-0 text-base font-black">
                  ₦{selectedEventTier.amount.toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-amber-900">
                {selectedEventTier.reservedSeatsLabel} · Visible Sponsored label
                across Jomvera campuses.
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
                  <span>
                    Pay ₦{selectedEventTier.amount.toLocaleString()} &amp; Publish{" "}
                    {selectedEventTier.durationDays}-Day Event
                  </span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function CampusEventsSection(props: CampusEventsSectionProps) {
  return (
    <Suspense fallback={null}>
      <CampusEventsSectionInner {...props} />
    </Suspense>
  );
}
