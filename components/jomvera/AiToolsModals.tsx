"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  resolveOfficialSiteUrl,
  type AiOpportunityMatch,
  type StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";
import {
  exportDraftDocx,
  exportDraftPdf,
} from "@/lib/opportunities/export-draft-docs";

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

function buildInstantDraftClient(
  kind: "sop" | "referee_email",
  profile: StudentAiProfile,
  opp: { title: string; sponsor: string; reward?: string; deadline?: string }
): DraftResult {
  const inst = profile.institution || "[Your University / Institution]";
  const course = profile.course || "[Your Course / Field]";
  const cgpa = profile.cgpa
    ? `${profile.cgpa}/${profile.cgpaScale}`
    : "[Your CGPA]";
  const interests =
    profile.interests || "technology, innovation, and community impact";

  if (kind === "referee_email") {
    return {
      kind,
      subject: `Request for Recommendation Letter — ${opp.title}`,
      body: `Dear [Dr. / Prof. Lecturer's Last Name],

I hope this email finds you well. I am currently a ${profile.academicLevel || "undergraduate"} ${course} student at ${inst} (CGPA: ${cgpa}), and I enjoyed learning from your course on [Course Code / Topic].

I am applying for the ${opp.title} (${opp.sponsor}), which offers ${opp.reward || "funding support"}. Because you know my academic performance and commitment firsthand, I would be deeply grateful if you could write a brief letter of recommendation supporting my application.

The application deadline is ${opp.deadline || "[Insert Deadline]"}. To make this easy for you, I have attached my updated CV, latest transcript, and a short summary of my goals related to ${interests}.

Thank you very much for your time, guidance, and support.

Warm regards,
[Your Full Name]
[Your Matric / Student ID]
[Your Phone Number]`,
      tips: [
        "Send this at least 2 weeks before the deadline so your referee has ample time.",
        "Attach your CV and current transcript right away in the same email.",
      ],
      poweredBy: "builtin",
    };
  }

  return {
    kind,
    subject: `Statement of Purpose — ${opp.title}`,
    body: `Growing up in ${profile.country || "Nigeria"} and studying ${course} at ${inst}, I became deeply motivated by how knowledge and innovation can unlock lasting opportunities for young people and local communities. That conviction has shaped my academic journey and driven me to apply for the ${opp.title} sponsored by ${opp.sponsor}.

As a ${profile.academicLevel || "current"} student maintaining a ${cgpa} CGPA, I have consistently paired academic excellence with practical initiative. Through my coursework and interest in ${interests}, I have worked on [insert 1 specific project, research paper, or leadership role] where I achieved [insert measurable outcome or people impacted].

This opportunity (${opp.reward || "scholarship funding"}) directly aligns with my next milestone. It will enable me to deepen my technical and leadership skills, learn from peers across borders, and overcome financial barriers so I can focus fully on delivering high-impact work.

Looking ahead over the next three to five years, I aim to apply my training in ${course} to solve real challenges in ${profile.country || "Africa"} — building solutions, mentoring younger people, and giving back as a proud alumnus of the ${opp.sponsor} network. Thank you for considering my application.

Sincerely,
[Your Full Name]`,
    tips: [
      "Replace both bracketed placeholders with one real project and one clear number.",
      "Review in A4 Preview, then download as PDF or Word (.DOCX) to finalize.",
    ],
    poweredBy: "builtin",
  };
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
  const opp = match?.opportunity || null;
  const [kind, setKind] = useState<"sop" | "referee_email">(initialKind);
  const [extraNotes, setExtraNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);
  const [viewMode, setViewMode] = useState<"preview" | "edit">("preview");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<DraftResult | null>(() =>
    opp ? buildInstantDraftClient(initialKind, profile, opp) : null
  );
  const [copied, setCopied] = useState(false);

  const generateDraft = useCallback(
    async (targetKind: "sop" | "referee_email", notesOverride?: string) => {
      if (!opp) return;
      setKind(targetKind);
      setError("");
      // Immediately switch to an instant tailored draft so A4, PDF & DOCX stay usable right away
      setDraft(buildInstantDraftClient(targetKind, profile, opp));
      setLoading(true);
      try {
        const res = await fetch("/api/opportunities/ai-draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: targetKind,
            profile,
            extraNotes: notesOverride ?? extraNotes,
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
        if (res.ok && data.draft) {
          setDraft(data.draft);
        }
      } catch {
        // Keep the instant tailored A4 draft cleanly usable
      } finally {
        setLoading(false);
      }
    },
    [opp, profile, extraNotes]
  );

  // Enhance the instant A4 draft with Gemini AI in the background on open
  useEffect(() => {
    if (!opp) return;
    let active = true;
    const autoEnhance = async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/opportunities/ai-draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: initialKind,
            profile,
            extraNotes: "",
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
        };
        if (active && res.ok && data.draft) {
          setDraft(data.draft);
        }
      } catch {
        // Keep instant draft intact
      } finally {
        if (active) setLoading(false);
      }
    };
    void autoEnhance();
    return () => {
      active = false;
    };
  }, [opp, initialKind, profile]);

  if (!match || !opp) return null;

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

  const handleDownloadPdf = async () => {
    if (!draft) return;
    setExporting("pdf");
    try {
      await exportDraftPdf(
        {
          kind: draft.kind,
          subject: draft.subject,
          body: draft.body,
          opportunityTitle: opp.title,
          sponsor: opp.sponsor,
          deadline: opp.deadline,
        },
        profile
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to export PDF.");
    } finally {
      setExporting(null);
    }
  };

  const handleDownloadDocx = async () => {
    if (!draft) return;
    setExporting("docx");
    try {
      await exportDraftDocx(
        {
          kind: draft.kind,
          subject: draft.subject,
          body: draft.body,
          opportunityTitle: opp.title,
          sponsor: opp.sponsor,
          deadline: opp.deadline,
        },
        profile
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to export DOCX.");
    } finally {
      setExporting(null);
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

  const gmailHref =
    draft && draft.kind === "referee_email"
      ? `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Draft SOP or Referee Email"
      onClick={onClose}
    >
      <div
        className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-neutral-200 bg-[#F4F4F0] p-4 shadow-2xl sm:p-6"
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
              <span>Jomvera AI A4 Document Studio</span>
            </span>
            <h3 className="mt-2 truncate text-base font-black text-neutral-950 sm:text-lg">
              {opp.title}
            </h3>
            <p className="text-xs font-semibold text-neutral-600">
              {opp.sponsor} · {opp.deadline}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drafter"
            className="cursor-pointer rounded-full border border-neutral-300 bg-white p-2 text-neutral-600 hover:border-neutral-950 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode toggle + customize */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void generateDraft("sop")}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                kind === "sop"
                  ? "bg-neutral-950 text-[#FCBC0C]"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:border-neutral-950"
              }`}
            >
              Statement of Purpose
            </button>
            <button
              type="button"
              onClick={() => void generateDraft("referee_email")}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                kind === "referee_email"
                  ? "bg-neutral-950 text-[#FCBC0C]"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:border-neutral-950"
              }`}
            >
              Referee Request Email
            </button>
          </div>

          {draft && (
            <div className="inline-flex rounded-full border border-neutral-300 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-extrabold ${
                  viewMode === "preview"
                    ? "bg-neutral-950 text-[#FCBC0C]"
                    : "text-neutral-600"
                }`}
              >
                <Eye className="h-3 w-3" />
                <span>A4 Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[10.5px] font-extrabold ${
                  viewMode === "edit"
                    ? "bg-neutral-950 text-[#FCBC0C]"
                    : "text-neutral-600"
                }`}
              >
                <Edit3 className="h-3 w-3" />
                <span>Edit Text</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder="Optional details to tailor (e.g. project name, award, lecturer's course)"
            className="flex-1 rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-xs text-neutral-950 outline-none focus:border-[#FCBC0C]"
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

        {loading && !draft && (
          <div className="mt-5 flex flex-col items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white py-14 text-neutral-700 shadow-xs">
            <Loader2 className="h-6 w-6 animate-spin text-[#E5A00D]" />
            <p className="text-xs font-extrabold">
              Jomvera AI is drafting your tailored{" "}
              {kind === "sop" ? "Statement of Purpose" : "Referee Request Email"}...
            </p>
          </div>
        )}

        {draft && (
          <div className="mt-4 space-y-3">
            {/* Download & Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 shadow-2xs">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60"
              >
                {exporting === "pdf" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>Download A4 PDF</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleDownloadDocx()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2563EB] px-3.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60"
              >
                {exporting === "docx" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>Download Word (.DOCX)</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-950"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-950"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.TXT</span>
              </button>
              {gmailHref && (
                <a
                  href={gmailHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-800 hover:bg-emerald-100"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Open in Gmail</span>
                </a>
              )}
            </div>

            {viewMode === "preview" ? (
              /* Crisp White A4 Paper Pop-Card Preview (always pure white paper, even in dark mode) */
              <div className="jomvera-a4-paper mx-auto min-h-[460px] max-w-[720px] overflow-hidden rounded-xl border border-neutral-300/90 bg-white shadow-[0_18px_50px_rgba(10,10,13,0.16)]">
                <div className="h-2 w-full bg-[#FCBC0C]" />
                <div className="px-6 py-7 sm:px-11 sm:py-10">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-4">
                    <span className="text-xl font-black tracking-tight">
                      <span className="text-[#E5A00D]">Jom</span>
                      <span className="jomvera-a4-ink text-neutral-950">vera.</span>
                    </span>
                    <div className="flex items-center gap-2">
                      {loading && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          <span>Polishing with AI...</span>
                        </span>
                      )}
                      {!loading && draft.poweredBy === "gemini" && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          Enhanced by Gemini AI
                        </span>
                      )}
                      <span className="jomvera-a4-muted text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-500">
                        {draft.kind === "sop"
                          ? "Statement of Purpose · A4"
                          : "Referee Email · A4"}
                      </span>
                    </div>
                  </div>

                  <h4 className="jomvera-a4-ink mt-6 text-lg font-black leading-snug text-neutral-950 sm:text-xl">
                    {draft.subject}
                  </h4>
                  <p className="jomvera-a4-muted mt-1 text-[11px] font-semibold text-neutral-500">
                    {[
                      opp.sponsor,
                      opp.deadline ? `Deadline: ${opp.deadline}` : "",
                      profile.course
                        ? `${profile.academicLevel} · ${profile.course}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join("  ·  ")}
                  </p>

                  <div className="jomvera-a4-body mt-6 space-y-4 whitespace-pre-line text-[13.5px] leading-[1.72] text-neutral-800 sm:text-[14.5px]">
                    {draft.body}
                  </div>

                  <div className="jomvera-a4-muted mt-10 border-t border-neutral-200 pt-4 text-center text-[10.5px] font-semibold text-neutral-400">
                    Drafted with Jomvera AI · jomvera.com · Review &amp; personalize brackets before submitting
                  </div>
                </div>
              </div>
            ) : (
              /* Live Editable Subject & Body */
              <div className="space-y-2.5 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs">
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-neutral-500">
                    Title / Subject Line
                  </label>
                  <input
                    type="text"
                    value={draft.subject}
                    onChange={(e) =>
                      setDraft({ ...draft, subject: e.target.value })
                    }
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs font-bold text-neutral-950 outline-none focus:border-[#FCBC0C] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-black uppercase tracking-wider text-neutral-500">
                    Editable Document Body
                  </label>
                  <textarea
                    value={draft.body}
                    onChange={(e) =>
                      setDraft({ ...draft, body: e.target.value })
                    }
                    rows={14}
                    className="w-full resize-y rounded-xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-xs leading-relaxed text-neutral-900 outline-none focus:border-[#FCBC0C] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            )}

            {draft.tips.length > 0 && (
              <ul className="space-y-1 rounded-2xl border border-amber-200 bg-[#FFFCF0] px-4 py-3 text-[11px] font-medium text-amber-950">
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

export function ShareScholarshipModal({
  match,
  onClose,
  onSharedToFeed,
}: {
  match: AiOpportunityMatch | null;
  onClose: () => void;
  onSharedToFeed?: (oppId: string) => void;
}) {
  const [posting, setPosting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  if (!match) return null;
  const opp = match.opportunity;
  const official = resolveOfficialSiteUrl({
    sourceUrl: opp.sourceUrl,
    title: opp.title,
    sponsor: opp.sponsor,
  });
  const shareText = [
    `Opportunity Drop: ${opp.title}`,
    `Provider: ${opp.sponsor}`,
    `Funding: ${opp.reward} · Deadline: ${opp.deadline}`,
    official?.isDirect ? `Apply: ${official.url}` : "Find it on https://jomvera.com/opportunities",
    `Found with Jomvera AI (${match.matchScore}% match) #Scholarships #JomveraAI`,
  ].join("\n");

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setStatusMsg("Copied scholarship details — paste anywhere!");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatusMsg("Could not copy automatically. Select the text below.");
    }
  };

  const handlePostToFeed = async () => {
    setPosting(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: shareText,
          content_type: "text",
          media_items: [],
        }),
      });
      if (res.status === 401) {
        setStatusMsg(
          "Sign in to post directly to the Jomvera Feed — or use WhatsApp, X, or Copy below!"
        );
        return;
      }
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(d.error || "Unable to post to feed.");
      }
      setStatusMsg("Posted directly to the Jomvera Feed!");
      onSharedToFeed?.(opp.id);
    } catch (err: unknown) {
      setStatusMsg(
        err instanceof Error ? err.message : "Unable to post right now."
      );
    } finally {
      setPosting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Share Scholarship"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#FCBC0C]">
              <Share2 className="h-3 w-3" />
              <span>Share Opportunity</span>
            </span>
            <h3 className="mt-2 text-base font-black leading-snug text-neutral-950">
              {opp.title}
            </h3>
            <p className="text-xs font-semibold text-neutral-500">
              {opp.sponsor} · {opp.reward}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="cursor-pointer rounded-full border border-neutral-200 p-2 text-neutral-500 hover:border-neutral-950 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <pre className="mt-4 whitespace-pre-wrap rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 font-sans text-xs leading-relaxed text-neutral-800">
          {shareText}
        </pre>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={posting}
            onClick={() => void handlePostToFeed()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60"
          >
            {posting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Post to Jomvera Feed</span>
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-700"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>Share on WhatsApp</span>
          </a>
          <a
            href={xUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-900 hover:border-neutral-950"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Share on X</span>
          </a>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-black text-neutral-950 hover:bg-[#e5aa06]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copied ? "Copied!" : "Copy Details"}</span>
          </button>
        </div>

        {statusMsg && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950">
            {statusMsg}
          </p>
        )}
      </div>
    </div>
  );
}
