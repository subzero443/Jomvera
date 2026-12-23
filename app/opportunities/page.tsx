"use client";

import React, { useEffect, useState } from "react";
import AppShell from "@/components/jomvera/AppShell";
import CampusEventsSection from "@/components/jomvera/CampusEventsSection";
import JomveraAiOpportunityPanel from "@/components/jomvera/JomveraAiOpportunityPanel";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import { type OpportunityItem } from "@/lib/jomvera-data";
import { type ApplicationTrackStatus } from "@/lib/opportunities/ai-matcher";
import { socialStore } from "@/lib/jomvera-store";
import { Search, Calendar, Plus, Sparkles } from "lucide-react";

export default function OpportunitiesAndEventsPage() {
  const [settings] = useState(() => socialStore.getSettings());
  const [mainTab, setMainTab] = useState<"ai" | "events">("ai");
  const [eventsCount, setEventsCount] = useState(
    () => socialStore.getEvents().length
  );
  const [eventModalSignal, setEventModalSignal] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

  const [savedOppIds, setSavedOppIds] = useState<string[]>(() =>
    socialStore.getSavedOppIds()
  );
  const [oppStatuses, setOppStatuses] = useState<
    Record<string, ApplicationTrackStatus>
  >(() => socialStore.getOppStatuses());
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<OpportunityItem | null>(null);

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
    const loadEventsCount = async () => {
      try {
        const evtsRes = await fetch("/api/events", { cache: "no-store" });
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
    void loadEventsCount();
    return () => {
      active = false;
    };
  }, []);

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
    setMainTab("ai");
    window.setTimeout(() => {
      document
        .getElementById("jomvera-ai")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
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

        {/* Top Switcher */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid w-full grid-cols-2 rounded-full border border-neutral-200 bg-white p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setMainTab("ai")}
              className={`inline-flex min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-extrabold transition sm:flex-initial sm:px-5 sm:text-xs ${
                mainTab === "ai"
                  ? "bg-neutral-950 text-white"
                  : "text-neutral-600"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Jomvera AI</span>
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
              <span className="truncate">Campus Events ({eventsCount})</span>
            </button>
          </div>

          {mainTab === "events" && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campus events..."
                className="w-full rounded-full border border-neutral-300 bg-white py-2.5 pl-10 pr-4 text-xs outline-none focus:border-neutral-950 sm:py-2"
              />
            </div>
          )}
        </div>

        {/* TAB 1: PILLAR 1 — JOMVERA AI */}
        {mainTab === "ai" && (
          <JomveraAiOpportunityPanel
            savedOppIds={savedOppIds}
            oppStatuses={oppStatuses}
            onToggleSave={toggleSaveOpp}
            onUpdateStatus={handleUpdateOppStatus}
            onSelectOpportunity={setSelectedOpportunity}
          />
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

      <OpportunityModal
        opportunity={selectedOpportunity}
        onClose={() => setSelectedOpportunity(null)}
      />
    </AppShell>
  );
}
