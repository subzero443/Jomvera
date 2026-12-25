"use client";

import React, { useCallback, useEffect, useState } from "react";
import { buildSupportGmailUrl } from "@/lib/support";
import {
  exportPartnerAgreementPdf,
  type PartnerPdfInquiry,
} from "@/lib/admin/export-partner-pdf";
import {
  Building2,
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
} from "lucide-react";

type PartnerInquiryRow = PartnerPdfInquiry;

export default function AdminPartnersPanel() {
  const [inquiries, setInquiries] = useState<PartnerInquiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [missingTable, setMissingTable] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/partners", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        inquiries?: PartnerInquiryRow[];
        missingTable?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to load partner inquiries.");
      }
      setMissingTable(Boolean(data.missingTable));
      setInquiries(data.inquiries || []);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to load partner inquiries."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await fetch("/api/admin/partners", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as {
          inquiries?: PartnerInquiryRow[];
          missingTable?: boolean;
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || "Unable to load partner inquiries.");
        }
        setMissingTable(Boolean(data.missingTable));
        setInquiries(data.inquiries || []);
      } catch (err: unknown) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to load partner inquiries."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const handleStatusChange = async (
    id: string,
    status: "new" | "contacted" | "closed"
  ) => {
    setBusyId(id);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/partners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        inquiry?: PartnerInquiryRow;
        error?: string;
      };
      if (!res.ok || !data.inquiry) {
        throw new Error(data.error || "Unable to update status.");
      }
      setInquiries((prev) =>
        prev.map((row) => (row.id === id ? data.inquiry! : row))
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to update status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDownloadPdf = async (inq: PartnerInquiryRow) => {
    setDownloadingId(inq.id);
    setErrorMsg("");
    try {
      await exportPartnerAgreementPdf(inq);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to generate Partnership Agreement PDF."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
              <Building2 className="h-3.5 w-3.5" />
              <span>B2B Partnerships</span>
            </span>
            <h2 className="mt-2.5 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
              Partner &amp; Campaign Inquiries
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Leads submitted from{" "}
              <a
                href="/partners"
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-[#A36D00] underline"
              >
                /partners
              </a>{" "}
              for Campus Launch Packs, Featured Opportunity Drops, and Talent
              &amp; Recruitment bundles. Download the official printable PDF
              Partnership Agreement (Nunito font, blank signature lines on both
              sides) for any partner below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadInquiries()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-4 py-2 text-xs font-extrabold text-neutral-800 hover:border-neutral-950"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {missingTable && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
            Run <code>supabase/partner_inquiries.sql</code> in your Supabase SQL
            Editor to persist B2B leads here. Until then, submitted inquiries
            provide a direct Gmail send button to{" "}
            <strong>jomverasocial@gmail.com</strong>.
          </div>
        )}

        {errorMsg && !missingTable && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800"
          >
            {errorMsg}
          </p>
        )}

        {loading ? (
          <div className="mt-6 flex items-center justify-center py-10 text-neutral-500">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : inquiries.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-8 text-center text-xs font-semibold text-neutral-500">
            No B2B partner inquiries yet. Share{" "}
            <strong>/partners</strong> in pitches, LinkedIn DMs, and emails to
            start receiving campaign leads.
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {inquiries.map((inq) => {
              const whatsappDigits = inq.phone.replace(/\D/g, "");
              const statusBadge =
                inq.status === "closed"
                  ? "bg-emerald-50 text-emerald-800"
                  : inq.status === "contacted"
                    ? "bg-amber-50 text-[#A36D00]"
                    : "bg-neutral-950 text-[#FCBC0C]";
              return (
                <article
                  key={inq.id}
                  className="flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-black text-neutral-950">
                          {inq.company_name}
                        </h3>
                        <p className="text-xs font-semibold text-neutral-600">
                          {inq.contact_name} · {inq.email}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${statusBadge}`}
                      >
                        {inq.status}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
                      <span className="rounded-lg bg-white px-2.5 py-1 text-neutral-800 border border-neutral-200">
                        {inq.bundle_label}
                      </span>
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800">
                        Budget: {inq.budget_range}
                      </span>
                    </div>

                    <p className="mt-2 text-[11px] font-semibold text-neutral-500">
                      Campuses: {inq.target_campuses} · Phone: {inq.phone}
                    </p>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-neutral-700">
                      {inq.campaign_goal}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/80 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      <a
                        href={buildSupportGmailUrl({
                          subject: `Re: Jomvera Partnership — ${inq.company_name}`,
                          body: `Hi ${inq.contact_name},\n\nThanks for reaching out about ${inq.bundle_label} on Jomvera!\n\n`,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[10.5px] font-extrabold text-[#FCBC0C]"
                      >
                        <Mail className="h-3 w-3" />
                        <span>Reply Gmail</span>
                      </a>
                      {whatsappDigits && (
                        <a
                          href={`https://wa.me/${whatsappDigits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[10.5px] font-extrabold text-emerald-800"
                        >
                          <MessageCircle className="h-3 w-3" />
                          <span>WhatsApp</span>
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={downloadingId === inq.id}
                        onClick={() => void handleDownloadPdf(inq)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FCBC0C] px-3 py-1.5 text-[10.5px] font-black text-neutral-950 transition hover:bg-[#e5aa06] disabled:opacity-60"
                      >
                        {downloadingId === inq.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        <span>Agreement PDF</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {busyId === inq.id ? (
                        <Loader2 className="h-4 w-4 animate-spin text-neutral-500" />
                      ) : (
                        <>
                          {inq.status !== "contacted" && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatusChange(inq.id, "contacted")
                              }
                              className="cursor-pointer rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[10px] font-extrabold text-amber-900 hover:bg-amber-50"
                            >
                              Mark Contacted
                            </button>
                          )}
                          {inq.status !== "closed" && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleStatusChange(inq.id, "closed")
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Close Deal</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
