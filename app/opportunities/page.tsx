"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import JomveraAiOpportunityPanel from "@/components/jomvera/JomveraAiOpportunityPanel";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import { type OpportunityItem } from "@/lib/jomvera-data";
import { type ApplicationTrackStatus } from "@/lib/opportunities/ai-matcher";
import { socialStore } from "@/lib/jomvera-store";
import { Sparkles } from "lucide-react";

export default function OpportunitiesPage() {
  const router = useRouter();
  const [settings] = useState(() => socialStore.getSettings());

  const [savedOppIds, setSavedOppIds] = useState<string[]>(() =>
    socialStore.getSavedOppIds()
  );
  const [oppStatuses, setOppStatuses] = useState<
    Record<string, ApplicationTrackStatus>
  >(() => socialStore.getOppStatuses());
  const [selectedOpportunity, setSelectedOpportunity] =
    useState<OpportunityItem | null>(null);

  // Redirect legacy ?view=events / ?purpose=sponsored_event links to Discover
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (
      params.get("purpose") === "sponsored_event" ||
      params.get("view") === "events"
    ) {
      params.set("view", "events");
      router.replace(`/discover?${params.toString()}`);
    }
  }, [router]);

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

  const scrollToJomveraAi = () => {
    document
      .getElementById("jomvera-ai")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
              fellowships, internships, startup programmes &amp; competitions.
            </p>
          </div>

          <button
            type="button"
            onClick={scrollToJomveraAi}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800 sm:w-auto sm:py-2"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Jomvera AI Matcher</span>
          </button>
        </div>

        {/* Pillar 1 — Jomvera AI */}
        <JomveraAiOpportunityPanel
          savedOppIds={savedOppIds}
          oppStatuses={oppStatuses}
          onToggleSave={toggleSaveOpp}
          onUpdateStatus={handleUpdateOppStatus}
          onSelectOpportunity={setSelectedOpportunity}
        />
      </div>

      <OpportunityModal
        opportunity={selectedOpportunity}
        onClose={() => setSelectedOpportunity(null)}
      />
    </AppShell>
  );
}
