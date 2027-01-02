"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Loader2, Sparkles } from "lucide-react";

interface SopRubricCriterion {
  name: string;
  score: number;
  feedback: string;
}

interface SopGradeResult {
  overallScore: number;
  verdict: "Ready to Submit" | "Almost Ready" | "Needs Revision";
  wordCount: number;
  summary: string;
  criteria: SopRubricCriterion[];
  strengths: string[];
  priorityFixes: string[];
  clichesFound: string[];
}

export default function AiSopGraderCard({
  defaultScholarship = "",
}: {
  defaultScholarship?: string;
}) {
  const [text, setText] = useState("");
  const [targetScholarship, setTargetScholarship] = useState(defaultScholarship);
  const [wordLimit, setWordLimit] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [upgradePrompt, setUpgradePrompt] = useState(false);
  const [quotaLabel, setQuotaLabel] = useState<string | null>(null);
  const [result, setResult] = useState<SopGradeResult | null>(null);

  const liveWordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  const handleGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setUpgradePrompt(false);
    try {
      const res = await fetch("/api/ai/grade-sop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          targetScholarship,
          wordLimit: wordLimit ? Number.parseInt(wordLimit, 10) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to grade your SOP right now.");
        if (data.code === "AI_QUOTA_EXCEEDED") setUpgradePrompt(true);
        return;
      }
      if (data.quota && typeof data.quota.remaining === "number") {
        setQuotaLabel(
          `${data.quota.used}/${data.quota.limit} SOP grades used this month`
        );
      }
      setResult(data.result);
    } catch {
      setError("Network error while grading. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const verdictBadge =
    result?.verdict === "Ready to Submit"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : result?.verdict === "Almost Ready"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-rose-200 bg-rose-50 text-rose-800";

  return (
    <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-2xs dark:border-amber-500/25 dark:bg-[#141418]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
            <ClipboardCheck className="h-3 w-3" />
            <span>SOP &amp; Essay Readiness Grader</span>
          </span>
          <h3 className="mt-2 text-base font-black text-neutral-950 dark:text-white">
            Score Your Essay Before You Submit
          </h3>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Get a committee-style score across Clarity, Fit, Impact, Originality &amp; Word Count — with zero fabricated stories.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-bold tabular-nums text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
            {liveWordCount} words
          </span>
          {quotaLabel && (
            <span className="text-[10px] font-bold text-[#9A6700] dark:text-[#FCBC0C]">
              {quotaLabel}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={handleGrade} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            placeholder="Target scholarship (optional, e.g. Chevening)"
            value={targetScholarship}
            onChange={(e) => setTargetScholarship(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] sm:col-span-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
          <input
            type="number"
            min={100}
            max={5000}
            placeholder="Word limit (e.g. 500)"
            value={wordLimit}
            onChange={(e) => setWordLimit(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
        </div>

        <textarea
          rows={5}
          required
          placeholder="Paste your Statement of Purpose, Personal Statement, or Motivation Letter here..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-xs leading-relaxed outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
        />

        {error && (
          <div className="space-y-2">
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
            {upgradePrompt && (
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-black text-[#FCBC0C] transition hover:bg-neutral-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>View AI Plans &amp; ₦1,000 Sprint Pass</span>
              </Link>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || liveWordCount < 10}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#FCBC0C] dark:text-neutral-950"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{loading ? "Grading Essay..." : "Grade My SOP"}</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="mt-5 space-y-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 dark:border-neutral-800 dark:bg-neutral-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-black text-neutral-950 dark:text-white">
                  {result.overallScore}/100
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${verdictBadge}`}>
                  {result.verdict}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
                {result.summary}
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {result.criteria.map((c) => {
              const barColor =
                c.score >= 8
                  ? "bg-emerald-500"
                  : c.score >= 6
                    ? "bg-[#FCBC0C]"
                    : "bg-rose-500";
              return (
                <div
                  key={c.name}
                  className="rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-neutral-800 dark:bg-[#17171c]"
                >
                  <div className="flex items-center justify-between text-[10px] font-extrabold text-neutral-700 dark:text-neutral-200">
                    <span className="truncate">{c.name}</span>
                    <span>{c.score}/10</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${c.score * 10}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                    {c.feedback}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {result.strengths.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>What Works Well</span>
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-emerald-900 dark:text-emerald-100">
                  {result.strengths.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.priorityFixes.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-500/25 dark:bg-amber-500/10">
                <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 dark:text-[#FCBC0C]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Priority Fixes Before Submitting</span>
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-amber-950 dark:text-amber-100">
                  {result.priorityFixes.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {result.clichesFound.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="font-bold text-neutral-600 dark:text-neutral-300">
                Clichés spotted:
              </span>
              {result.clichesFound.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                >
                  &ldquo;{c}&rdquo;
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
