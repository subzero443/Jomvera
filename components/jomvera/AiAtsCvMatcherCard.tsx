"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, CheckCircle2, Copy, Loader2, Sparkles, Target } from "lucide-react";

interface AtsResult {
  score: number;
  verdict: "Strong Match" | "Good Match" | "Needs Tailoring";
  summary: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  rewrittenBullets: Array<{ original: string; improved: string; reason: string }>;
  nextSteps: string[];
}

export default function AiAtsCvMatcherCard({
  defaultTitle = "",
}: {
  defaultTitle?: string;
}) {
  const [targetTitle, setTargetTitle] = useState(defaultTitle);
  const [targetDescription, setTargetDescription] = useState("");
  const [cvText, setCvText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [upgradePrompt, setUpgradePrompt] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [result, setResult] = useState<AtsResult | null>(null);

  const handleMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setUpgradePrompt(false);
    try {
      const res = await fetch("/api/ai/ats-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvText, targetDescription, targetTitle }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to analyze CV match.");
        if (data.code === "AI_QUOTA_EXCEEDED") setUpgradePrompt(true);
        return;
      }
      setResult(data.result);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyBullet = (text: string, idx: number) => {
    void navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    window.setTimeout(() => setCopiedIdx(null), 1600);
  };

  const badgeCls =
    result?.verdict === "Strong Match"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : result?.verdict === "Good Match"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-rose-200 bg-rose-50 text-rose-800";

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#FCBC0C]">
        <Target className="h-3 w-3" />
        <span>ATS CV Matcher &amp; Bullet Rewriter</span>
      </span>
      <h3 className="mt-2 text-base font-black text-neutral-950 dark:text-white">
        Match Your CV Against Any Opportunity
      </h3>
      <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
        Paste any job, internship, fellowship, or graduate role description + your CV. Get missing keywords and stronger bullets without fabricated experience.
      </p>

      <form onSubmit={handleMatch} className="mt-4 space-y-3">
        <input
          type="text"
          value={targetTitle}
          onChange={(e) => setTargetTitle(e.target.value)}
          placeholder="Target role or program (e.g. Graduate Software Engineer Trainee)"
          className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <textarea
            rows={5}
            required
            value={targetDescription}
            onChange={(e) => setTargetDescription(e.target.value)}
            placeholder="Paste the job description, internship brief, or fellowship criteria..."
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-xs leading-relaxed outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
          <textarea
            rows={5}
            required
            value={cvText}
            onChange={(e) => setCvText(e.target.value)}
            placeholder="Paste your current CV / Resume text here..."
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-xs leading-relaxed outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
          />
        </div>

        {error && (
          <div className="space-y-2">
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </p>
            {upgradePrompt && (
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-black text-[#FCBC0C]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Upgrade AI Plan (Basic ₦2,000 · Sprint ₦1,000)</span>
              </Link>
            )}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-50 dark:bg-[#FCBC0C] dark:text-neutral-950"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Target className="h-3.5 w-3.5" />}
            <span>{loading ? "Scoring CV Match..." : "Run ATS CV Match"}</span>
          </button>
        </div>
      </form>

      {result && (
        <div className="mt-5 space-y-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 dark:border-neutral-800 dark:bg-neutral-900/70">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-2xl font-black text-neutral-950 dark:text-white">
              {result.score}%
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badgeCls}`}>
              {result.verdict}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
            {result.summary}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Matched Keywords
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {result.matchedKeywords.length > 0 ? (
                  result.matchedKeywords.map((kw) => (
                    <span key={kw} className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {kw}
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-neutral-500">None detected yet</span>
                )}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-[#FCBC0C]">
                Missing Keywords (Add if True)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {result.missingKeywords.map((kw) => (
                  <span key={kw} className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {result.rewrittenBullets.length > 0 && (
            <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
              <p className="text-[11px] font-black uppercase tracking-wider text-neutral-700 dark:text-neutral-300">
                Rewritten Impact Bullets
              </p>
              {result.rewrittenBullets.map((b, i) => (
                <div key={i} className="rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-700 dark:bg-[#141418]">
                  <p className="text-[11px] line-through text-neutral-400">{b.original}</p>
                  <div className="mt-1.5 flex items-start justify-between gap-2">
                    <p className="font-bold text-neutral-950 dark:text-white">{b.improved}</p>
                    <button
                      type="button"
                      onClick={() => copyBullet(b.improved, i)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-neutral-200 px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:border-[#FCBC0C]"
                    >
                      {copiedIdx === i ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedIdx === i ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <p className="mt-1 text-[10.5px] text-neutral-500">{b.reason}</p>
                </div>
              ))}
            </div>
          )}

          {result.nextSteps.length > 0 && (
            <ul className="space-y-1 border-t border-neutral-200 pt-3 text-[11px] text-neutral-700 dark:border-neutral-800 dark:text-neutral-300">
              {result.nextSteps.map((step, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
