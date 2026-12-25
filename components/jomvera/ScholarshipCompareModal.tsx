"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Scale,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from "lucide-react";
import {
  resolveOfficialSiteUrl,
  resolveOpportunityVisual,
  type AiOpportunityMatch,
  type StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";
import { OpportunityLogoTile } from "@/components/jomvera/OpportunityBrandVisual";

interface CompareEvaluation {
  winnerId: string;
  winnerTitle: string;
  winnerReason: string;
  attackPlan: string[];
  assessments: Array<{
    id: string;
    winProbability: "High" | "Strong" | "Competitive" | "Stretch";
    competitiveness: string;
    keyAdvantage: string;
    missingCheck: string;
    documentsSummary: string;
  }>;
  poweredBy: "gemini" | "builtin";
}

function probBadgeClass(prob: string): string {
  if (prob === "High") return "bg-emerald-100 text-emerald-800";
  if (prob === "Strong") return "bg-amber-100 text-amber-900";
  if (prob === "Competitive") return "bg-blue-100 text-blue-800";
  return "bg-neutral-100 text-neutral-700";
}

export function ScholarshipCompareModal({
  matches,
  profile,
  onClose,
}: {
  matches: AiOpportunityMatch[];
  profile: StudentAiProfile;
  onClose: () => void;
}) {
  const [evaluation, setEvaluation] = useState<CompareEvaluation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const res = await fetch("/api/opportunities/ai-compare", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile,
            opportunities: matches.map((m) => ({
              id: m.opportunity.id,
              title: m.opportunity.title,
              sponsor: m.opportunity.sponsor,
              reward: m.opportunity.reward,
              location: m.opportunity.location,
              deadline: m.opportunity.deadline,
              matchScore: m.matchScore,
              verifiedSource: m.sourceType === "verified",
              eligibility: m.opportunity.eligibility,
              minCgpa5: m.opportunity.minCgpa5 ?? null,
            })),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          comparison?: CompareEvaluation;
          error?: string;
        };
        if (!active) return;
        if (!res.ok || !data.comparison) {
          throw new Error(data.error || "Unable to compare opportunities.");
        }
        setEvaluation(data.comparison);
      } catch (err: unknown) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to compare opportunities."
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [matches, profile]);

  const byId = new Map(
    (evaluation?.assessments || []).map((item) => [item.id, item])
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Compare Scholarships Side-by-Side"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[#FCBC0C]">
              <Scale className="h-3 w-3" />
              <span>AI Comparison Matrix &amp; Win Coach</span>
            </span>
            <h3 className="mt-2 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
              Side-by-Side Scholarship Comparison ({matches.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="cursor-pointer rounded-full border border-neutral-200 p-2 text-neutral-500 hover:border-neutral-950 hover:text-neutral-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* AI Priority Coach Banner */}
        <div className="mt-4 rounded-2xl border border-amber-200 bg-[#FFFCF0] p-4">
          {loading ? (
            <p className="flex items-center gap-2 text-xs font-bold text-neutral-700">
              <Loader2 className="h-4 w-4 animate-spin text-[#E5A00D]" />
              <span>Jomvera AI Coach is evaluating your win probabilities...</span>
            </p>
          ) : error ? (
            <p className="text-xs font-bold text-rose-700">{error}</p>
          ) : evaluation ? (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Trophy className="h-4 w-4 text-[#E5A00D]" />
                <p className="text-xs font-black text-neutral-950 sm:text-sm">
                  Apply First: {evaluation.winnerTitle}
                </p>
                {evaluation.poweredBy === "gemini" && (
                  <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-[#FCBC0C]">
                    Gemini AI Coach
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-700">
                {evaluation.winnerReason}
              </p>
              {evaluation.attackPlan.length > 0 && (
                <ul className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  {evaluation.attackPlan.map((step, idx) => (
                    <li
                      key={step}
                      className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-white px-2.5 py-2 text-[11px] font-medium text-neutral-800"
                    >
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] text-[10px] font-black text-neutral-950">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {/* Matrix Grid */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 overflow-hidden rounded-2xl border border-neutral-200 text-left text-xs">
            <thead>
              <tr className="bg-[#FAFAF8]">
                <th className="w-36 border-b border-r border-neutral-200 p-3 text-[10px] font-black uppercase tracking-wider text-neutral-500">
                  Criteria
                </th>
                {matches.map((m) => {
                  const opp = m.opportunity;
                  const visual = resolveOpportunityVisual({
                    mediaImage: opp.mediaImage,
                    aiCategory: opp.aiCategory,
                    title: opp.title,
                    sponsor: opp.sponsor,
                    sourceUrl: opp.sourceUrl,
                  });
                  const isWinner = evaluation?.winnerId === opp.id;
                  return (
                    <th
                      key={opp.id}
                      className={`border-b border-neutral-200 p-3 align-top last:border-r-0 ${
                        isWinner ? "bg-amber-50/60" : ""
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <OpportunityLogoTile
                          visual={visual}
                          alt={opp.sponsor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          {isWinner && (
                            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[9.5px] font-black text-neutral-950">
                              <Sparkles className="h-2.5 w-2.5" />
                              Top Priority
                            </span>
                          )}
                          <p className="line-clamp-2 text-xs font-black text-neutral-950">
                            {opp.shortTitle || opp.title}
                          </p>
                          <p className="truncate text-[10.5px] font-semibold text-neutral-500">
                            {opp.sponsor}
                          </p>
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 bg-white">
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Match &amp; Win Odds
                </td>
                {matches.map((m) => {
                  const a = byId.get(m.opportunity.id);
                  return (
                    <td key={m.opportunity.id} className="p-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-black text-neutral-950">
                          {m.matchScore}%
                        </span>
                        {a?.winProbability && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black ${probBadgeClass(a.winProbability)}`}
                          >
                            {a.winProbability}
                          </span>
                        )}
                      </div>
                      {a?.competitiveness && (
                        <p className="mt-1 text-[11px] text-neutral-600">
                          {a.competitiveness}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Funding / Reward
                </td>
                {matches.map((m) => (
                  <td
                    key={m.opportunity.id}
                    className="p-3 font-bold text-emerald-800"
                  >
                    {m.opportunity.reward}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Min CGPA (5.0)
                </td>
                {matches.map((m) => (
                  <td key={m.opportunity.id} className="p-3 font-semibold text-neutral-800">
                    {m.opportunity.minCgpa5
                      ? `${m.opportunity.minCgpa5.toFixed(2)} / 5.00`
                      : "Holistic / Merit"}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Deadline
                </td>
                {matches.map((m) => (
                  <td key={m.opportunity.id} className="p-3 font-semibold text-neutral-800">
                    {m.opportunity.deadline}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Location
                </td>
                {matches.map((m) => (
                  <td key={m.opportunity.id} className="p-3 text-neutral-700">
                    {m.opportunity.location}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Verified Status
                </td>
                {matches.map((m) => {
                  const verified = m.sourceType === "verified";
                  const lastChecked = m.opportunity.lastVerifiedAt
                    ? new Date(m.opportunity.lastVerifiedAt).toLocaleDateString(
                        "en-NG",
                        { day: "numeric", month: "short" }
                      )
                    : null;
                  return (
                    <td key={m.opportunity.id} className="p-3">
                      {verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                          {m.opportunity.linkStatus === "live" ? " · Live" : ""}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-[#A36D00]">
                          AI Recommendation
                        </span>
                      )}
                      {lastChecked && (
                        <p className="mt-1 text-[10px] text-neutral-500">
                          Checked {lastChecked}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Your Edge &amp; Check
                </td>
                {matches.map((m) => {
                  const a = byId.get(m.opportunity.id);
                  return (
                    <td key={m.opportunity.id} className="p-3 align-top text-[11px]">
                      {a?.keyAdvantage && (
                        <p className="flex items-start gap-1 font-semibold text-emerald-800">
                          <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{a.keyAdvantage}</span>
                        </p>
                      )}
                      {a?.missingCheck && (
                        <p className="mt-1 text-neutral-600">
                          Check: {a.missingCheck}
                        </p>
                      )}
                      {a?.documentsSummary && (
                        <p className="mt-1 text-[10px] font-bold text-neutral-500">
                          Docs: {a.documentsSummary}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="border-r border-neutral-200 bg-[#FAFAF8] p-3 font-extrabold text-neutral-700">
                  Official Link
                </td>
                {matches.map((m) => {
                  const official = resolveOfficialSiteUrl({
                    sourceUrl: m.opportunity.sourceUrl,
                    title: m.opportunity.title,
                    sponsor: m.opportunity.sponsor,
                  });
                  return (
                    <td key={m.opportunity.id} className="p-3">
                      {official ? (
                        <a
                          href={official.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[10.5px] font-extrabold text-[#FCBC0C] hover:bg-neutral-800"
                        >
                          <span>
                            {official.isDirect ? "Official Site" : "Find Site"}
                          </span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-neutral-400">-</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
