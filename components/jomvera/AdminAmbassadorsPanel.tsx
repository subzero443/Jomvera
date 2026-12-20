"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  exportAmbassadorLetterPdf,
  type AmbassadorPdfApplication,
} from "@/lib/admin/export-ambassador-pdf";
import {
  Award,
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  RefreshCw,
  XCircle,
} from "lucide-react";

export default function AdminAmbassadorsPanel() {
  const [applications, setApplications] = useState<AmbassadorPdfApplication[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [feedbackMsg, setFeedbackMsg] = useState<{
    text: string;
    gmailUrl?: string | null;
  } | null>(null);

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/ambassadors", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        applications?: AmbassadorPdfApplication[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to load ambassador applications.");
      }
      setApplications(data.applications || []);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to load ambassador applications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadApplications();
  }, [loadApplications]);

  const handleUpdateStatus = async (
    id: string,
    status: "approved" | "rejected"
  ) => {
    setBusyId(id);
    setErrorMsg("");
    setFeedbackMsg(null);
    try {
      const res = await fetch("/api/admin/ambassadors", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        application?: AmbassadorPdfApplication;
        emailSent?: boolean;
        gmailUrl?: string | null;
        error?: string;
      };
      if (!res.ok || !data.application) {
        throw new Error(data.error || "Unable to update application.");
      }

      setApplications((prev) =>
        prev.map((item) => (item.id === id ? data.application! : item))
      );

      setFeedbackMsg({
        text: data.emailSent
          ? `Application ${status} and email update sent to ${data.application.email}.`
          : `Application ${status}. Use the Gmail link to send the email update to ${data.application.email}.`,
        gmailUrl: data.emailSent ? null : data.gmailUrl || null,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to update application."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
              <Award className="h-3.5 w-3.5" />
              <span>Campus Ambassadors</span>
            </span>
            <h2 className="mt-2.5 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
              Ambassador Applications
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Approve or reject applicants, email them updates, and download the
              official printable PDF appointment letter (with Jomvera&apos;s
              italic <em>J</em> signature on the left and a blank signature line
              on the right).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadApplications()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs font-extrabold text-neutral-800 transition hover:border-neutral-950"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800"
          >
            {errorMsg}
          </p>
        )}

        {feedbackMsg && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
            <span>{feedbackMsg.text}</span>
            {feedbackMsg.gmailUrl && (
              <a
                href={feedbackMsg.gmailUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]"
              >
                <Mail className="h-3 w-3" />
                <span>Send Email via Gmail</span>
              </a>
            )}
          </div>
        )}
      </section>

      {loading ? (
        <div className="flex items-center justify-center rounded-3xl border border-neutral-200 bg-white py-14 text-xs font-bold text-neutral-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading ambassador applications...
        </div>
      ) : applications.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-neutral-300 bg-white py-14 text-center">
          <Award className="mx-auto h-7 w-7 text-neutral-300" />
          <p className="mt-2 text-sm font-extrabold text-neutral-800">
            No ambassador applications yet
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            Applications submitted from the public website footer will appear
            here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app) => {
            const isBusy = busyId === app.id;
            const statusClass =
              app.status === "approved"
                ? "bg-emerald-100 text-emerald-800"
                : app.status === "rejected"
                  ? "bg-rose-100 text-rose-800"
                  : "bg-amber-100 text-amber-900";

            return (
              <article
                key={app.id}
                className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-black text-neutral-950">
                        {app.full_name}
                      </h3>
                      <span className="text-xs font-bold text-neutral-500">
                        @{app.username}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${statusClass}`}
                      >
                        {app.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-neutral-600">
                      {app.campus} · {app.email} · {app.phone}
                    </p>
                    {app.social_link && (
                      <p className="mt-0.5 text-[11px] font-semibold text-[#CA8A04]">
                        Social: {app.social_link}
                      </p>
                    )}
                  </div>

                  <span className="text-[11px] font-semibold text-neutral-400">
                    {new Date(app.created_at).toLocaleDateString("en-NG", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                </div>

                <p className="mt-3 rounded-2xl bg-[#FAFAF8] px-3.5 py-2.5 text-xs leading-relaxed text-neutral-700">
                  {app.motivation}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {app.status !== "approved" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleUpdateStatus(app.id, "approved")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  )}

                  {app.status !== "rejected" && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleUpdateStatus(app.id, "rejected")}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-extrabold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  )}

                  {app.status === "approved" && (
                    <button
                      type="button"
                      onClick={() => exportAmbassadorLetterPdf(app)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-black text-neutral-950 transition hover:bg-[#e5aa06]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download PDF Letter</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
