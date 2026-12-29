"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  ExternalLink,
  RefreshCw,
  Trash2,
  Plus,
  Flag,
  Archive,
  CheckCircle2,
  Loader2,
  AlertTriangle,
} from "lucide-react";

interface AdminScholarshipRow {
  id: string;
  title: string;
  sponsor: string;
  reward: string;
  funding_type?: string;
  location: string;
  deadline?: string | null;
  deadline_at?: string | null;
  external_url?: string | null;
  verified_source?: boolean;
  link_status?: string;
  last_verified_at?: string | null;
  status: string;
  tags?: string[] | null;
  report_count?: number;
  archived_at?: string | null;
}

interface AdminReportRow {
  id: string;
  opportunity_id: string;
  reason: string;
  details: string;
  status: string;
  created_at: string;
}

interface AdminApplicationRow {
  id: string;
  opportunityId: string;
  title: string;
  sponsor: string;
  status: string;
  progressPct: number;
  deadline: string;
  submittedAt: string | null;
  updatedAt: string;
  studentHandle: string;
  studentName: string;
}

interface AdminScholarshipStats {
  totalScholarships: number;
  openScholarships: number;
  openReports: number;
  totalApplications: number;
  submittedApplications?: number;
  savedScholarships?: number;
  totalConversations: number;
  totalDocuments: number;
  totalStudentProfiles: number;
}

const APP_STATUS_BADGE: Record<string, string> = {
  saved: "bg-neutral-100 text-neutral-700 border border-neutral-200",
  in_progress: "bg-amber-50 text-amber-800 border border-amber-200",
  ready_to_submit: "bg-sky-50 text-sky-800 border border-sky-200",
  submitted: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  interview: "bg-violet-50 text-violet-800 border border-violet-200",
  awarded: "bg-[#FCBC0C] text-neutral-950",
  rejected: "bg-rose-50 text-rose-700 border border-rose-200",
  withdrawn: "bg-neutral-100 text-neutral-500 border border-neutral-200",
};

export default function AdminScholarshipsPanel() {
  const [scholarships, setScholarships] = useState<AdminScholarshipRow[]>([]);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [applications, setApplications] = useState<AdminApplicationRow[]>([]);
  const [topTargets, setTopTargets] = useState<Array<{ title: string; count: number }>>([]);
  const [stats, setStats] = useState<AdminScholarshipStats | null>(null);
  const [panelTab, setPanelTab] = useState<
    "scholarships" | "partner_review" | "applications" | "reports"
  >("scholarships");
  const [appStatusFilter, setAppStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [form, setForm] = useState({
    title: "",
    sponsor: "",
    reward: "",
    fundingType: "fully_funded",
    location: "Nigeria",
    deadline: "Check official portal",
    deadlineAt: "",
    externalUrl: "",
    summary: "",
    eligibilityText: "",
    minCgpa5: "",
    category: "Scholarship",
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/scholarships", { cache: "no-store" });
      const data = await res.json();
      if (data?.ok) {
        setScholarships(data.scholarships || []);
        setReports(data.reports || []);
        setApplications(data.applications || []);
        setTopTargets(data.topTargets || []);
        setStats(data.stats || null);
      }
    } catch {
      setMessage("Unable to load scholarship management data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/admin/scholarships", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.ok) {
          setScholarships(data.scholarships || []);
          setReports(data.reports || []);
          setApplications(data.applications || []);
          setTopTargets(data.topTargets || []);
          setStats(data.stats || null);
        }
      })
      .catch(() => {
        if (active) setMessage("Unable to load scholarship management data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddScholarship = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId("create");
    setMessage("");
    try {
      const res = await fetch("/api/admin/scholarships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          sponsor: form.sponsor,
          reward: form.reward,
          fundingType: form.fundingType,
          location: form.location,
          deadline: form.deadline,
          deadlineAt: form.deadlineAt ? `${form.deadlineAt}T23:59:59.000Z` : null,
          externalUrl: form.externalUrl,
          summary: form.summary,
          category: form.category,
          verifiedSource: true,
          minCgpa5: form.minCgpa5 ? Number.parseFloat(form.minCgpa5) : null,
          eligibility: form.eligibilityText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Unable to add scholarship.");
        return;
      }
      setMessage(`Added & verified link (${data.linkStatus}).`);
      setShowAddForm(false);
      setForm({
        title: "",
        sponsor: "",
        reward: "",
        fundingType: "fully_funded",
        location: "Nigeria",
        deadline: "Check official portal",
        deadlineAt: "",
        externalUrl: "",
        summary: "",
        eligibilityText: "",
        minCgpa5: "",
        category: "Scholarship",
      });
      await loadData();
    } finally {
      setBusyId("");
    }
  };

  const handleVerifyUrl = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/scholarships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_url", id }),
      });
      const data = await res.json();
      setMessage(data.ok ? `Source check complete: ${data.linkStatus}` : data.error || "Failed");
      await loadData();
    } finally {
      setBusyId("");
    }
  };

  const handleArchiveExpired = async () => {
    setBusyId("archive");
    try {
      const res = await fetch("/api/admin/scholarships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive_expired" }),
      });
      const data = await res.json();
      setMessage(
        data.ok ? `Archived ${data.archivedCount || 0} expired listing(s).` : data.error || "Failed"
      );
      await loadData();
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Permanently remove this scholarship listing?")) return;
    setBusyId(id);
    try {
      await fetch(`/api/admin/scholarships?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      await loadData();
    } finally {
      setBusyId("");
    }
  };

  const handleResolveReport = async (reportId: string, status: "resolved" | "dismissed") => {
    setBusyId(reportId);
    try {
      await fetch("/api/admin/scholarships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resolve_report", reportId, status }),
      });
      await loadData();
    } finally {
      setBusyId("");
    }
  };

  const partnerQueue = scholarships.filter(
    (o) =>
      Array.isArray(o.tags) &&
      o.tags.includes("partner_submission") &&
      (o.status === "draft" ||
        o.tags.includes("pending_review") ||
        o.tags.includes("changes_requested"))
  );

  const handlePartnerDecision = async (
    id: string,
    action: "approve_partner" | "request_changes"
  ) => {
    setBusyId(id);
    try {
      const res = await fetch("/api/admin/scholarships", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      const data = await res.json();
      if (data?.ok) {
        setMessage(
          action === "approve_partner"
            ? `Partner listing approved & live (${data.linkStatus || "verified"}).`
            : "Marked as Needs Changes (kept in draft)."
        );
      } else {
        setMessage(data?.error || "Unable to update submission.");
      }
      await loadData();
    } finally {
      setBusyId("");
    }
  };

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 text-neutral-950 shadow-2xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Jomvera AI &amp; Scholarships</span>
          </span>
          <h2 className="mt-2.5 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
            Verified Scholarships &amp; Applications
          </h2>
          <p className="mt-1 text-xs text-neutral-600">
            Manage verified sources, deadlines, expired listings, student applications &amp; user reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleArchiveExpired()}
            disabled={busyId === "archive"}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1.5 text-xs font-bold text-neutral-800 transition hover:border-[#FCBC0C] hover:bg-amber-50"
          >
            <Archive className="h-3.5 w-3.5 text-neutral-600" />
            <span>Archive Expired</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAddForm((p) => !p)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddForm ? "Cancel" : "Add Scholarship"}</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
          {message}
        </div>
      )}

      {stats && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Open Verified", value: stats.openScholarships },
            { label: "Student Profiles", value: stats.totalStudentProfiles },
            { label: "Saved Opps", value: stats.savedScholarships ?? 0 },
            { label: "Applications", value: stats.totalApplications },
            { label: "Submitted / Won", value: stats.submittedApplications ?? 0 },
            { label: "Vault Docs", value: stats.totalDocuments },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                {s.label}
              </p>
              <p className="mt-1 text-lg font-black text-neutral-950">{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Sub-navigation: Scholarships | Partner Review | Student Applications | Reports */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-b border-neutral-200 pb-3">
        {(
          [
            { id: "scholarships", label: `Scholarships (${scholarships.length})` },
            { id: "partner_review", label: `Partner Review (${partnerQueue.length})` },
            { id: "applications", label: `Student Applications (${applications.length})` },
            { id: "reports", label: `Reports (${reports.filter((r) => r.status === "open").length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPanelTab(t.id)}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
              panelTab === t.id
                ? "bg-neutral-950 text-[#FCBC0C]"
                : "border border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-[#FCBC0C]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddScholarship}
          className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 sm:grid-cols-2"
        >
          <input
            required
            placeholder="Scholarship Title *"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            required
            placeholder="Sponsor / Organization *"
            value={form.sponsor}
            onChange={(e) => setForm((p) => ({ ...p, sponsor: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            required
            placeholder="Award / Reward * (e.g. Full Tuition + Stipend)"
            value={form.reward}
            onChange={(e) => setForm((p) => ({ ...p, reward: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <select
            value={form.fundingType}
            onChange={(e) => setForm((p) => ({ ...p, fundingType: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-950 outline-none focus:border-[#FCBC0C]"
          >
            <option value="fully_funded">Fully Funded</option>
            <option value="partially_funded">Partially Funded</option>
            <option value="grant">Grant / Seed</option>
            <option value="paid_internship">Paid Internship</option>
            <option value="prize">Prize / Competition</option>
          </select>
          <input
            required
            placeholder="Location / Destination *"
            value={form.location}
            onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            required
            type="url"
            placeholder="Official Portal URL * (https://...)"
            value={form.externalUrl}
            onChange={(e) => setForm((p) => ({ ...p, externalUrl: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            placeholder="Deadline Label (e.g. Annual Cycle · Nov 2026)"
            value={form.deadline}
            onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            type="date"
            value={form.deadlineAt}
            onChange={(e) => setForm((p) => ({ ...p, deadlineAt: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            placeholder="Min CGPA (5.0 scale, e.g. 3.5)"
            value={form.minCgpa5}
            onChange={(e) => setForm((p) => ({ ...p, minCgpa5: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <input
            placeholder="Category (Scholarship / Fellowship / Grant)"
            value={form.category}
            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
          />
          <textarea
            required
            rows={2}
            placeholder="Official summary & coverage *"
            value={form.summary}
            onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C] sm:col-span-2"
          />
          <textarea
            rows={3}
            placeholder="Verified eligibility criteria (one per line)"
            value={form.eligibilityText}
            onChange={(e) => setForm((p) => ({ ...p, eligibilityText: e.target.value }))}
            className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C] sm:col-span-2"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={busyId === "create"}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2 text-xs font-extrabold text-[#FCBC0C] hover:bg-neutral-800"
            >
              {busyId === "create" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save &amp; Verify Official Source</span>
            </button>
          </div>
        </form>
      )}

      {/* Student Applications Tracker Tab */}
      {panelTab === "applications" && (
        <div className="mt-4 space-y-3">
          {topTargets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                Most Tracked:
              </span>
              {topTargets.map((t) => (
                <span
                  key={t.title}
                  className="rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-0.5 text-[10px] font-bold text-neutral-800"
                >
                  {t.title} ({t.count})
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {["all", "saved", "in_progress", "ready_to_submit", "submitted", "interview", "awarded"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setAppStatusFilter(st)}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[10px] font-bold capitalize transition ${
                  appStatusFilter === st
                    ? "bg-neutral-950 text-[#FCBC0C]"
                    : "border border-neutral-200 bg-white text-neutral-600 hover:border-[#FCBC0C] hover:text-neutral-950"
                }`}
              >
                {st.replace(/_/g, " ")}
              </button>
            ))}
          </div>

          {applications.filter((a) => appStatusFilter === "all" || a.status === appStatusFilter).length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">
              No student scholarship applications match this filter yet.
            </p>
          ) : (
            <div className="space-y-2">
              {applications
                .filter((a) => appStatusFilter === "all" || a.status === appStatusFilter)
                .map((app) => (
                  <div
                    key={app.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-extrabold text-neutral-950">{app.title}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                            APP_STATUS_BADGE[app.status] || "bg-neutral-100 text-neutral-700"
                          }`}
                        >
                          {app.status.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-neutral-600">
                        <span className="font-bold text-neutral-900">{app.studentName}</span> (@{app.studentHandle}) ·{" "}
                        {app.progressPct}% checklist · Deadline: {app.deadline}
                        {app.submittedAt
                          ? ` · Submitted ${new Date(app.submittedAt).toLocaleDateString()}`
                          : ""}
                      </p>
                    </div>
                    <div className="w-24 shrink-0">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                        <div
                          className="h-full rounded-full bg-[#FCBC0C]"
                          style={{ width: `${app.progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Open User Reports */}
      {(panelTab === "reports" || (panelTab === "scholarships" && reports.some((r) => r.status === "open"))) && (
        <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
          <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
            <Flag className="h-3.5 w-3.5 text-amber-600" />
            <span>Reported Scholarship Issues</span>
          </p>
          {reports.filter((r) => r.status === "open").length === 0 ? (
            <p className="mt-2 text-xs text-amber-800/80">No open reports right now.</p>
          ) : (
            <div className="mt-2 space-y-2">
              {reports
                .filter((r) => r.status === "open")
                .map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white p-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-amber-800">{r.reason}</span>
                      <span className="ml-2 text-neutral-600">{r.details || r.opportunity_id}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(r.id, "resolved")}
                        className="cursor-pointer rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResolveReport(r.id, "dismissed")}
                        className="cursor-pointer rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-700"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* Partner Submissions Review Queue */}
      {panelTab === "partner_review" && (
        <div className="mt-4 space-y-2">
          {partnerQueue.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">
              No pending partner submissions right now. Partners submit via{" "}
              <span className="font-bold text-neutral-800">/partners/portal</span>.
            </p>
          ) : (
            partnerQueue.map((opp) => {
              const needsChanges =
                Array.isArray(opp.tags) && opp.tags.includes("changes_requested");
              return (
                <div
                  key={opp.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/40 px-3.5 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-extrabold text-neutral-950">{opp.title}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          needsChanges
                            ? "border border-rose-200 bg-rose-50 text-rose-700"
                            : "border border-amber-300 bg-[#FEF08A] text-neutral-950"
                        }`}
                      >
                        {needsChanges ? "Needs Changes" : "Pending Review"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-neutral-600">
                      {opp.sponsor} · {opp.reward} · {opp.deadline || "Check portal"} · URL:{" "}
                      {opp.link_status || "unchecked"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {opp.external_url && (
                      <a
                        href={opp.external_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:border-neutral-950"
                      >
                        <span>Official Link</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={busyId === opp.id}
                      onClick={() => void handlePartnerDecision(opp.id, "approve_partner")}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {busyId === opp.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      <span>Approve &amp; Verify</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === opp.id}
                      onClick={() => void handlePartnerDecision(opp.id, "request_changes")}
                      className="cursor-pointer rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:border-rose-300 hover:text-rose-700 disabled:opacity-60"
                    >
                      Needs Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(opp.id)}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 hover:border-rose-300 hover:text-rose-600"
                      title="Delete submission"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Scholarship Listing Table */}
      {panelTab === "scholarships" && (
        <div className="mt-4 space-y-2">
          {loading ? (
            <p className="py-6 text-center text-xs text-neutral-500">Loading verified scholarships...</p>
          ) : scholarships.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500">No scholarship records yet.</p>
          ) : (
            scholarships.map((opp) => (
              <div
                key={opp.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-extrabold text-neutral-950">{opp.title}</p>
                    {opp.link_status === "live" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Live
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        {opp.link_status || "unchecked"}
                      </span>
                    )}
                    {opp.archived_at && (
                      <span className="rounded-full border border-neutral-300 bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-600">
                        Archived
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-neutral-600">
                    {opp.sponsor} · {opp.reward} · {opp.deadline || "Check portal"}
                    {opp.last_verified_at
                      ? ` · Verified ${new Date(opp.last_verified_at).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {opp.external_url && (
                    <a
                      href={opp.external_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C] hover:text-neutral-950"
                      title="Open official source"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleVerifyUrl(opp.id)}
                    disabled={busyId === opp.id}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700 hover:border-emerald-400 hover:text-emerald-700"
                    title="Re-verify URL"
                  >
                    {busyId === opp.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(opp.id)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 hover:border-rose-300 hover:text-rose-600"
                    title="Delete scholarship"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
