"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import JomveraAiOpportunityPanel from "@/components/jomvera/JomveraAiOpportunityPanel";
import AiStudentProfileTab from "@/components/jomvera/AiStudentProfileTab";
import AiScholarshipDiscoverTab from "@/components/jomvera/AiScholarshipDiscoverTab";
import AiApplicationsTrackerTab from "@/components/jomvera/AiApplicationsTrackerTab";
import AiDocumentVaultTab from "@/components/jomvera/AiDocumentVaultTab";
import JomveraAiPricingCards from "@/components/jomvera/JomveraAiPricingCards";
import AiMockInterviewModal from "@/components/jomvera/AiMockInterviewModal";
import OpportunityModal from "@/components/jomvera/OpportunityModal";
import type { UserAiPlanStatus } from "@/lib/ai/entitlements";
import { type OpportunityItem } from "@/lib/jomvera-data";
import { type ApplicationTrackStatus } from "@/lib/opportunities/ai-matcher";
import { socialStore } from "@/lib/jomvera-store";
import {
  MessageSquareText,
  Compass,
  ClipboardList,
  FolderLock,
  UserCircle2,
  Crown,
  Mic,
  ArrowLeft,
} from "lucide-react";

type AiDashboardTab =
  | "chat"
  | "discover"
  | "tracker"
  | "documents"
  | "profile"
  | "pricing";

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
  const [activeTab, setActiveTab] = useState<AiDashboardTab>("chat");
  const [aiPlanStatus, setAiPlanStatus] = useState<UserAiPlanStatus | null>(null);
  const [mockInterviewOpen, setMockInterviewOpen] = useState(false);
  const [draftTarget, setDraftTarget] = useState<{
    title: string;
    sponsor: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/ai/plan/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.status) setAiPlanStatus(data.status);
      })
      .catch(() => {});
  }, []);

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

  const DASHBOARD_TABS: Array<{
    id: AiDashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "chat", label: "Ask Jomvera AI", icon: MessageSquareText },
    { id: "discover", label: "Verified Matches", icon: Compass },
    { id: "tracker", label: "Applications", icon: ClipboardList },
    { id: "documents", label: "Docs & Studio", icon: FolderLock },
    { id: "profile", label: "Profile", icon: UserCircle2 },
    { id: "pricing", label: "AI Plan", icon: Crown },
  ];

  const aiPlanLabel = aiPlanStatus
    ? aiPlanStatus.isPaid
      ? `${aiPlanStatus.shortName} Active`
      : `Free · ${Math.max(0, aiPlanStatus.limits.sopGradesPerMonth - aiPlanStatus.usage.sopGradesMonth)}/${aiPlanStatus.limits.sopGradesPerMonth} SOP`
    : "From ₦0";

  return (
    <AppShell currentUsername={settings.currentUsername}>
      {activeTab === "chat" ? (
        <JomveraAiOpportunityPanel
          savedOppIds={savedOppIds}
          oppStatuses={oppStatuses}
          onToggleSave={toggleSaveOpp}
          onUpdateStatus={handleUpdateOppStatus}
          onSelectOpportunity={setSelectedOpportunity}
          activeSection={activeTab}
          onSelectSection={setActiveTab}
          onOpenMockInterview={() => setMockInterviewOpen(true)}
          aiPlanLabel={aiPlanLabel}
        />
      ) : (
        <div className="mx-auto w-full max-w-6xl overflow-x-clip px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-10 space-y-4 sm:space-y-5">
          {/* Compact Workspace Header */}
          <div className="flex flex-col gap-3 border-b border-neutral-200 pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 dark:border-neutral-800">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                aria-label="Back to Jomvera AI Chat"
                className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 transition hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-[#141418] dark:text-neutral-200"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold tracking-tight text-neutral-950 sm:text-2xl dark:text-white">
                  {DASHBOARD_TABS.find((t) => t.id === activeTab)?.label || "Jomvera AI"}
                </h1>
                <p className="truncate text-[11px] text-neutral-500 sm:text-xs dark:text-neutral-400">
                  Everyday AI Assistant · Scholarships, Careers &amp; Live Tracking
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMockInterviewOpen(true)}
                className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-black text-[#FCBC0C] transition hover:bg-neutral-800"
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Mock Interview</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pricing")}
                className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-black text-neutral-950 transition hover:bg-[#FEF08A] dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-[#FCBC0C]"
              >
                <Crown className="h-3.5 w-3.5 text-[#C98E00] dark:text-[#FCBC0C]" />
                <span>{aiPlanStatus ? aiPlanLabel : "AI Plans · From ₦0"}</span>
              </button>
            </div>
          </div>

          {/* Modular Dashboard Navigation Pills */}
          <nav
            aria-label="Jomvera AI Sections"
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
          >
            {DASHBOARD_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                    isActive
                      ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C]"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-[#141418] dark:text-neutral-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active View */}
          {activeTab === "discover" && (
            <AiScholarshipDiscoverTab
              onDraftForScholarship={(title, sponsor) => {
                setDraftTarget({ title, sponsor });
                setActiveTab("documents");
              }}
            />
          )}
          {activeTab === "tracker" && <AiApplicationsTrackerTab />}
          {activeTab === "documents" && (
            <AiDocumentVaultTab initialTarget={draftTarget} />
          )}
          {activeTab === "profile" && (
            <AiStudentProfileTab
              onProfileSaved={() => {
                // Keep user informed; matches refresh automatically on switching tabs
              }}
            />
          )}
          {activeTab === "pricing" && (
            <JomveraAiPricingCards
              mode="account"
              callbackPath="/opportunities"
              compactHeader
              onStatusLoaded={(next) => {
                if (next) setAiPlanStatus(next);
              }}
            />
          )}
        </div>
      )}

      <OpportunityModal
        opportunity={selectedOpportunity}
        onClose={() => setSelectedOpportunity(null)}
      />
      <AiMockInterviewModal
        open={mockInterviewOpen}
        onClose={() => setMockInterviewOpen(false)}
      />
    </AppShell>
  );
}
