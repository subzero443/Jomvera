"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  ImagePlus,
  Loader2,
  LogIn,
  Megaphone,
  Plus,
  Rocket,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  AlertCircle,
} from "lucide-react";

type ReviewStatus = "pending_review" | "live_verified" | "changes_requested" | "closed";

interface PartnerSubmission {
  id: string;
  title: string;
  sponsor: string;
  pillar: "education" | "careers" | "earnings";
  category: string;
  reward: string;
  funding_type?: string | null;
  location: string;
  deadline?: string | null;
  external_url?: string | null;
  logo_url?: string | null;
  cover_url?: string | null;
  link_status?: string | null;
  reviewStatus: ReviewStatus;
  savedCount: number;
  applicationsCount: number;
  created_at: string;
}

interface PartnerStats {
  total: number;
  pendingReview: number;
  liveVerified: number;
  totalEngagement: number;
}

interface PartnerApplicant {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  sponsor: string;
  status: string;
  progressPct: number;
  partnerNote: string;
  submittedAt: string | null;
  updatedAt: string | null;
  studentName: string;
  studentHandle: string;
  campus: string;
  course: string;
  academicLevel: string;
  cgpa: string;
}

const APPLICANT_STATUS_OPTIONS = [
  { value: "submitted", label: "Submitted / Under Review" },
  { value: "interview", label: "Shortlisted / Interview" },
  { value: "awarded", label: "Awarded" },
  { value: "rejected", label: "Not Selected" },
] as const;

const APPLICANT_BADGE: Record<string, string> = {
  saved: "border border-neutral-200 bg-neutral-100 text-neutral-700",
  in_progress: "border border-amber-200 bg-amber-50 text-amber-800",
  ready_to_submit: "border border-sky-200 bg-sky-50 text-sky-800",
  submitted: "border border-sky-200 bg-sky-50 text-sky-800",
  interview: "border border-emerald-200 bg-emerald-50 text-emerald-800",
  awarded: "border border-amber-300 bg-[#FCBC0C] text-neutral-950",
  rejected: "border border-rose-200 bg-rose-50 text-rose-700",
  withdrawn: "border border-neutral-200 bg-neutral-100 text-neutral-500",
};

const REVIEW_BADGE: Record<ReviewStatus, { label: string; cls: string }> = {
  pending_review: {
    label: "Pending Review",
    cls: "border border-amber-200 bg-amber-50 text-amber-900",
  },
  live_verified: {
    label: "Live & Verified",
    cls: "border border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  changes_requested: {
    label: "Needs Changes",
    cls: "border border-rose-200 bg-rose-50 text-rose-700",
  },
  closed: {
    label: "Closed",
    cls: "border border-neutral-200 bg-neutral-100 text-neutral-600",
  },
};

export default function PartnerPortalPage() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [partnerEmail, setPartnerEmail] = useState("");
  const [submissions, setSubmissions] = useState<PartnerSubmission[]>([]);
  const [stats, setStats] = useState<PartnerStats>({
    total: 0,
    pendingReview: 0,
    liveVerified: 0,
    totalEngagement: 0,
  });

  const [activeTab, setActiveTab] = useState<"submissions" | "applicants" | "submit">("submissions");
  const [applicants, setApplicants] = useState<PartnerApplicant[]>([]);
  const [statusDrafts, setStatusDrafts] = useState<Record<string, string>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [toast, setToast] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [form, setForm] = useState({
    partnerType: "scholarship_body" as
      | "scholarship_body"
      | "tech_company"
      | "edtech_employer",
    pillar: "education" as "education" | "careers" | "earnings",
    category: "Scholarship",
    title: "",
    sponsor: "",
    reward: "",
    fundingType: "fully_funded" as
      | "fully_funded"
      | "partially_funded"
      | "grant"
      | "paid_internship"
      | "prize"
      | "unknown",
    location: "Nigeria",
    deadline: "",
    deadlineAt: "",
    externalUrl: "",
    logoUrl: "",
    coverUrl: "",
    minCgpa5: "",
    summary: "",
    eligibilityText: "",
  });
  const [uploadingKind, setUploadingKind] = useState<"logo" | "cover" | null>(null);

  const handleImageUpload = async (file: File | undefined, kind: "logo" | "cover") => {
    if (!file) return;
    setUploadingKind(kind);
    setErrorMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const res = await fetch("/api/partners/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Image upload failed.");
        return;
      }
      if (data?.url) {
        setForm((p) => ({
          ...p,
          ...(kind === "logo" ? { logoUrl: data.url } : { coverUrl: data.url }),
        }));
      }
    } catch {
      setErrorMsg("Network error uploading image.");
    } finally {
      setUploadingKind(null);
    }
  };

  const refreshSubmissions = async () => {
    try {
      const res = await fetch("/api/partners/opportunities", { cache: "no-store" });
      if (res.status === 401) {
        setSignedIn(false);
        return;
      }
      const data = await res.json();
      if (res.ok && data?.ok) {
        setSignedIn(true);
        setPartnerEmail(data.partnerEmail || "");
        setSubmissions(data.submissions || []);
        setStats(
          data.stats || { total: 0, pendingReview: 0, liveVerified: 0, totalEngagement: 0 }
        );
      }
      const appRes = await fetch("/api/partners/applicants", { cache: "no-store" });
      const appData = await appRes.json().catch(() => null);
      if (appRes.ok && appData?.ok) {
        setApplicants(appData.applicants || []);
      }
    } catch {
      setErrorMsg("Unable to load your submissions right now.");
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/partners/opportunities", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setSignedIn(false);
          return;
        }
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (res.ok && data?.ok) {
          setSignedIn(true);
          setPartnerEmail(data.partnerEmail || "");
          setSubmissions(data.submissions || []);
          setStats(
            data.stats || {
              total: 0,
              pendingReview: 0,
              liveVerified: 0,
              totalEngagement: 0,
            }
          );
          const appRes = await fetch("/api/partners/applicants", { cache: "no-store" });
          const appData = await appRes.json().catch(() => null);
          if (active && appRes.ok && appData?.ok) {
            setApplicants(appData.applicants || []);
          }
        }
      })
      .catch(() => {
        if (active) setErrorMsg("Unable to connect to Partner Portal.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    setToast("");
    try {
      const res = await fetch("/api/partners/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          partnerType: form.partnerType,
          pillar: form.pillar,
          category: form.category,
          title: form.title,
          sponsor: form.sponsor,
          reward: form.reward,
          fundingType: form.fundingType,
          location: form.location,
          deadline: form.deadline || "Check official portal",
          deadlineAt: form.deadlineAt || null,
          externalUrl: form.externalUrl,
          logoUrl: form.logoUrl || null,
          coverUrl: form.coverUrl || null,
          minCgpa5: form.minCgpa5 ? Number.parseFloat(form.minCgpa5) : null,
          summary: form.summary,
          eligibility: form.eligibilityText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Submission failed. Please check all fields.");
        return;
      }
      setToast(
        `Submitted for verification! Official link check: ${data.linkStatus}. Our team will review and publish it inside Jomvera AI.`
      );
      setForm({
        partnerType: form.partnerType,
        pillar: "education",
        category: "Scholarship",
        title: "",
        sponsor: form.sponsor,
        reward: "",
        fundingType: "fully_funded",
        location: "Nigeria",
        deadline: "",
        deadlineAt: "",
        externalUrl: "",
        logoUrl: "",
        coverUrl: "",
        minCgpa5: "",
        summary: "",
        eligibilityText: "",
      });
      await refreshSubmissions();
      setActiveTab("submissions");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (id: string) => {
    if (!window.confirm("Withdraw this pending submission?")) return;
    setBusyId(id);
    setErrorMsg("");
    try {
      const res = await fetch(
        `/api/partners/opportunities?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to withdraw submission.");
        return;
      }
      await refreshSubmissions();
    } finally {
      setBusyId("");
    }
  };

  const handleUpdateApplicantStatus = async (app: PartnerApplicant) => {
    const nextStatus =
      statusDrafts[app.id] ||
      (APPLICANT_STATUS_OPTIONS.some((o) => o.value === app.status)
        ? app.status
        : "submitted");
    const note = (noteDrafts[app.id] ?? "").trim();

    setBusyId(`app-${app.id}`);
    setErrorMsg("");
    setToast("");
    try {
      const res = await fetch("/api/partners/applicants", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: app.id,
          status: nextStatus,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to update applicant status.");
        return;
      }
      setApplicants((prev) =>
        prev.map((row) =>
          row.id === app.id
            ? {
                ...row,
                status: data.status || nextStatus,
                partnerNote: data.partnerNote || row.partnerNote,
              }
            : row
        )
      );
      setNoteDrafts((prev) => ({ ...prev, [app.id]: "" }));
      setToast(
        `Updated ${app.studentName} to "${APPLICANT_STATUS_OPTIONS.find((o) => o.value === nextStatus)?.label || nextStatus}" and notified the student live on Jomvera.`
      );
    } catch {
      setErrorMsg("Network error while notifying applicant.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/partners"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-600 transition hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Partners</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/business/dashboard?tab=ads"
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950"
            >
              <Megaphone className="h-3.5 w-3.5 text-[#C98E00]" />
              <span>Run Campaign Ad</span>
            </Link>
            <Link
              href="/partners#request-form"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>Custom Partner Pack</span>
            </Link>
          </div>
        </div>

        {/* Hero Strip */}
        <section className="mt-4 overflow-hidden rounded-3xl border border-neutral-200 bg-neutral-950 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Verified Partner Portal</span>
              </span>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">
                Post Verified Scholarships, Grants &amp; Tech Opportunities
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-neutral-300 sm:text-sm">
                For scholarship bodies, NGOs, foundations, and tech companies. Submit opportunities for verification inside Jomvera AI, track student saves and applications, or launch targeted campus campaign ads.
              </p>
            </div>
            {signedIn && partnerEmail && (
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#FCBC0C]">
                  Signed in as Partner
                </p>
                <p className="mt-0.5 font-extrabold text-white">{partnerEmail}</p>
              </div>
            )}
          </div>
        </section>

        {loading ? (
          <div className="mt-10 flex items-center justify-center rounded-3xl border border-neutral-200 bg-white py-20">
            <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
          </div>
        ) : !signedIn ? (
          /* Signed-Out Partner Access View */
          <section className="mt-6 grid gap-5 lg:grid-cols-5">
            <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xs sm:p-8 lg:col-span-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                Partner Access
              </span>
              <h2 className="mt-3 text-xl font-black text-neutral-950 sm:text-2xl">
                Sign in to manage verified listings &amp; campaigns
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Every submission is reviewed by Jomvera before going live to protect students from fake or expired links.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/login?next=/partners/portal"
                  className="inline-flex items-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] sm:text-sm"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Sign In to Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register?next=/partners/portal"
                  className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-6 py-3 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950 sm:text-sm"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Create Partner Account</span>
                </Link>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-2">
              {[
                {
                  icon: GraduationCap,
                  title: "Scholarship Bodies & NGOs",
                  desc: "Submit official awards, set CGPA/eligibility criteria, and earn the Verified badge inside Jomvera AI.",
                },
                {
                  icon: Building2,
                  title: "Tech Companies & Employers",
                  desc: "Post internships, graduate trainee cohorts, and hackathons — or run targeted ads via Paystack.",
                },
                {
                  icon: ShieldCheck,
                  title: "Verification-First Gate",
                  desc: "Submissions enter Pending Review first so zero scam or broken links ever reach students.",
                },
              ].map((card) => (
                <div
                  key={card.title}
                  className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-white p-4"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#C98E00]">
                    <card.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-xs font-black text-neutral-950">{card.title}</h3>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-600">
                      {card.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : (
          /* Signed-In Partner Dashboard */
          <div className="mt-6 space-y-5">
            {/* KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Total Submitted", value: stats.total, icon: Building2 },
                { label: "Pending Review", value: stats.pendingReview, icon: Clock },
                { label: "Live & Verified", value: stats.liveVerified, icon: CheckCircle2 },
                {
                  label: "Saves & Applications",
                  value: stats.totalEngagement,
                  icon: GraduationCap,
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                      {kpi.label}
                    </span>
                    <kpi.icon className="h-4 w-4 text-[#C98E00]" />
                  </div>
                  <p className="mt-1.5 text-2xl font-black tabular-nums text-neutral-950">
                    {kpi.value.toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            {toast && (
              <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>{toast}</span>
              </div>
            )}
            {errorMsg && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1 text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => setActiveTab("submissions")}
                  className={`cursor-pointer rounded-full px-4 py-1.5 transition ${
                    activeTab === "submissions"
                      ? "bg-neutral-950 text-[#FCBC0C]"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  My Submissions ({submissions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("applicants")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                    activeTab === "applicants"
                      ? "bg-neutral-950 text-[#FCBC0C]"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Applicants ({applicants.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("submit")}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                    activeTab === "submit"
                      ? "bg-neutral-950 text-[#FCBC0C]"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Submit Opportunity</span>
                </button>
              </div>
            </div>

            {activeTab === "submissions" ? (
              <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xs">
                {submissions.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-[#C98E00]">
                      <GraduationCap className="h-6 w-6" />
                    </div>
                    <h3 className="mt-3 text-base font-black text-neutral-950">
                      No submissions yet
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-xs text-neutral-600">
                      Submit your scholarship, grant, fellowship, internship, or hackathon for verification inside Jomvera AI.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab("submit")}
                      className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-black text-neutral-950 hover:bg-[#eab00a]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Submit Your First Opportunity</span>
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-xs">
                      <thead className="border-b border-[#F5B800] bg-[#FEF9E7] text-[11px] font-extrabold uppercase tracking-wider text-neutral-900">
                        <tr>
                          <th className="px-4 py-3">Opportunity</th>
                          <th className="px-4 py-3">Type</th>
                          <th className="px-4 py-3">Deadline</th>
                          <th className="px-4 py-3">Review Status</th>
                          <th className="px-4 py-3 text-right">Saves</th>
                          <th className="px-4 py-3 text-right">Applications</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {submissions.map((item) => {
                          const badge = REVIEW_BADGE[item.reviewStatus];
                          return (
                            <tr key={item.id} className="bg-white">
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  {(item.logo_url || item.cover_url) && (
                                    /* eslint-disable-next-line @next/next/no-img-element */
                                    <img
                                      src={item.logo_url || item.cover_url || ""}
                                      alt={item.sponsor}
                                      className="h-9 w-9 shrink-0 rounded-xl border border-neutral-200 bg-white object-contain p-0.5"
                                    />
                                  )}
                                  <div>
                                    <p className="font-extrabold text-neutral-950">{item.title}</p>
                                    <p className="text-[11px] text-neutral-500">
                                      {item.sponsor} · {item.reward}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-neutral-700">
                                <span className="font-bold">{item.category}</span>
                                <span className="block text-[10px] capitalize text-neutral-500">
                                  {item.pillar}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-neutral-600">
                                {item.deadline || "Check portal"}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                                {item.link_status && (
                                  <span className="mt-1 block text-[10px] text-neutral-500">
                                    URL: {item.link_status}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-black tabular-nums text-neutral-900">
                                {item.savedCount}
                              </td>
                              <td className="px-4 py-3 text-right font-black tabular-nums text-neutral-900">
                                {item.applicationsCount}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-end gap-2">
                                  {item.external_url && (
                                    <a
                                      href={item.external_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:border-neutral-950"
                                    >
                                      <span>Link</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                  {item.reviewStatus !== "live_verified" && (
                                    <button
                                      type="button"
                                      disabled={busyId === item.id}
                                      onClick={() => void handleWithdraw(item.id)}
                                      className="inline-flex cursor-pointer items-center rounded-full border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                      title="Withdraw draft"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeTab === "applicants" ? (
              <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                  <div>
                    <h2 className="text-base font-black text-neutral-950 sm:text-lg">
                      Live Applicant Status Updates
                    </h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      End the scholarship radio-silence black hole: update shortlisted, interview, awarded, or not-selected statuses here and each student is notified instantly inside their Jomvera Application Tracker.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-extrabold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    No private Vault docs exposed
                  </span>
                </div>

                {applicants.length === 0 ? (
                  <div className="px-6 py-14 text-center">
                    <Users className="mx-auto h-7 w-7 text-neutral-400" />
                    <p className="mt-2 text-sm font-black text-neutral-950">
                      No tracked applicants yet
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-xs text-neutral-500">
                      Once your opportunity is approved &amp; verified, students who click <strong>Save &amp; Track</strong> inside Jomvera AI will appear here so you can post live status updates.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {applicants.map((app) => {
                      const selectedStatus =
                        statusDrafts[app.id] ||
                        (APPLICANT_STATUS_OPTIONS.some((o) => o.value === app.status)
                          ? app.status
                          : "submitted");
                      return (
                        <article
                          key={app.id}
                          className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-black text-neutral-950">
                                  {app.studentName}
                                </p>
                                <span className="text-xs font-semibold text-neutral-500">
                                  @{app.studentHandle}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                                    APPLICANT_BADGE[app.status] || "bg-neutral-100 text-neutral-700"
                                  }`}
                                >
                                  {app.status === "interview"
                                    ? "Shortlisted / Interview"
                                    : app.status === "rejected"
                                      ? "Not Selected"
                                      : app.status.replace(/_/g, " ")}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] font-semibold text-neutral-600">
                                {app.opportunityTitle} · {app.campus} · {app.course}
                                {app.academicLevel ? ` (${app.academicLevel})` : ""} · CGPA:{" "}
                                {app.cgpa}
                              </p>
                              {app.partnerNote && (
                                <p className="mt-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-900">
                                  {app.partnerNote}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                            <select
                              value={selectedStatus}
                              onChange={(e) =>
                                setStatusDrafts((prev) => ({
                                  ...prev,
                                  [app.id]: e.target.value,
                                }))
                              }
                              className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-900 outline-none focus:border-neutral-950"
                            >
                              {APPLICANT_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            <input
                              placeholder="Optional note (e.g. Check email for CBT test link on Friday)"
                              value={noteDrafts[app.id] ?? ""}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [app.id]: e.target.value,
                                }))
                              }
                              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 outline-none focus:border-neutral-950"
                            />

                            <button
                              type="button"
                              disabled={busyId === `app-${app.id}`}
                              onClick={() => void handleUpdateApplicantStatus(app)}
                              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60"
                            >
                              {busyId === `app-${app.id}` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              <span>Update &amp; Notify</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs sm:p-7"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-100 pb-4">
                  <div>
                    <h2 className="text-lg font-black text-neutral-950">
                      Submit an Opportunity for Verification
                    </h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      Listings stay in Pending Review until Jomvera verifies your official application URL and eligibility details.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-extrabold text-amber-900">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#C98E00]" />
                    Zero-Scam Verification Gate
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Organisation Type
                    </label>
                    <select
                      value={form.partnerType}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          partnerType: e.target.value as typeof p.partnerType,
                        }))
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs font-bold text-neutral-950 outline-none focus:border-neutral-950"
                    >
                      <option value="scholarship_body">Scholarship Body / Foundation / NGO</option>
                      <option value="tech_company">Tech Company / Fintech / Employer</option>
                      <option value="edtech_employer">EdTech / Bootcamp / Study-Abroad</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Opportunity Pillar
                    </label>
                    <select
                      value={form.pillar}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          pillar: e.target.value as typeof p.pillar,
                          category:
                            e.target.value === "careers"
                              ? "Internship"
                              : e.target.value === "earnings"
                                ? "Hackathon / Prize"
                                : "Scholarship",
                        }))
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs font-bold text-neutral-950 outline-none focus:border-neutral-950"
                    >
                      <option value="education">Education (Scholarship / Grant / Fellowship)</option>
                      <option value="careers">Careers (Internship / Graduate Role / Training)</option>
                      <option value="earnings">Earnings (Hackathon / Competition / Prize)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Opportunity Category / Type
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          category: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs font-bold text-neutral-950 outline-none focus:border-neutral-950"
                    >
                      <option value="Scholarship">Scholarship</option>
                      <option value="Grant">Grant / Seed Funding</option>
                      <option value="Internship">Internship</option>
                      <option value="Graduate Trainee / Job">Graduate Trainee / Entry Job</option>
                      <option value="Fellowship">Fellowship / Leadership Program</option>
                      <option value="Hackathon / Challenge">Hackathon / Challenge</option>
                      <option value="Bootcamp / Certification">Bootcamp / Certification</option>
                      <option value="Conference / Travel Grant">Conference / Travel Grant</option>
                      <option value="NYSC / Research">NYSC / PPA / Research Assistantship</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Opportunity Title *
                    </label>
                    <input
                      required
                      placeholder="e.g. 2027 Undergraduate STEM Scholarship"
                      value={form.title}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Sponsor / Organisation Name *
                    </label>
                    <input
                      required
                      placeholder="e.g. MTN Foundation / Paystack"
                      value={form.sponsor}
                      onChange={(e) => setForm((p) => ({ ...p, sponsor: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Award / Funding / Stipend *
                    </label>
                    <input
                      required
                      placeholder="e.g. ₦300,000/yr · Full Tuition + Stipend"
                      value={form.reward}
                      onChange={(e) => setForm((p) => ({ ...p, reward: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Funding Type
                    </label>
                    <select
                      value={form.fundingType}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          fundingType: e.target.value as typeof p.fundingType,
                        }))
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs font-bold text-neutral-950 outline-none focus:border-neutral-950"
                    >
                      <option value="fully_funded">Fully Funded</option>
                      <option value="partially_funded">Partially Funded</option>
                      <option value="grant">Grant</option>
                      <option value="paid_internship">Paid Internship / Role</option>
                      <option value="prize">Prize / Competition</option>
                      <option value="unknown">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Location / Eligible Countries *
                    </label>
                    <input
                      required
                      placeholder="e.g. Nigeria · Remote · UK"
                      value={form.location}
                      onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Min CGPA (5.0 scale, optional)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="5"
                      placeholder="e.g. 3.50"
                      value={form.minCgpa5}
                      onChange={(e) => setForm((p) => ({ ...p, minCgpa5: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Deadline Text *
                    </label>
                    <input
                      required
                      placeholder="e.g. May 30, 2027 · Rolling"
                      value={form.deadline}
                      onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Exact Closing Date (optional)
                    </label>
                    <input
                      type="date"
                      value={form.deadlineAt}
                      onChange={(e) => setForm((p) => ({ ...p, deadlineAt: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Official Application URL *
                    </label>
                    <input
                      required
                      type="url"
                      placeholder="https://official-organisation.org/apply"
                      value={form.externalUrl}
                      onChange={(e) => setForm((p) => ({ ...p, externalUrl: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  {/* Brand Logo & Cover Image Uploads (Shown in Jomvera AI Chat & Verified Matches) */}
                  <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5">
                    <label className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-neutral-800">
                      <span>Organisation Logo (optional)</span>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-800 hover:border-neutral-950">
                        {uploadingKind === "logo" ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3 w-3 text-[#C98E00]" />
                        )}
                        <span>{uploadingKind === "logo" ? "Uploading..." : "Upload Logo"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => void handleImageUpload(e.target.files?.[0], "logo")}
                        />
                      </label>
                    </label>
                    <input
                      type="url"
                      placeholder="Or paste logo URL (https://...)"
                      value={form.logoUrl}
                      onChange={(e) => setForm((p) => ({ ...p, logoUrl: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                    {form.logoUrl && (
                      <div className="mt-2.5 flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={form.logoUrl}
                          alt="Logo preview"
                          className="h-11 w-11 rounded-xl border border-neutral-200 bg-white object-contain p-1"
                        />
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, logoUrl: "" }))}
                          className="cursor-pointer text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5">
                    <label className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-neutral-800">
                      <span>Cover Photo / Banner (optional)</span>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-800 hover:border-neutral-950">
                        {uploadingKind === "cover" ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3 w-3 text-[#C98E00]" />
                        )}
                        <span>{uploadingKind === "cover" ? "Uploading..." : "Upload Cover"}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => void handleImageUpload(e.target.files?.[0], "cover")}
                        />
                      </label>
                    </label>
                    <input
                      type="url"
                      placeholder="Or paste cover image URL (https://...)"
                      value={form.coverUrl}
                      onChange={(e) => setForm((p) => ({ ...p, coverUrl: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                    {form.coverUrl && (
                      <div className="mt-2.5 flex items-center gap-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={form.coverUrl}
                          alt="Cover preview"
                          className="h-12 w-24 rounded-xl border border-neutral-200 bg-white object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, coverUrl: "" }))}
                          className="cursor-pointer text-[11px] font-bold text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Summary &amp; Benefits *
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="Explain what this scholarship/opportunity covers and who should apply."
                      value={form.summary}
                      onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-extrabold text-neutral-800">
                      Eligibility Criteria (one per line)
                    </label>
                    <textarea
                      rows={3}
                      placeholder={"Nigerian citizen\nCurrently enrolled in 200L–400L\nMinimum CGPA of 3.5/5.0"}
                      value={form.eligibilityText}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, eligibilityText: e.target.value }))
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
                    />
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-5">
                  <p className="text-[11px] text-neutral-500">
                    Want featured placement inside Jomvera AI + PDF campaign reporting?{" "}
                    <Link
                      href="/partners#request-form"
                      className="font-bold text-neutral-900 underline underline-offset-2"
                    >
                      Request a Partner Pack
                    </Link>
                    .
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#eab00a] disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-4 w-4" />
                    )}
                    <span>{submitting ? "Checking URL & Submitting..." : "Submit for Verification"}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
