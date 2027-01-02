"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckSquare, Clock, Copy, Loader2, Sparkles, X } from "lucide-react";

export interface PrepKitTarget {
  title: string;
  sponsor: string;
  deadline: string;
  summary: string;
  requiredDocs: string[];
}

interface PrepKitPayload {
  checklist: string[];
  essayBreakdown: Array<{ prompt: string; howToAnswer: string }>;
  refereeEmail: { subject: string; body: string };
  timeline: Array<{ stage: string; when: string; action: string }>;
}

export default function AiPrepKitModal({
  target,
  onClose,
}: {
  target: PrepKitTarget | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [kit, setKit] = useState<PrepKitPayload | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError("");
      setKit(null);
      try {
        const res = await fetch("/api/ai/prep-kit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(target),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setError(data.error || "Unable to generate Prep Kit.");
          return;
        }
        setKit(data.kit);
      } catch {
        if (!cancelled) setError("Network error while building Prep Kit.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    const t = window.setTimeout(() => void load(), 0);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [target]);

  if (!target) return null;

  const copyReferee = () => {
    if (!kit) return;
    void navigator.clipboard.writeText(
      `Subject: ${kit.refereeEmail.subject}\n\n${kit.refereeEmail.body}`
    );
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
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
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF08A] px-2.5 py-0.5 text-[10px] font-black uppercase text-neutral-950">
                <Sparkles className="h-3 w-3" />
                <span>One-Click Application Prep Kit</span>
              </span>
              <h2 className="mt-1.5 truncate text-base font-black text-neutral-950 sm:text-lg dark:text-white">
                {target.title}
              </h2>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
                <span>{target.sponsor}</span>
                <span>·</span>
                <Clock className="h-3 w-3 text-[#C98E00]" />
                <span>{target.deadline}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Prep Kit"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-300"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs font-bold text-neutral-500">
              <Loader2 className="h-6 w-6 animate-spin text-[#C98E00]" />
              <span>Building your tailored checklist, prompts &amp; referee email…</span>
            </div>
          ) : error ? (
            <p className="mt-4 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700">
              {error}
            </p>
          ) : kit ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-neutral-500">
                  Document Checklist
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {kit.checklist.map((item, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 rounded-xl border border-neutral-200/80 bg-[#FAFAF8] px-3 py-2 text-xs text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
                    >
                      <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {kit.essayBreakdown.length > 0 && (
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-neutral-500">
                    Essay Prompt Breakdown
                  </p>
                  <div className="mt-2 space-y-2">
                    {kit.essayBreakdown.map((eb, i) => (
                      <div key={i} className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-3 text-xs dark:border-amber-500/20 dark:bg-amber-500/5">
                        <p className="font-black text-neutral-950 dark:text-white">{eb.prompt}</p>
                        <p className="mt-1 text-neutral-600 dark:text-neutral-300">{eb.howToAnswer}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-black uppercase tracking-wider text-neutral-500">
                    Referee Request Email
                  </p>
                  <button
                    type="button"
                    onClick={copyReferee}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-neutral-950 px-3 py-1 text-[10px] font-black text-[#FCBC0C]"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? "Copied!" : "Copy Email"}</span>
                  </button>
                </div>
                <div className="mt-2 rounded-xl border border-neutral-200 bg-[#FAFAF8] p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
                  <p className="font-extrabold text-neutral-950 dark:text-white">
                    Subject: {kit.refereeEmail.subject}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap leading-relaxed text-neutral-700 dark:text-neutral-300">
                    {kit.refereeEmail.body}
                  </p>
                </div>
              </div>

              {kit.timeline.length > 0 && (
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider text-neutral-500">
                    Action Timeline
                  </p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {kit.timeline.map((t, i) => (
                      <div key={i} className="rounded-xl border border-neutral-200/80 px-3 py-2 text-xs dark:border-neutral-800">
                        <span className="font-black text-[#9A6700] dark:text-[#FCBC0C]">
                          {t.stage} · {t.when}
                        </span>
                        <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">{t.action}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
