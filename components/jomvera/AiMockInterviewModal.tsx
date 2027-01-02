"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Loader2, Mic, Sparkles, X } from "lucide-react";

interface Evaluation {
  overallScore: number;
  clarity: number;
  structure: number;
  confidence: number;
  strengths: string[];
  improvements: string[];
  strongerExample: string;
  nextQuestion: string;
  nextFocus: string;
}

export default function AiMockInterviewModal({
  open,
  onClose,
  initialTitle = "",
  initialSponsor = "",
}: {
  open: boolean;
  onClose: () => void;
  initialTitle?: string;
  initialSponsor?: string;
}) {
  const [opportunityTitle, setOpportunityTitle] = useState(initialTitle);
  const [sponsor, setSponsor] = useState(initialSponsor);
  const [roleType, setRoleType] = useState("scholarship");
  const [questionNumber, setQuestionNumber] = useState(1);
  const [question, setQuestion] = useState("");
  const [focus, setFocus] = useState("");
  const [tip, setTip] = useState("");
  const [answer, setAnswer] = useState("");
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [upgradePrompt, setUpgradePrompt] = useState(false);

  if (!open) return null;

  const startInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opportunityTitle.trim()) return;
    setLoading(true);
    setError("");
    setEvaluation(null);
    try {
      const res = await fetch("/api/ai/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "question",
          opportunityTitle: opportunityTitle.trim(),
          sponsor: sponsor.trim(),
          roleType,
          questionNumber: 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to start mock interview.");
        return;
      }
      setQuestionNumber(1);
      setQuestion(data.question);
      setFocus(data.focus || "Interview");
      setTip(data.tip || "");
      setAnswer("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!answer.trim()) return;
    setLoading(true);
    setError("");
    setUpgradePrompt(false);
    try {
      const res = await fetch("/api/ai/mock-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "evaluate",
          opportunityTitle: opportunityTitle.trim(),
          sponsor: sponsor.trim(),
          roleType,
          questionNumber,
          question,
          answer,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not evaluate answer.");
        if (data.code === "AI_QUOTA_EXCEEDED") setUpgradePrompt(true);
        return;
      }
      setEvaluation(data.evaluation);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleNextQuestion = () => {
    if (!evaluation) return;
    setQuestionNumber((n) => n + 1);
    setQuestion(evaluation.nextQuestion);
    setFocus(evaluation.nextFocus || "Follow-up");
    setTip("Stay concise, specific, and back claims with one real outcome.");
    setAnswer("");
    setEvaluation(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/65 p-2.5 backdrop-blur-xs sm:items-center sm:p-5"
      role="presentation"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-neutral-200 bg-white shadow-2xl dark:border-neutral-800 dark:bg-[#141418]"
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]" />
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-3.5 dark:border-neutral-800">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-2.5 py-0.5 text-[10px] font-black uppercase text-[#FCBC0C]">
                <Mic className="h-3 w-3" />
                <span>Mock Interview Coach</span>
              </span>
              <h2 className="mt-1.5 text-base font-black text-neutral-950 sm:text-lg dark:text-white">
                Practice Like the Real Panel
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mock interview"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!question ? (
            <form onSubmit={startInterview} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={opportunityTitle}
                onChange={(e) => setOpportunityTitle(e.target.value)}
                placeholder="Scholarship, Fellowship or Role (e.g. Chevening, PTDF, MTN Graduate)"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={sponsor}
                  onChange={(e) => setSponsor(e.target.value)}
                  placeholder="Organisation / Sponsor (optional)"
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                />
                <select
                  value={roleType}
                  onChange={(e) => setRoleType(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs font-bold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                >
                  <option value="scholarship">Scholarship Panel</option>
                  <option value="graduate_role">Graduate Trainee Interview</option>
                  <option value="internship">Internship Interview</option>
                  <option value="fellowship">Fellowship / Leadership Panel</option>
                  <option value="hackathon">Hackathon Pitch Q&amp;A</option>
                </select>
              </div>
              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 py-3 text-xs font-black text-[#FCBC0C] disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
                <span>Start Mock Interview</span>
              </button>
            </form>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 dark:border-amber-500/25 dark:bg-amber-500/5">
                <span className="text-[10px] font-black uppercase tracking-wider text-[#9A6700] dark:text-[#FCBC0C]">
                  Question {questionNumber} · {focus}
                </span>
                <p className="mt-1.5 text-sm font-black leading-snug text-neutral-950 dark:text-white">
                  {question}
                </p>
                {tip && (
                  <p className="mt-2 text-[11px] text-neutral-600 dark:text-neutral-300">
                    Tip: {tip}
                  </p>
                )}
              </div>

              {!evaluation ? (
                <div className="space-y-3">
                  <textarea
                    rows={4}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Type your response here just as you would say it to the panel..."
                    className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-xs leading-relaxed outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                  />
                  {error && (
                    <div className="space-y-2">
                      <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{error}</p>
                      {upgradePrompt && (
                        <Link
                          href="/pricing"
                          className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-black text-[#FCBC0C]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Upgrade AI Plan</span>
                        </Link>
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setQuestion("")}
                      className="cursor-pointer rounded-full border border-neutral-200 px-4 py-2 text-xs font-bold text-neutral-600 dark:border-neutral-700 dark:text-neutral-300"
                    >
                      Change Topic
                    </button>
                    <button
                      type="button"
                      disabled={loading || answer.trim().length < 15}
                      onClick={() => void submitAnswer()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-black text-[#FCBC0C] disabled:opacity-50"
                    >
                      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                      <span>Score My Answer</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 dark:border-neutral-800 dark:bg-neutral-900/70">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { label: "Overall", val: `${evaluation.overallScore}/100` },
                      { label: "Clarity", val: `${evaluation.clarity}/10` },
                      { label: "Structure", val: `${evaluation.structure}/10` },
                      { label: "Confidence", val: `${evaluation.confidence}/10` },
                    ].map((s) => (
                      <div key={s.label} className="rounded-xl bg-white p-2.5 text-center ring-1 ring-neutral-200/80 dark:bg-[#141418] dark:ring-neutral-800">
                        <p className="text-[10px] font-bold uppercase text-neutral-500">{s.label}</p>
                        <p className="mt-0.5 text-sm font-black text-neutral-950 dark:text-[#FCBC0C]">{s.val}</p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1 text-xs">
                    {evaluation.strengths.map((st, i) => (
                      <p key={i} className="flex items-start gap-1.5 text-emerald-800 dark:text-emerald-300">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{st}</span>
                      </p>
                    ))}
                    {evaluation.improvements.map((imp, i) => (
                      <p key={i} className="text-neutral-700 dark:text-neutral-300">• {imp}</p>
                    ))}
                  </div>
                  {evaluation.strongerExample && (
                    <div className="rounded-xl border border-amber-200 bg-white p-3 text-xs dark:border-amber-500/20 dark:bg-[#141418]">
                      <p className="text-[10px] font-black uppercase text-[#9A6700] dark:text-[#FCBC0C]">Stronger STAR Framework</p>
                      <p className="mt-1 leading-relaxed text-neutral-700 dark:text-neutral-200">{evaluation.strongerExample}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 py-2.5 text-xs font-black text-[#FCBC0C]"
                  >
                    <span>Next Question</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
