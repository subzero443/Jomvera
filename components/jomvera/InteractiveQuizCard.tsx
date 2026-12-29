"use client";

import React, { useMemo, useState } from "react";
import { Check, RotateCcw, Send, Share2, Sparkles } from "lucide-react";
import ShareResultCardModal, {
  type ShareCardPayload,
} from "@/components/jomvera/ShareResultCardModal";

export interface ParsedQuizOption {
  id: string;
  label: string;
}

export interface ParsedQuizQuestion {
  number: number;
  prompt: string;
  options: ParsedQuizOption[];
}

export interface ParsedQuizContent {
  introText: string;
  questions: ParsedQuizQuestion[];
  outroText: string;
}

function stripOuterBold(text: string): string {
  return text.replace(/^\*\*(.+)\*\*$/, "$1").trim();
}

/**
 * Extracts short interactive multiple-choice / checkbox questions from a Jomvera AI reply.
 * Supports both `- [ ] A) Option` checkboxes and numbered `1. Question?` + `A) Option` lists.
 * Returns null unless at least 1 valid question with 2+ options is detected.
 */
export function parseQuizFromContent(content: string): ParsedQuizContent | null {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const questions: ParsedQuizQuestion[] = [];
  const introLines: string[] = [];
  const outroLines: string[] = [];

  let currentQuestion: ParsedQuizQuestion | null = null;
  let hasStartedQuestions = false;
  let inOutro = false;

  const flushQuestion = () => {
    if (currentQuestion && currentQuestion.options.length >= 2) {
      questions.push(currentQuestion);
    } else if (currentQuestion) {
      // Not actually a choice question — put back into outro if we already have questions
      const fallback = `${currentQuestion.number}. ${currentQuestion.prompt}`;
      if (questions.length > 0) {
        outroLines.push(fallback);
        for (const opt of currentQuestion.options) {
          outroLines.push(`- ${opt.label}`);
        }
      } else {
        introLines.push(fallback);
      }
    }
    currentQuestion = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      if (currentQuestion && currentQuestion.options.length >= 2 && questions.length >= 0) {
        // Blank line could separate questions or signal outro — peek ahead
        let nextNonEmpty = "";
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].trim()) {
            nextNonEmpty = lines[j].trim();
            break;
          }
        }
        const nextLooksLikeQuestion =
          /^(?:\*{0,2})(?:Q(?:uestion)?\s*)?\d+[.):]\s+/i.test(nextNonEmpty) ||
          /^#{1,3}\s*(?:Q(?:uestion)?\s*)?\d+[.):]\s+/i.test(nextNonEmpty);
        const nextLooksLikeOption =
          /^[-*•]\s*\[\s?[xX]?\s?\]\s+/.test(nextNonEmpty) ||
          /^(?:[-*•]\s+)?(?:\*{0,2})[A-Ea-e][).:]\s+/.test(nextNonEmpty);

        if (!nextLooksLikeOption && !nextLooksLikeQuestion && questions.length + 1 >= 1) {
          flushQuestion();
          inOutro = true;
        }
      }
      continue;
    }

    // Match question heading: `1. ...`, `**1. ...**`, `### Q1: ...`, `Question 1: ...`
    const cleanHeading = line.replace(/^#{1,3}\s+/, "");
    const qMatch = cleanHeading.match(
      /^(?:\*{0,2})(?:Q(?:uestion)?\s*)?(\d+)[.):]\s+(.+?)(?:\*{0,2})$/i
    );

    if (qMatch && !/^[-*•]\s*\[/.test(line)) {
      const promptCandidate = stripOuterBold(qMatch[2].replace(/\*{1,2}$/, "").trim());
      // Peek ahead to confirm at least 2 options follow soon (avoids hijacking normal numbered lists)
      let optionPeekCount = 0;
      for (let j = i + 1; j < Math.min(lines.length, i + 9); j++) {
        const peek = lines[j].trim();
        if (!peek) continue;
        if (
          /^[-*•]\s*\[\s?[xX]?\s?\]\s+/.test(peek) ||
          /^(?:[-*•]\s+)?(?:\*{0,2})[A-Ea-e][).:]\s+/.test(peek)
        ) {
          optionPeekCount += 1;
        } else {
          break;
        }
      }

      if (optionPeekCount >= 2) {
        flushQuestion();
        hasStartedQuestions = true;
        inOutro = false;
        currentQuestion = {
          number: Number.parseInt(qMatch[1], 10) || questions.length + 1,
          prompt: promptCandidate,
          options: [],
        };
        continue;
      }
    }

    // Match option when inside an active question
    if (currentQuestion) {
      const checkboxMatch = line.match(/^[-*•]\s*\[\s?[xX]?\s?\]\s+(.+)$/);
      const alphaMatch = line.match(/^(?:[-*•]\s+)?(?:\*{0,2})([A-Ea-e])[).:]\s+(.+)$/);
      if (checkboxMatch) {
        const rawOpt = checkboxMatch[1].trim().replace(/\*{2}$/, "").trim();
        const optIdx = currentQuestion.options.length;
        const optId = `opt-${currentQuestion.number}-${optIdx}`;
        currentQuestion.options.push({
          id: optId,
          label: stripOuterBold(rawOpt),
        });
        continue;
      }
      if (alphaMatch) {
        const letter = alphaMatch[1].toUpperCase();
        const optText = stripOuterBold(alphaMatch[2].trim());
        currentQuestion.options.push({
          id: `opt-${currentQuestion.number}-${letter}`,
          label: `${letter}) ${optText}`,
        });
        continue;
      }

      // Line doesn't match an option
      if (currentQuestion.options.length >= 2) {
        flushQuestion();
        inOutro = true;
        outroLines.push(line);
        continue;
      }
    }

    if (!hasStartedQuestions) {
      introLines.push(line);
    } else {
      inOutro = true;
      outroLines.push(line);
    }
  }

  flushQuestion();

  // Keep inOutro meaningful
  void inOutro;

  if (questions.length === 0) return null;

  return {
    introText: introLines.join("\n").trim(),
    questions,
    outroText: outroLines.join("\n").trim(),
  };
}

export default function InteractiveQuizCard({
  questions,
  disabled = false,
  onSubmit,
}: {
  questions: ParsedQuizQuestion[];
  disabled?: boolean;
  onSubmit: (formattedMessage: string) => void;
}) {
  const [selectedByQ, setSelectedByQ] = useState<Record<number, string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(null);

  const answeredCount = useMemo(
    () => questions.filter((q) => (selectedByQ[q.number] || []).length > 0).length,
    [questions, selectedByQ]
  );

  const toggleOption = (questionNumber: number, label: string) => {
    if (submitted || disabled) return;
    setSelectedByQ((prev) => {
      const current = prev[questionNumber] || [];
      const exists = current.includes(label);
      return {
        ...prev,
        [questionNumber]: exists
          ? current.filter((item) => item !== label)
          : [...current, label],
      };
    });
  };

  const handleSubmit = () => {
    if (submitted || disabled || answeredCount === 0) return;
    const lines = questions.map((q) => {
      const picked = selectedByQ[q.number] || [];
      return `${q.number}. ${picked.length > 0 ? picked.join(", ") : "(skipped)"}`;
    });
    const message = [
      "Here are my answers:",
      ...lines,
      "",
      "Please grade my answers simply, briefly explain any I missed, and give me the next short set of questions with checkboxes.",
    ].join("\n");
    setSubmitted(true);
    onSubmit(message);
  };

  const handleNextRound = () => {
    if (disabled) return;
    onSubmit(
      "Give me another short, easy set of quiz questions on this topic using checkboxes and wait for my answers."
    );
  };

  return (
    <div className="my-2.5 rounded-2xl border border-amber-200 bg-[#FAFAF8] p-3.5 sm:p-4 dark:border-amber-500/30 dark:bg-neutral-900/70">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
          <Sparkles className="h-3 w-3" />
          <span>Quick Quiz · Check &amp; Submit</span>
        </span>
        <span className="text-[11px] font-bold tabular-nums text-neutral-600 dark:text-neutral-300">
          {answeredCount} / {questions.length} answered
        </span>
      </div>

      <div className="space-y-3.5">
        {questions.map((q) => {
          const picked = selectedByQ[q.number] || [];
          return (
            <div
              key={q.number}
              className="rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-[#17171c]"
            >
              <p className="text-[13px] font-extrabold leading-snug text-neutral-950 sm:text-[13.5px] dark:text-white">
                {q.number}. {q.prompt}
              </p>

              <div className="mt-2.5 space-y-1.5">
                {q.options.map((opt) => {
                  const checked = picked.includes(opt.label);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={submitted || disabled}
                      onClick={() => toggleOption(q.number, opt.label)}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-[12.5px] font-semibold transition sm:text-[13px] ${
                        checked
                          ? "border-[#E5A00D] bg-amber-50 text-neutral-950 dark:border-[#FCBC0C] dark:bg-amber-500/15 dark:text-white"
                          : "border-neutral-200 bg-[#FAFAF8] text-neutral-800 hover:border-[#FCBC0C] hover:bg-amber-50/40 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                      } disabled:cursor-default disabled:opacity-80`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                          checked
                            ? "border-[#E5A00D] bg-[#FCBC0C] text-neutral-950"
                            : "border-neutral-300 bg-white dark:border-neutral-600 dark:bg-neutral-800"
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[3]" />}
                      </span>
                      <span className="leading-snug">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
        {!submitted ? (
          <>
            <p className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Check your answer(s), then submit for feedback &amp; the next set.
            </p>
            <button
              type="button"
              disabled={answeredCount === 0 || disabled}
              onClick={handleSubmit}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#FCBC0C] dark:text-neutral-950"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Submit Answers</span>
            </button>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              <span>Answers submitted to Jomvera AI</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSharePayload({
                    kind: "quiz",
                    badge: "Jomvera AI Quick Quiz",
                    metric: `${answeredCount}/${questions.length}`,
                    headline: "Just completed a Jomvera AI practice quiz!",
                    subtext:
                      "Practice scholarships, interviews & coursework with short checkbox quizzes on Jomvera AI.",
                    shareCaption: `I just answered ${answeredCount}/${questions.length} on a Jomvera AI Quick Quiz! Check it out at https://jomvera.vercel.app (@JomveraHQ · @jomvera_)`,
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#FCBC0C] px-3 py-1.5 text-[11px] font-black text-neutral-950 hover:bg-[#eab00a]"
              >
                <Share2 className="h-3 w-3" />
                <span>Share Card</span>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={handleNextRound}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-900 transition hover:border-neutral-950 disabled:opacity-50 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>More Questions</span>
              </button>
            </div>
          </>
        )}
      </div>
      <ShareResultCardModal payload={sharePayload} onClose={() => setSharePayload(null)} />
    </div>
  );
}
