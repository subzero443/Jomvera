"use client";

import React, { useEffect, useState } from "react";
import {
  Upload,
  FileText,
  Trash2,
  Download,
  Sparkles,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import {
  exportDraftDocx,
  exportDraftPdf,
} from "@/lib/opportunities/export-draft-docs";
import AiSopGraderCard from "@/components/jomvera/AiSopGraderCard";
import AiAtsCvMatcherCard from "@/components/jomvera/AiAtsCvMatcherCard";
import AiOutreachToolsCard from "@/components/jomvera/AiOutreachToolsCard";

interface VaultDocument {
  id: string;
  docType: string;
  fileName: string;
  sizeBytes: number;
  extracted: { extractedFacts?: string[]; requirementsFound?: string[] };
  review: { summary?: string; recommendations?: string[] };
  missingDocs: string[];
  downloadUrl: string | null;
  createdAt: string;
}

const DRAFT_TYPES = [
  { value: "sop", label: "Statement of Purpose (SOP)" },
  { value: "personal_statement", label: "Personal Statement" },
  { value: "motivation_letter", label: "Motivation Letter" },
  { value: "scholarship_essay", label: "Scholarship Essay" },
  { value: "cv", label: "CV / Resume" },
  { value: "recommendation_letter", label: "Recommendation Letter Draft" },
];

export default function AiDocumentVaultTab({
  initialTarget,
}: {
  initialTarget?: { title: string; sponsor: string } | null;
}) {
  const [docs, setDocs] = useState<VaultDocument[]>([]);
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadType, setUploadType] = useState("transcript");
  const [statusMsg, setStatusMsg] = useState("");

  // Inline Application Document Studio (zero popups!)
  const [draftKind, setDraftKind] = useState("sop");
  const [targetTitle, setTargetTitle] = useState(initialTarget?.title || "");
  const [sponsor, setSponsor] = useState(initialTarget?.sponsor || "");
  const [essayPrompt, setEssayPrompt] = useState("");
  const [regenNotes, setRegenNotes] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftTips, setDraftTips] = useState<string[]>([]);
  const [drafting, setDrafting] = useState(false);

  const loadVault = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai/documents", { cache: "no-store" });
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      setDocs(data.documents || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/ai/documents", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setAuthenticated(Boolean(data.authenticated));
        setDocs(data.documents || []);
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

  const handleUpload = async (file: File) => {
    setUploading(true);
    setStatusMsg("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("docType", uploadType);
      const res = await fetch("/api/ai/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "Upload failed.");
        return;
      }
      setStatusMsg(`Saved & analyzed "${file.name}" securely in your private vault.`);
      await loadVault();
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/ai/documents?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const handleGenerateDraft = async (isRegen = false) => {
    setDrafting(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: draftKind,
          targetTitle: targetTitle || "Scholarship Application",
          sponsor,
          prompt: essayPrompt,
          regenerateNotes: isRegen ? regenNotes : "",
          useSavedProfile: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.draft) {
        setStatusMsg(data.error || "Unable to draft document.");
        return;
      }
      setDraftSubject(data.draft.subject);
      setDraftBody(data.draft.body);
      setDraftTips(data.draft.tips || []);
    } finally {
      setDrafting(false);
    }
  };

  const handleExport = async (format: "pdf" | "docx") => {
    if (!draftBody.trim()) return;
    const payload = {
      kind: (draftKind === "recommendation_letter" ? "referee_email" : "sop") as
        | "sop"
        | "referee_email",
      subject: draftSubject || `${draftKind} — ${targetTitle}`,
      body: draftBody,
      opportunityTitle: targetTitle || "Scholarship Application",
      sponsor: sponsor || "",
      deadline: "",
    };
    const emptyProfile = {
      country: "",
      institution: "",
      academicLevel: "",
      course: "",
      cgpa: "",
      cgpaScale: "5.00" as const,
      interests: "",
      preferredFunding: "",
    };
    if (format === "pdf") {
      await exportDraftPdf(payload, emptyProfile);
    } else {
      await exportDraftDocx(payload, emptyProfile);
    }
  };

  return (
    <div className="space-y-5">
      {statusMsg && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          {statusMsg}
        </div>
      )}

      {/* SOP & Essay Readiness Grader (Feature #3) */}
      <AiSopGraderCard defaultScholarship={initialTarget?.title || ""} />

      {/* ATS CV Matcher & Bullet Rewriter */}
      <AiAtsCvMatcherCard defaultTitle={initialTarget?.title || ""} />

      {/* Coursera / Tech Financial Aid & Cold-Email Studio */}
      <AiOutreachToolsCard />

      {/* Inline Application Document Studio */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <h2 className="flex items-center gap-2 text-base font-black text-neutral-950 dark:text-white">
          <Sparkles className="h-4 w-4 text-[#E5A00D]" />
          <span>AI Application Document Studio</span>
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          Generates drafts from your real Student Profile — never fabricates achievements, grades, or stories. Edit inline and export PDF or Word (.docx).
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <select
            value={draftKind}
            onChange={(e) => setDraftKind(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-bold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          >
            {DRAFT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={targetTitle}
            onChange={(e) => setTargetTitle(e.target.value)}
            placeholder="Target scholarship (e.g. Chevening)"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
          <input
            type="text"
            value={sponsor}
            onChange={(e) => setSponsor(e.target.value)}
            placeholder="Sponsor (optional)"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
          <textarea
            rows={2}
            value={essayPrompt}
            onChange={(e) => setEssayPrompt(e.target.value)}
            placeholder="Optional specific essay prompt or guidelines..."
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none sm:col-span-3 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={drafting}
            onClick={() => void handleGenerateDraft(false)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2 text-xs font-extrabold text-[#FCBC0C]"
          >
            {drafting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>{drafting ? "Generating..." : "Generate Draft"}</span>
          </button>
        </div>

        {draftBody && (
          <div className="mt-4 space-y-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 dark:border-neutral-700 dark:bg-neutral-900">
            <input
              type="text"
              value={draftSubject}
              onChange={(e) => setDraftSubject(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-extrabold outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            />
            <textarea
              rows={12}
              value={draftBody}
              onChange={(e) => setDraftBody(e.target.value)}
              className="w-full rounded-xl border border-neutral-200 bg-white p-3 text-xs leading-relaxed outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
            />
            {draftTips.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] text-neutral-600 dark:text-neutral-300">
                {draftTips.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={regenNotes}
                onChange={(e) => setRegenNotes(e.target.value)}
                placeholder="Refine draft (e.g. shorter, stronger opening)..."
                className="min-w-[200px] flex-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] outline-none dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => void handleGenerateDraft(true)}
                disabled={drafting}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-bold text-neutral-800 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Regenerate</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport("pdf")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]"
              >
                <Download className="h-3 w-3" />
                <span>PDF (A4)</span>
              </button>
              <button
                type="button"
                onClick={() => void handleExport("docx")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-950 dark:border-[#FCBC0C] dark:text-[#FCBC0C]"
              >
                <Download className="h-3 w-3" />
                <span>Word (.docx)</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Private Document Vault */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-black text-neutral-950 dark:text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Private Document Vault &amp; AI Analysis</span>
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Private encrypted Supabase Storage — only you can access your files via expiring links (max 5 MB).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={uploadType}
              onChange={(e) => setUploadType(e.target.value)}
              className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[11px] font-bold dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <option value="transcript">Transcript</option>
              <option value="cv">CV / Resume</option>
              <option value="certificate">Certificate</option>
              <option value="guideline">Scholarship Guideline</option>
              <option value="sop">SOP / Essay</option>
              <option value="recommendation">Recommendation</option>
              <option value="other">Other</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]">
              {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              <span>{uploading ? "Analyzing..." : "Upload File"}</span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUpload(f);
                  e.currentTarget.value = "";
                }}
              />
            </label>
          </div>
        </div>

        {loading ? (
          <p className="py-8 text-center text-xs text-neutral-400">Loading private vault...</p>
        ) : authenticated === false ? (
          <p className="py-8 text-center text-xs text-neutral-500">
            Sign in to upload transcripts, CVs, certificates, and scholarship guidelines privately.
          </p>
        ) : docs.length === 0 ? (
          <p className="py-8 text-center text-xs text-neutral-500">
            No documents uploaded yet. Upload a PDF, image, or text file to extract requirements and detect missing items.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-4 text-xs dark:border-neutral-700 dark:bg-neutral-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#E5A00D]" />
                    <span className="font-extrabold text-neutral-950 dark:text-white">
                      {doc.fileName}
                    </span>
                    <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-[10px] font-bold uppercase text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      {doc.docType}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {doc.downloadUrl && (
                      <a
                        href={doc.downloadUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-800 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white"
                      >
                        <Download className="h-3 w-3" />
                        <span>Open</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(doc.id)}
                      className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {doc.review?.summary && (
                  <p className="mt-2 text-[11px] text-neutral-700 dark:text-neutral-300">
                    {doc.review.summary}
                  </p>
                )}
                {doc.extracted?.requirementsFound && doc.extracted.requirementsFound.length > 0 && (
                  <div className="mt-2">
                    <p className="text-[10px] font-extrabold uppercase text-emerald-700 dark:text-emerald-300">
                      Requirements Extracted
                    </p>
                    <ul className="mt-0.5 list-disc pl-4 text-[11px] text-neutral-600 dark:text-neutral-300">
                      {doc.extracted.requirementsFound.slice(0, 5).map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {doc.missingDocs.length > 0 && (
                  <div className="mt-2">
                    <p className="text-[10px] font-extrabold uppercase text-amber-700 dark:text-amber-300">
                      Missing / Suggested Items
                    </p>
                    <ul className="mt-0.5 list-disc pl-4 text-[11px] text-amber-800 dark:text-amber-200">
                      {doc.missingDocs.slice(0, 5).map((m, i) => (
                        <li key={i}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
