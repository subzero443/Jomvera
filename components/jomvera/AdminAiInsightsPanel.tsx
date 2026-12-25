"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Check,
  Copy,
  Globe,
  Loader2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

interface CountItem {
  label: string;
  count: number;
}

interface AiInsightsPayload {
  missingTable?: boolean;
  windowDays?: number;
  totalEvents?: number;
  byType?: Record<string, number>;
  topTopics?: CountItem[];
  topCourses?: CountItem[];
  topProviders?: CountItem[];
  cgpaTiers?: CountItem[];
  topCountries?: CountItem[];
  error?: string;
}

function MetricListCard({
  title,
  items,
  emptyLabel,
}: {
  title: string;
  items: CountItem[];
  emptyLabel: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4">
      <h3 className="text-xs font-black uppercase tracking-wider text-neutral-700">
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-3 text-xs text-neutral-400">{emptyLabel}</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-neutral-800">
                <span className="truncate">{item.label}</span>
                <span className="shrink-0 text-neutral-500">{item.count}</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
                <div
                  className="h-full rounded-full bg-[#FCBC0C]"
                  style={{ width: `${Math.max(8, (item.count / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminAiInsightsPanel() {
  const [data, setData] = useState<AiInsightsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [copied, setCopied] = useState(false);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/admin/ai-insights", { cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as AiInsightsPayload;
      if (!res.ok) {
        throw new Error(json.error || "Unable to load AI demand insights.");
      }
      setData(json);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to load AI insights."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await fetch("/api/admin/ai-insights", { cache: "no-store" });
        const json = (await res.json().catch(() => ({}))) as AiInsightsPayload;
        if (!active) return;
        if (!res.ok) {
          throw new Error(json.error || "Unable to load AI demand insights.");
        }
        setData(json);
      } catch (err: unknown) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Unable to load AI insights."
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

  const handleCopyPitch = async () => {
    if (!data) return;
    const summary = [
      `Jomvera AI 30-Day Student Demand Snapshot (Anonymous Aggregate):`,
      `- Total AI Interactions: ${data.totalEvents || 0}`,
      `- Top Courses: ${(data.topCourses || []).slice(0, 4).map((x) => `${x.label} (${x.count})`).join(", ") || "Growing"}`,
      `- Top CGPA Tiers: ${(data.cgpaTiers || []).slice(0, 3).map((x) => `${x.label} (${x.count})`).join(", ") || "Verified"}`,
      `- Top Providers Searched: ${(data.topProviders || []).slice(0, 4).map((x) => x.label).join(", ") || "Scholarships & Grants"}`,
      `Partner with Jomvera at https://jomvera.vercel.app/partners`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const byType = data?.byType || {};

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Demand Insights (B2B Proof)</span>
            </span>
            <h2 className="mt-2.5 text-lg font-black tracking-tight text-neutral-950 sm:text-xl">
              Anonymous Student Opportunity Demand
            </h2>
            <p className="mt-1 text-xs text-neutral-600">
              Aggregate 30-day demand signals from Jomvera AI (zero personal
              names, emails, or CV text stored). Use these stats when pitching
              scholarship bodies, employers, and EdTech partners on{" "}
              <strong>/partners</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyPitch()}
              disabled={!data || (data.totalEvents || 0) === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-2 text-xs font-extrabold text-[#FCBC0C] disabled:opacity-50"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? "Copied!" : "Copy Pitch Stats"}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadInsights()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs font-extrabold text-neutral-800 hover:border-neutral-950"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {data?.missingTable && (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
            Run <code>supabase/ai_enhancements.sql</code> in your Supabase SQL
            Editor to enable cloud AI profiles, deadline push reminders, and
            live 30-day demand insights.
          </div>
        )}

        {errorMsg && !data?.missingTable && (
          <p className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
            {errorMsg}
          </p>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12 text-neutral-500">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                { label: "Total Events", value: data?.totalEvents || 0 },
                { label: "AI Matches", value: byType.match || 0 },
                { label: "AI Questions", value: byType.assistant || 0 },
                { label: "CV Reviews", value: byType.review || 0 },
                { label: "SOP / Emails", value: byType.draft || 0 },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5"
                >
                  <p className="text-[10px] font-black uppercase tracking-wider text-neutral-500">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-black text-neutral-950">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              <MetricListCard
                title="Top Searched Scholarships & Topics"
                items={data?.topTopics || []}
                emptyLabel="No search topics logged yet."
              />
              <MetricListCard
                title="Most Active Courses"
                items={data?.topCourses || []}
                emptyLabel="No course demand logged yet."
              />
              <MetricListCard
                title="Top Scholarship Providers Queried"
                items={data?.topProviders || []}
                emptyLabel="No provider queries logged yet."
              />
              <MetricListCard
                title="Student CGPA Tier Breakdown"
                items={data?.cgpaTiers || []}
                emptyLabel="No CGPA tiers logged yet."
              />
            </div>

            {(data?.topCountries || []).length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] px-4 py-3 text-xs font-bold text-neutral-700">
                <Globe className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Top Countries:</span>
                {(data?.topCountries || []).map((c) => (
                  <span
                    key={c.label}
                    className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-neutral-900 border border-neutral-200"
                  >
                    {c.label} ({c.count})
                  </span>
                ))}
                <BarChart3 className="ml-auto hidden h-4 w-4 text-neutral-400 sm:block" />
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
