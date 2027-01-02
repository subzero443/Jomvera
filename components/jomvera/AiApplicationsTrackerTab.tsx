"use client";

import React, { useEffect, useState } from "react";
import {
  CheckSquare,
  Square,
  ExternalLink,
  Trash2,
  Sparkles,
  Loader2,
  ClipboardList,
  Mic,
  Share2,
} from "lucide-react";
import ShareResultCardModal, {
  type ShareCardPayload,
} from "@/components/jomvera/ShareResultCardModal";
import AiMockInterviewModal from "@/components/jomvera/AiMockInterviewModal";

interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
  required?: boolean;
}

interface ApplicationRow {
  id: string;
  opportunityId: string;
  title: string;
  sponsor: string;
  status: string;
  progressPct: number;
  checklistState: ChecklistItem[];
  interviewNotes: string;
  interviewPrep?: {
    questions?: Array<{ question: string; focus: string; tip: string }>;
    tips?: string[];
  };
  userNotes: string;
  sourceUrl: string | null;
  deadline: string;
  deadlineAt: string | null;
}

const STATUS_OPTIONS = [
  { value: "saved", label: "Saved" },
  { value: "in_progress", label: "In Progress" },
  { value: "ready_to_submit", label: "Ready to Submit" },
  { value: "submitted", label: "Submitted" },
  { value: "interview", label: "Interview Stage" },
  { value: "awarded", label: "Awarded" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
];

export default function AiApplicationsTrackerTab() {
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(null);
  const [interviewTarget, setInterviewTarget] = useState<{
    title: string;
    sponsor: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/applications", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setAuthenticated(Boolean(data.authenticated));
        setApplications(data.applications || []);
      })
      .catch(() => {
        if (active) setAuthenticated(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const persistApp = async (app: ApplicationRow) => {
    setBusyId(app.opportunityId);
    try {
      await fetch("/api/ai/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunityId: app.opportunityId,
          title: app.title,
          sponsor: app.sponsor,
          status: app.status,
          checklistState: app.checklistState,
          interviewNotes: app.interviewNotes,
          userNotes: app.userNotes,
          sourceUrl: app.sourceUrl,
          deadline: app.deadline,
          deadlineAt: app.deadlineAt,
        }),
      });
    } finally {
      setBusyId("");
    }
  };

  const toggleChecklist = (app: ApplicationRow, itemId: string) => {
    const nextChecklist = app.checklistState.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    const pct = Math.round(
      (nextChecklist.filter((c) => c.done).length / Math.max(1, nextChecklist.length)) * 100
    );
    const updated = { ...app, checklistState: nextChecklist, progressPct: pct };
    setApplications((prev) =>
      prev.map((a) => (a.opportunityId === app.opportunityId ? updated : a))
    );
    void persistApp(updated);
  };

  const updateStatus = (app: ApplicationRow, status: string) => {
    const updated = { ...app, status };
    setApplications((prev) =>
      prev.map((a) => (a.opportunityId === app.opportunityId ? updated : a))
    );
    void persistApp(updated);
  };

  const generateInterviewPrep = async (app: ApplicationRow) => {
    setBusyId(`prep-${app.opportunityId}`);
    setMessage("");
    try {
      const res = await fetch("/api/ai/applications?action=interview-prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          opportunityId: app.opportunityId,
          title: app.title,
          sponsor: app.sponsor,
        }),
      });
      const data = await res.json();
      if (data?.interviewPrep) {
        setApplications((prev) =>
          prev.map((a) =>
            a.opportunityId === app.opportunityId
              ? { ...a, interviewPrep: data.interviewPrep }
              : a
          )
        );
        setMessage(`Generated interview prep questions for ${app.title}.`);
      }
    } finally {
      setBusyId("");
    }
  };

  const removeApp = async (oppId: string) => {
    await fetch(`/api/ai/applications?opportunityId=${encodeURIComponent(oppId)}`, {
      method: "DELETE",
    });
    setApplications((prev) => prev.filter((a) => a.opportunityId !== oppId));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-neutral-200 bg-white py-14 text-xs font-semibold text-neutral-500 dark:border-neutral-800 dark:bg-[#141418]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E5A00D]" />
        Loading your Application Tracker...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800">
          {message}
        </div>
      )}

      {authenticated === false ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-xs text-neutral-600 dark:border-neutral-800 dark:bg-[#141418] dark:text-neutral-300">
          Sign in to track your saved scholarships, document checklists, deadlines, and interview prep in the cloud.
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center dark:border-neutral-800 dark:bg-[#141418]">
          <ClipboardList className="mx-auto h-7 w-7 text-neutral-400" />
          <p className="mt-2 text-sm font-black text-neutral-950 dark:text-white">
            No tracked applications yet
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Click <strong>Save &amp; Track</strong> on any verified scholarship in the Discover tab to start your checklist.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <article
              key={app.opportunityId}
              className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-black text-neutral-950 dark:text-white">
                    {app.title}
                  </h3>
                  <p className="text-[11px] font-semibold text-neutral-500">
                    {app.sponsor} · Deadline: {app.deadline || "Check official portal"}
                  </p>
                  {app.interviewNotes?.startsWith("[Partner Update") ? (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      Partner-Verified Live Status
                    </span>
                  ) : (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-[10px] font-semibold text-neutral-600">
                      Self-Tracked (External Portal)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={app.status}
                    onChange={(e) => updateStatus(app, e.target.value)}
                    className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-bold text-neutral-900 outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  >
                    {STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  {app.sourceUrl && (
                    <a
                      href={app.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-700 hover:border-[#FCBC0C] dark:border-neutral-700 dark:text-neutral-200"
                      title="Open official portal"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void removeApp(app.opportunityId)}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-400 hover:border-rose-300 hover:text-rose-600 dark:border-neutral-700"
                    title="Remove tracker"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Progress bar */}
              {app.interviewNotes?.startsWith("[Partner Update") && (
                <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-[11px] font-semibold text-emerald-900">
                  {app.interviewNotes}
                </div>
              )}

              <div className="mt-3">
                <div className="flex justify-between text-[10px] font-bold text-neutral-500">
                  <span>Checklist Progress</span>
                  <span>{app.progressPct}%</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${app.progressPct}%` }}
                  />
                </div>
              </div>

              {/* Checklist */}
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {app.checklistState.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleChecklist(app, item.id)}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200/70 bg-neutral-50 px-3 py-2 text-left text-[11px] font-semibold text-neutral-800 transition hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                  >
                    {item.done ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-neutral-400" />
                    )}
                    <span className={item.done ? "line-through text-neutral-400" : ""}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Interview Prep & Milestone Share Actions */}
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => void generateInterviewPrep(app)}
                  disabled={busyId === `prep-${app.opportunityId}`}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]"
                >
                  {busyId === `prep-${app.opportunityId}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>Generate AI Interview Prep</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInterviewTarget({ title: app.title, sponsor: app.sponsor })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-900 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                >
                  <Mic className="h-3.5 w-3.5 text-[#C98E00]" />
                  <span>Mock Interview</span>
                </button>
                {["submitted", "interview", "awarded"].includes(app.status) && (
                  <button
                    type="button"
                    onClick={() =>
                      setSharePayload({
                        kind: "match",
                        badge:
                          app.status === "awarded"
                            ? "Awarded"
                            : app.status === "interview"
                              ? "Shortlisted"
                              : "Submitted",
                        metric:
                          app.status === "awarded"
                            ? "WON"
                            : app.status === "interview"
                              ? "NEXT"
                              : "SENT",
                        headline: app.title,
                        subtext: `${app.sponsor} · Live-Tracked on Jomvera AI`,
                        shareCaption: `Milestone update: My application for ${app.title} (${app.sponsor}) is now ${
                          app.status === "awarded"
                            ? "AWARDED!"
                            : app.status === "interview"
                              ? "Shortlisted / Interview Stage!"
                              : "Submitted!"
                        } Tracked live on Jomvera — https://jomvera.vercel.app (@JomveraHQ · @jomvera_)`,
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-[11px] font-extrabold text-amber-900 hover:border-[#FCBC0C] dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#FCBC0C]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>Share Milestone Card</span>
                  </button>
                )}
                <span className="text-[10px] font-medium text-neutral-400">
                  Jomvera never submits applications automatically — always submit directly on the official portal.
                </span>
              </div>

              {app.interviewPrep?.questions && app.interviewPrep.questions.length > 0 && (
                <div className="mt-3 space-y-2 rounded-2xl border border-amber-200/70 bg-amber-50/40 p-3.5 dark:border-amber-500/20 dark:bg-amber-500/5">
                  <p className="text-[11px] font-extrabold text-[#A36D00] dark:text-[#FCBC0C]">
                    Interview Preparation Kit
                  </p>
                  {app.interviewPrep.questions.map((q, idx) => (
                    <div key={idx} className="text-[11px]">
                      <p className="font-extrabold text-neutral-950 dark:text-white">
                        {idx + 1}. {q.question}
                      </p>
                      <p className="text-neutral-600 dark:text-neutral-300">
                        <span className="font-semibold">Tip:</span> {q.tip}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      <ShareResultCardModal payload={sharePayload} onClose={() => setSharePayload(null)} />
      <AiMockInterviewModal
        open={Boolean(interviewTarget)}
        onClose={() => setInterviewTarget(null)}
        initialTitle={interviewTarget?.title || ""}
        initialSponsor={interviewTarget?.sponsor || ""}
      />
    </div>
  );
}
