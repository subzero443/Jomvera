"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Mail,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import type {
  AiOpportunityMatch,
  StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";

interface ReviewResult {
  overallScore: number;
  summary: string;
  strengths: string[];
  improvements: string[];
  keywordGaps: string[];
  rewrittenSample: string;
  poweredBy: "gemini" | "builtin";
}

interface DraftResult {
  kind: "sop" | "referee_email";
  subject: string;
  body: string;
  tips: string[];
  poweredBy: "gemini" | "builtin";
}

export function CvStatementReviewModal({
  open,
  onClose,
  profile,
  defaultTargetTitle,
}: {
  open: boolean;
  onClose: () => void;
  profile: StudentAiProfile;
  defaultTargetTitle?: string;
}) {
  const [docType, setDocType] = useState<"cv" | "statement">("cv");
  const [targetOpportunity, setTargetOpportunity] = useState(
    defaultTargetTitle || ""
  );
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && text.trim().length < 40) {
      setError(
        "Paste at least 40 characters of your CV/statement, or attach a PDF/TXT file."
      );
      return;
    }
    setError("");
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("docType", docType);
      formData.append("text", text);
      formData.append("targetOpportunity", targetOpportunity);
      formData.append("profile", JSON.stringify(profile));
      if (file) formData.append("file", file);

      const res = await fetch("/api/opportunities/ai-review-doc", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        review?: ReviewResult;
        error?: string;
      };
      if (!res.ok || !data.review) {
        throw new Error(data.error || "Unable to review your document.");
      }
      setResult(data.review);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to review your document."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyRewrite = async () => {
    if (!result?.rewrittenSample) return;
    try {
      await navigator.clipboard.writeText(result.rewrittenSample);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="CV and Personal Statement Reviewer"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#FCBC0C]">
              <Sparkles className="h-3 w-3" />
              <span>Jomvera AI Reviewer</span>
            </span>
            <h3 className="mt-2 text-lg font-black tracking-tight text-neutral-950">
              CV &amp; Personal Statement Review
            </h3>
            <p className="mt-0.5 text-xs text-neutral-600">
              Paste your text or upload a PDF/TXT (max 4 MB) for an instant
              score, weak-bullet fixes, keyword gaps, and a rewritten upgrade.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reviewer"
            className="cursor-pointer rounded-full border border-neutral-200 p-2 text-neutral-500 hover:border-neutral-950 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div className="inline-flex rounded-full border border-neutral-200 bg-[#FAFAF8] p-1">
            {(
              [
                ["cv", "Academic CV / Resume"],
                ["statement", "Personal Statement / SOP"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setDocType(id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                  docType === id
                    ? "bg-neutral-950 text-[#FCBC0C]"
                    : "text-neutral-600 hover:text-neutral-950"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={targetOpportunity}
            onChange={(e) => setTargetOpportunity(e.target.value)}
            placeholder="Target scholarship/programme (optional, e.g. MTN Foundation Scholarship)"
            className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs font-medium text-neutral-950 outline-none focus:border-[#FCBC0C] focus:bg-white"
          />

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            placeholder={
              docType === "cv"
                ? "Paste your CV bullet points, education, experience, and achievements here..."
                : "Paste your draft Statement of Purpose or Personal Statement here..."
            }
            className="w-full resize-y rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-3 text-xs leading-relaxed text-neutral-950 outline-none focus:border-[#FCBC0C] focus:bg-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-neutral-300 bg-[#FAFAF8] px-3.5 py-2 text-[11px] font-bold text-neutral-700 hover:border-[#FCBC0C]">
              <Upload className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>{file ? file.name : "Or attach PDF / TXT (max 4 MB)"}</span>
              <input
                type="file"
                accept=".pdf,.txt,.md,application/pdf,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setFile(f);
                }}
              />
            </label>
            {file && (
              <button
                type="button"
                onClick={() => setFile(null)}
                className="cursor-pointer text-[11px] font-bold text-rose-600 hover:underline"
              >
                Remove file
              </button>
            )}

            <button
              type="submit"
              disabled={loading}
              className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#e5aa06] disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Reviewing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Review with AI</span>
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800"
          >
            {error}
          </p>
        )}

        {result && (
          <div className="mt-5 space-y-4 rounded-2xl border border-amber-200 bg-[#FFFCF0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider text-[#A36D00]">
                  Readiness Score
                </p>
                <p className="text-3xl font-black text-neutral-950">
                  {result.overallScore}
                  <span className="text-sm font-bold text-neutral-500">
                    /100
                  </span>
                </p>
              </div>
              <div className="min-w-[180px] flex-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-amber-100">
                  <div
                    className={`h-full rounded-full ${
                      result.overallScore >= 80
                        ? "bg-emerald-500"
                        : result.overallScore >= 65
                          ? "bg-[#FCBC0C]"
                          : "bg-amber-600"
                    }`}
                    style={{ width: `${result.overallScore}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs font-medium text-neutral-700">
                  {result.summary}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-white p-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                  Strengths
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-neutral-700">
                  {result.strengths.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white p-3">
                <p className="text-[10px] font-black uppercase tracking-wider text-[#A36D00]">
                  Top Fixes
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-neutral-700">
                  {result.improvements.map((item) => (
                    <li key={item} className="flex items-start gap-1.5">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5A00D]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {result.keywordGaps.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                  Add Keywords:
                </span>
                {result.keywordGaps.map((kw) => (
                  <span
                    key={kw}
                    className="rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[10.5px] font-bold text-neutral-800"
                  >
                    + {kw}
                  </span>
                ))}
              </div>
            )}

            {result.rewrittenSample && (
              <div className="rounded-xl border border-neutral-200 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-neutral-700">
                    Upgraded AI Rewrite
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleCopyRewrite()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-bold text-[#FCBC0C]"
                  >
                    {copied ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-neutral-800">
                  {result.rewrittenSample}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function DraftDocumentModal({
  match,
  initialKind,
  profile,
  onClose,
}: {
  match: AiOpportunityMatch | null;
  initialKind: "sop" | "referee_email";
  profile: StudentAiProfile;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<"sop" | "referee_email">(initialKind);
  const [extraNotes, setExtraNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<DraftResult | null>(null);
  const [copied, setCopied] = useState(false);

  if (!match) return null;
  const opp = match.opportunity;

  const generateDraft = async (targetKind: "sop" | "referee_email") => {
    setKind(targetKind);
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/opportunities/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: targetKind,
          profile,
          extraNotes,
          opportunity: {
            title: opp.title,
            sponsor: opp.sponsor,
            reward: opp.reward,
            deadline: opp.deadline,
            eligibility: opp.eligibility,
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        draft?: DraftResult;
        error?: string;
      };
      if (!res.ok || !data.draft) {
        throw new Error(data.error || "Unable to generate draft.");
      }
      setDraft(data.draft);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to generate draft."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!draft) return;
    const full = `Subject: ${draft.subject}\n\n${draft.body}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadTxt = () => {
    if (!draft) return;
    const content = `${draft.subject}\n\n${draft.body}`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Jomvera-${draft.kind === "sop" ? "SOP" : "Referee-Email"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Draft SOP or Referee Email"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#FCBC0C]">
              {kind === "sop" ? (
                <FileText className="h-3 w-3" />
              ) : (
                <Mail className="h-3 w-3" />
              )}
              <span>Jomvera AI Drafter</span>
            </span>
            <h3 className="mt-2 truncate text-base font-black text-neutral-950 sm:text-lg">
              {opp.title}
            </h3>
            <p className="text-xs font-semibold text-neutral-500">
              {opp.sponsor} · {opp.deadline}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drafter"
            className="cursor-pointer rounded-full border border-neutral-200 p-2 text-neutral-500 hover:border-neutral-950 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setKind("sop")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
              kind === "sop"
                ? "bg-neutral-950 text-[#FCBC0C]"
                : "border border-neutral-200 bg-[#FAFAF8] text-neutral-700"
            }`}
          >
            Statement of Purpose
          </button>
          <button
            type="button"
            onClick={() => setKind("referee_email")}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
              kind === "referee_email"
                ? "bg-neutral-950 text-[#FCBC0C]"
                : "border border-neutral-200 bg-[#FAFAF8] text-neutral-700"
            }`}
          >
            Referee Request Email
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder="Optional details to include (e.g. campus project, award, lecturer's course)"
            className="flex-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C] focus:bg-white"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void generateDraft(kind)}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#e5aa06] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{draft ? "Regenerate" : "Generate Draft"}</span>
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800">
            {error}
          </p>
        )}

        {draft && (
          <div className="mt-4 space-y-3 rounded-2xl border border-amber-200 bg-[#FFFCF0] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-black text-neutral-950">
                {draft.subject}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-neutral-950 px-3 py-1 text-[10.5px] font-bold text-[#FCBC0C]"
                >
                  {copied ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-[10.5px] font-bold text-neutral-800"
                >
                  <Download className="h-3 w-3" />
                  <span>.TXT</span>
                </button>
              </div>
            </div>

            <textarea
              value={draft.body}
              onChange={(e) => setDraft({ ...draft, body: e.target.value })}
              rows={11}
              className="w-full resize-y rounded-xl border border-neutral-200 bg-white p-3.5 text-xs leading-relaxed text-neutral-900 outline-none focus:border-[#FCBC0C]"
            />

            {draft.tips.length > 0 && (
              <ul className="space-y-1 text-[11px] font-medium text-amber-950">
                {draft.tips.map((tip) => (
                  <li key={tip} className="flex items-start gap-1.5">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
