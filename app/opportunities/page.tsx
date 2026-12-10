"use client";

import React, { useMemo, useState } from "react";
import AppShell from "@/components/jomvera/AppShell";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import { OPPORTUNITIES, OpportunityItem, PillarId } from "@/lib/jomvera-data";
import { CampusEventCategory, CampusEventItem } from "@/lib/jomvera-businesses";
import { socialStore } from "@/lib/jomvera-store";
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

export default function OpportunitiesAndEventsPage() {
  const [settings] = useState(() => socialStore.getSettings());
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

  const [events, setEvents] = useState<CampusEventItem[]>(() =>
    socialStore.getEvents()
  );
  const [attendingIds, setAttendingIds] = useState<string[]>([]);

  // Promote / Create Event Modal
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [evtTitle, setEvtTitle] = useState("");
  const [evtCategory, setEvtCategory] =
    useState<CampusEventCategory>("Hackathon");
  const [evtCampus, setEvtCampus] = useState("UNILAG");
  const [evtVenue, setEvtVenue] = useState("");
  const [evtDate, setEvtDate] = useState("");
  const [evtOrganizer, setEvtOrganizer] = useState("");
  const [evtPromoted, setEvtPromoted] = useState(true);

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
    return OPPORTUNITIES.filter((opp) => {
      const matchesPillar =
        pillarFilter === "all" || opp.pillar === pillarFilter;
      const matchesQuery =
        !q ||
        opp.title.toLowerCase().includes(q) ||
        opp.summary.toLowerCase().includes(q) ||
        opp.reward.toLowerCase().includes(q) ||
        opp.categoryLabel.toLowerCase().includes(q) ||
        opp.tags.some((t) => t.toLowerCase().includes(q));
      return matchesPillar && matchesQuery;
    });
  }, [pillarFilter, searchQuery]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      const matchesCat = eventCat === "All" || evt.category === eventCat;
      const matchesQuery =
        !q ||
        evt.title.toLowerCase().includes(q) ||
        evt.campus.toLowerCase().includes(q) ||
        evt.organizer.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [events, eventCat, searchQuery]);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;

    const newEvt: CampusEventItem = {
      id: `evt-${Date.now()}`,
      title: evtTitle.trim(),
      category: evtCategory,
      emoji: "🎉",
      organizer: evtOrganizer.trim() || "Campus Organiser",
      campus: evtCampus,
      venue: evtVenue.trim() || `${evtCampus} Main Auditorium`,
      dateLabel: evtDate.trim() || "Upcoming · 4:00 PM",
      ticketPrice: "Free RSVP",
      description:
        "Submitted by campus event organiser via Jomvera Events & Advertising.",
      imageUrl:
        "https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1000&q=80",
      registrationUrl: "https://jomvera.com/events",
      isSponsored: evtPromoted,
      attendeesCount: 1,
    };

    const next = [newEvt, ...events];
    setEvents(next);
    socialStore.saveEvents(next);
    setEvtTitle("");
    setEventModalOpen(false);
    setMainTab("events");
  };

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
              Opportunities &amp; Campus Events
            </h1>
            <p className="mt-1 text-xs text-neutral-500 sm:text-sm">
              Verified scholarships, grants, internships, fellowships, and
              upcoming campus concerts, hackathons &amp; career fairs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEventModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white hover:bg-neutral-800"
          >
            <Plus className="h-3.5 w-3.5 text-[#FCBC0C]" />
            <span>Publish / Promote Event</span>
          </button>
        </div>

        {/* Top Switcher + Search */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setMainTab("opportunities")}
              className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-extrabold transition ${
                mainTab === "opportunities"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <GraduationCap className="h-4 w-4" />
              <span>Scholarships &amp; Jobs ({OPPORTUNITIES.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab("events")}
              className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-extrabold transition ${
                mainTab === "events"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <Calendar className="h-4 w-4" />
              <span>Campus Events ({events.length})</span>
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
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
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
                        <button
                          type="button"
                          onClick={() => toggleSaveOpp(opp.id)}
                          aria-label="Save opportunity"
                          className="rounded-full border border-neutral-200 p-2 text-neutral-500 hover:text-neutral-950"
                        >
                          <Bookmark
                            className={`h-4 w-4 ${
                              isSaved ? "fill-[#E5A00D] text-[#E5A00D]" : ""
                            }`}
                          />
                        </button>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-bold text-neutral-700">
                          {opp.categoryLabel}
                        </span>
                        {opp.verifiedSource && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                            <ShieldCheck className="h-3 w-3" />
                            Verified Source
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2.5 text-base font-extrabold text-neutral-950">
                        {opp.title}
                      </h2>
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
                      <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500">
                        <span>{opp.deadline}</span>
                        {opp.sourceUrl && (
                          <a
                            href={opp.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#C68400] hover:underline"
                          >
                            <span>Original Source</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOpportunity(opp)}
                        className="w-full rounded-xl bg-neutral-950 py-2.5 text-xs font-bold text-white hover:bg-neutral-800"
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

        {/* TAB 2: CAMPUS EVENTS */}
        {mainTab === "events" && (
          <div className="space-y-5">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setEventCat(cat)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold transition ${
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
                return (
                  <div
                    key={evt.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-3xl border bg-white shadow-2xs ${
                      evt.isSponsored
                        ? "border-amber-300"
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
                          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-neutral-950">
                            <Megaphone className="h-3 w-3" />
                            Sponsored Event
                          </span>
                        )}
                        <span className="absolute right-3 top-3 rounded-full bg-neutral-950/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {evt.emoji} {evt.category}
                        </span>
                      </div>

                      <div className="p-5">
                        <p className="text-[11px] font-extrabold text-[#C68400]">
                          {evt.dateLabel} · {evt.campus}
                        </p>
                        <h2 className="mt-1 text-base font-extrabold text-neutral-950">
                          {evt.title}
                        </h2>
                        <p className="mt-2 line-clamp-2 text-xs text-neutral-600">
                          {evt.description}
                        </p>

                        <div className="mt-3 space-y-1 text-[11px] text-neutral-500">
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 text-neutral-400" />
                            <span>{evt.venue}</span>
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-neutral-400" />
                            <span>
                              {evt.attendeesCount + (isGoing ? 1 : 0)} attending
                              · {evt.ticketPrice}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-neutral-100 p-4">
                      <button
                        type="button"
                        onClick={() =>
                          setAttendingIds((prev) =>
                            prev.includes(evt.id)
                              ? prev.filter((id) => id !== evt.id)
                              : [...prev, evt.id]
                          )
                        }
                        className={`w-full rounded-xl py-2.5 text-xs font-extrabold transition ${
                          isGoing
                            ? "bg-emerald-600 text-white"
                            : "bg-neutral-950 text-white hover:bg-neutral-800"
                        }`}
                      >
                        {isGoing ? "RSVP Confirmed ✓" : "RSVP / Attend Event"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Publish / Promote Event Modal */}
      {eventModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
          onClick={() => setEventModalOpen(false)}
        >
          <form
            onSubmit={handleCreateEvent}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-neutral-950">
                Publish or Promote Campus Event
              </h3>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="rounded-full bg-neutral-100 p-1.5 text-neutral-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={evtTitle}
              onChange={(e) => setEvtTitle(e.target.value)}
              placeholder="Event Title"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={evtCategory}
                onChange={(e) =>
                  setEvtCategory(e.target.value as CampusEventCategory)
                }
                className="rounded-xl border border-neutral-200 px-3 py-2.5 text-xs font-bold"
              >
                {EVENT_CATEGORIES.filter((c) => c !== "All").map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={evtCampus}
                onChange={(e) => setEvtCampus(e.target.value)}
                placeholder="University (e.g. UNILAG)"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={evtDate}
                onChange={(e) => setEvtDate(e.target.value)}
                placeholder="Date & Time"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs"
              />
              <input
                type="text"
                value={evtOrganizer}
                onChange={(e) => setEvtOrganizer(e.target.value)}
                placeholder="Organiser Name"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs"
              />
            </div>

            <input
              type="text"
              value={evtVenue}
              onChange={(e) => setEvtVenue(e.target.value)}
              placeholder="Venue / Location"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs"
            />

            <label className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
              <span>Promote as Sponsored Event Ad</span>
              <input
                type="checkbox"
                checked={evtPromoted}
                onChange={(e) => setEvtPromoted(e.target.checked)}
              />
            </label>

            <button
              type="submit"
              className="w-full rounded-full bg-[#FCBC0C] py-3 text-xs font-extrabold text-neutral-950"
            >
              Publish Event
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
