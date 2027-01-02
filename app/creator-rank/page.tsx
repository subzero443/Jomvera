"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import UserAvatar from "@/components/jomvera/UserAvatar";
import {
  CreatorDashboardResponse,
  CreatorRankDiscoveryResponse,
  RankedCreator,
} from "@/types/creator-rank";
import {
  CREATOR_MONETISATION_REQUIREMENTS,
  CREATOR_PAYOUTS_COMING_SOON_NOTICE,
} from "@/types/database";
import { socialStore } from "@/lib/jomvera-store";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  Eye,
  Flame,
  Loader2,
  Lock,
  Megaphone,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  X,
} from "lucide-react";

type StudioTab = "overview" | "leaderboard" | "monetisation";
type LeaderboardBucket = "top" | "rising" | "trending";

export default function CreatorRankDashboardPage() {
  const [settings] = useState(() => socialStore.getSettings());
  const [dashboard, setDashboard] = useState<CreatorDashboardResponse | null>(
    null
  );
  const [discovery, setDiscovery] =
    useState<CreatorRankDiscoveryResponse | null>(null);
  const [accountVerified, setAccountVerified] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState<StudioTab>("overview");
  const [leaderboardBucket, setLeaderboardBucket] =
    useState<LeaderboardBucket>("top");
  const [followingHandles, setFollowingHandles] = useState<string[]>(() =>
    socialStore.getFollowing()
  );
  const [chartMetric, setChartMetric] = useState<
    "overallScore" | "engagementActions" | "profileVisits" | "newFollowers"
  >("overallScore");

  // Creator Boost modal state
  const [boostOpen, setBoostOpen] = useState(false);
  const [headline, setHeadline] = useState("");
  const [pitch, setPitch] = useState("");
  const [targetCampusesInput, setTargetCampusesInput] = useState("UNILAG, UNN");
  const [budgetNgn, setBudgetNgn] = useState(10000);
  const [durationDays, setDurationDays] = useState(7);
  const [freqCap, setFreqCap] = useState(2);
  const [boostSubmitting, setBoostSubmitting] = useState(false);
  const [boostMessage, setBoostMessage] = useState("");

  const fetchDashboard = async () => {
    const res = await fetch("/api/creator-rank/dashboard", {
      cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || "Unable to load Creator Studio.");
    }
    return json as CreatorDashboardResponse;
  };

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const [dashData, discoverRes, proRes] = await Promise.all([
          fetchDashboard(),
          fetch("/api/creator-rank", { cache: "no-store" }).catch(() => null),
          fetch("/api/account/professional", { cache: "no-store" }).catch(
            () => null
          ),
        ]);

        if (!active) return;
        setDashboard(dashData);
        setErrorMsg("");

        if (discoverRes && discoverRes.ok) {
          const discoverJson =
            (await discoverRes.json()) as CreatorRankDiscoveryResponse;
          if (active) setDiscovery(discoverJson);
        }

        if (proRes && proRes.ok) {
          const proJson: {
            isVerified?: boolean;
            subscriptionTier?: string | null;
          } = await proRes.json();
          const hasPaidVerification =
            Boolean(proJson.isVerified) &&
            typeof proJson.subscriptionTier === "string" &&
            proJson.subscriptionTier !== "STANDARD";
          if (active) {
            setAccountVerified(hasPaidVerification);
          }
        } else if (active) {
          setAccountVerified(false);
        }
      } catch (err: unknown) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Failed to load Creator Studio."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, []);

  const loadDashboard = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await fetchDashboard();
      setDashboard(data);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load Creator Studio."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFollow = (handle: string) => {
    const isFollowing = followingHandles.includes(handle);
    const next = isFollowing
      ? followingHandles.filter((item) => item !== handle)
      : [...followingHandles, handle];
    setFollowingHandles(next);
    socialStore.saveFollowing(next);

    void fetch("/api/follows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: handle, enabled: !isFollowing }),
    }).catch(() => {
      // Non-blocking fallback
    });
  };

  const handleLaunchBoost = async (e: React.FormEvent) => {
    e.preventDefault();
    setBoostSubmitting(true);
    setBoostMessage("");

    try {
      const res = await fetch("/api/creator-rank/boosts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline,
          pitch,
          budgetNgn,
          durationDays,
          maxImpressionsPerViewer24h: freqCap,
          targetCampuses: targetCampusesInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          targetCategories: dashboard
            ? [dashboard.creator.primaryCategory]
            : ["entertainment"],
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to create Creator Boost.");
      }

      setBoostMessage(
        "Sponsored Creator Boost created! It will appear in Creator Studio & Discover Creators with clear Sponsored labelling and your 24h frequency cap."
      );
      setHeadline("");
      setPitch("");
      await loadDashboard();
      setTimeout(() => {
        setBoostOpen(false);
        setBoostMessage("");
      }, 1500);
    } catch (err: unknown) {
      setBoostMessage(
        err instanceof Error ? err.message : "Unable to launch Creator Boost."
      );
    } finally {
      setBoostSubmitting(false);
    }
  };

  const creator = dashboard?.creator;
  const resolvedHandle = creator?.handle || settings.currentUsername;
  const isVerifiedSubscriber = accountVerified === true;
  const subscriptionsHref =
    resolvedHandle && resolvedHandle !== "member"
      ? `/${encodeURIComponent(resolvedHandle.toLowerCase())}/subscriptions`
      : "/subscriptions";
  const discoverCreatorsHref =
    resolvedHandle && resolvedHandle !== "member"
      ? `/${encodeURIComponent(resolvedHandle.toLowerCase())}/creators`
      : "/creators";

  const activeLeaderboardList: RankedCreator[] = (() => {
    if (!discovery) return [];
    if (leaderboardBucket === "rising") return discovery.risingCreators;
    if (leaderboardBucket === "trending") return discovery.trendingCreators;
    return discovery.topCreators;
  })();

  return (
    <AppShell currentUsername={resolvedHandle}>
      <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6 space-y-5 sm:space-y-6">
        {/* Studio Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4 sm:pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
              <BarChart3 className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>Creator Studio · CreatorRank</span>
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
              Creator Studio
            </h1>
            <p className="mt-1 text-xs text-neutral-500 sm:text-sm">
              Track your CreatorRank score, campus leaderboards, content
              performance, monetisation eligibility, and Creator Boosts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isVerifiedSubscriber ? (
              <button
                type="button"
                onClick={() => setBoostOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-neutral-800"
              >
                <Megaphone className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>Launch Boost</span>
              </button>
            ) : (
              <Link
                href={subscriptionsHref}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a]"
              >
                <BadgeCheck className="h-3.5 w-3.5" />
                <span>Get Verified</span>
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
          </div>
        ) : !isVerifiedSubscriber ? (
          /* Paid Subscription & Verification Gate — Full Studio Page Only Unlocks After Payment + Verification */
          <section className="relative overflow-hidden rounded-3xl border border-amber-300/80 bg-neutral-950 p-6 text-white shadow-xl sm:p-10">
            <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-[#FCBC0C]/20 blur-3xl" />
            <div className="relative mx-auto max-w-2xl text-center">
              <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FCBC0C] text-neutral-950 shadow-[0_10px_30px_rgba(252,188,12,0.35)]">
                <Lock className="h-7 w-7" />
              </div>

              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCBC0C]/40 bg-[#FCBC0C]/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#FCBC0C]">
                  <Sparkles className="h-3 w-3" />
                  <span>Verified Creators Only</span>
                </span>
              </div>

              <h2 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">
                Pay for a Subscription &amp; Get Verified to Open Creator Studio
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-neutral-300 sm:text-sm">
                Creator Studio is available on every Jomvera account and unlocks
                automatically as soon as you subscribe to{" "}
                <strong className="text-[#FEF08A]">
                  Jomvera Profile Premium (₦1,500/month)
                </strong>{" "}
                and receive your Light Yellow verified badge.
              </p>

              <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
                {[
                  {
                    icon: BarChart3,
                    title: "Content Analytics",
                    desc: "14-day score trends, profile visits, engagement velocity & follower growth.",
                  },
                  {
                    icon: Trophy,
                    title: "CreatorRank & Leaderboards",
                    desc: "Track your global & campus rank across Top, Rising & Trending creators.",
                  },
                  {
                    icon: Wallet,
                    title: "Monetisation & Boosts",
                    desc: "Access verified brand bounties, spotlight queues & Sponsored Creator Boosts.",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-2xl border border-white/10 bg-white/5 p-4"
                    >
                      <Icon className="h-5 w-5 text-[#FCBC0C]" />
                      <p className="mt-2 text-xs font-extrabold text-white">
                        {item.title}
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
                        {item.desc}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={subscriptionsHref}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3 text-xs font-black text-neutral-950 shadow-[0_8px_24px_rgba(252,188,12,0.35)] transition hover:bg-[#eab00a] sm:text-sm"
                >
                  <BadgeCheck className="h-4 w-4" />
                  <span>Subscribe &amp; Get Verified · ₦1,500/mo</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        ) : (
          <>
            {/* Mobile-friendly Studio Navigation Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-neutral-200 bg-white p-1.5">
              {(
                [
                  { id: "overview", label: "Rank & Analytics", icon: BarChart3 },
                  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
                  { id: "monetisation", label: "Monetise & Boost", icon: Wallet },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-extrabold transition sm:px-3 sm:text-xs ${
                      active
                        ? "bg-neutral-950 text-white shadow-xs"
                        : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? "text-[#FCBC0C]" : "text-neutral-400"
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {dashboard?.schemaNotice && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
                {dashboard.schemaNotice}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800">
                {errorMsg}
              </div>
            )}

            {!creator || !dashboard ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
              </div>
            ) : (
              <>
            {/* TAB 1: OVERVIEW, RANK & ANALYTICS */}
            {activeTab === "overview" && (
              <div className="space-y-5 sm:space-y-6">
                {/* Top KPI Cards */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <div className="rounded-3xl border border-neutral-200 bg-neutral-950 p-4 text-white sm:p-5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 sm:text-[11px]">
                      Global CreatorRank
                    </p>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-[#FCBC0C] sm:text-3xl">
                        #{creator.rankPosition}
                      </span>
                      <span className="text-[11px] text-neutral-400">
                        / {dashboard.totalRankedCreators}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-neutral-300">
                      #{creator.campusRankPosition} in {creator.campus}
                    </p>
                  </div>

                  <div className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 sm:text-[11px]">
                      Organic Score
                    </p>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-neutral-950 sm:text-3xl">
                        {creator.overallScore.toFixed(1)}
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-400">
                        / 100
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-neutral-600">
                      Rising <strong>{creator.risingScore.toFixed(1)}</strong> ·
                      Trend <strong>{creator.trendingScore.toFixed(1)}</strong>
                    </p>
                  </div>

                  <div className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 sm:text-[11px]">
                      Follower Growth
                    </p>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-emerald-700 sm:text-3xl">
                        {isVerifiedSubscriber
                          ? `+${creator.newFollowers7d}`
                          : "—"}
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-500">
                        {isVerifiedSubscriber ? "7 days" : "Verified"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-neutral-600">
                      {isVerifiedSubscriber ? (
                        <>
                          +{creator.newFollowers30d} in 30d ·{" "}
                          <strong>
                            {creator.followersCount.toLocaleString()}
                          </strong>
                        </>
                      ) : (
                        "Verify to track weekly growth"
                      )}
                    </p>
                  </div>

                  <div className="rounded-3xl border border-neutral-200 bg-white p-4 sm:p-5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 sm:text-[11px]">
                      Profile Visits (14d)
                    </p>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-2xl font-extrabold text-neutral-950 sm:text-3xl">
                        {isVerifiedSubscriber ? creator.profileVisits14d : "—"}
                      </span>
                      <span className="text-[11px] font-semibold text-neutral-500">
                        {isVerifiedSubscriber ? "visits" : "Verified"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-neutral-600">
                      {isVerifiedSubscriber ? (
                        <>
                          Engagement:{" "}
                          <strong>{creator.engagementRatePct}%</strong>
                        </>
                      ) : (
                        "Verify to unlock insights"
                      )}
                    </p>
                  </div>
                </div>

                {/* Trend Chart + Integrity Status */}
                <div className="grid gap-5 lg:grid-cols-12">
                  <section className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                          <TrendingUp className="h-4 w-4 text-[#E5A00D]" />
                          <span>Content &amp; Monetisation Analytics</span>
                        </h2>
                        <p className="text-xs text-neutral-500">
                          14-day performance across score, genuine interactions,
                          profile visits, and follower growth.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: "overallScore", label: "Score" },
                            { id: "engagementActions", label: "Engagement" },
                            { id: "profileVisits", label: "Visits" },
                            { id: "newFollowers", label: "Followers" },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            disabled={!isVerifiedSubscriber}
                            onClick={() => setChartMetric(m.id)}
                            className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                              chartMetric === m.id
                                ? "bg-neutral-950 text-white"
                                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                            } disabled:opacity-50`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="relative mt-5 h-60 w-full sm:h-64">
                      <div
                        className={
                          isVerifiedSubscriber
                            ? "h-full w-full"
                            : "h-full w-full select-none blur-[5px] opacity-50 pointer-events-none"
                        }
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={dashboard.trends}>
                            <defs>
                              <linearGradient
                                id="jomveraGoldFill"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="5%"
                                  stopColor="#FCBC0C"
                                  stopOpacity={0.45}
                                />
                                <stop
                                  offset="95%"
                                  stopColor="#FCBC0C"
                                  stopOpacity={0.02}
                                />
                              </linearGradient>
                            </defs>
                            <CartesianGrid
                              strokeDasharray="3 3"
                              stroke="#ececec"
                            />
                            <XAxis
                              dataKey="label"
                              tick={{ fontSize: 11, fill: "#737373" }}
                            />
                            <YAxis tick={{ fontSize: 11, fill: "#737373" }} />
                            <Tooltip />
                            <Area
                              type="monotone"
                              dataKey={chartMetric}
                              stroke="#E5A00D"
                              strokeWidth={2.5}
                              fill="url(#jomveraGoldFill)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>

                      {!isVerifiedSubscriber && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-white/75 p-4 text-center backdrop-blur-[2px]">
                          <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-[#A36D00]">
                            <Lock className="h-5 w-5" />
                          </span>
                          <p className="mt-3 max-w-sm text-sm font-extrabold text-neutral-950">
                            Get verified to track your content and monetisation
                            analytics
                          </p>
                          <p className="mt-1 max-w-xs text-xs text-neutral-600">
                            Unlock daily reach, engagement velocity, profile
                            visits, and payout analytics with a Jomvera
                            subscription.
                          </p>
                          <Link
                            href={subscriptionsHref}
                            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
                          >
                            <BadgeCheck className="h-4 w-4 text-[#FCBC0C]" />
                            <span>Get Verified</span>
                          </Link>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* Integrity & Anti-Manipulation Panel */}
                  <section className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6 lg:col-span-4">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <span>Ranking Integrity</span>
                      </h2>

                      <div
                        className={`mt-4 rounded-2xl border p-4 ${
                          creator.integrity.status === "healthy"
                            ? "border-emerald-200 bg-emerald-50"
                            : "border-amber-200 bg-amber-50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase">
                            {creator.integrity.status === "healthy"
                              ? "Healthy Organic Signal"
                              : "Integrity Guard Active"}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-extrabold text-neutral-950">
                            {Math.round(creator.integrity.multiplier * 100)}%
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-neutral-700">
                          Scores are computed strictly server-side with
                          automatic self-interaction exclusion and repeat-actor
                          deduplication.
                        </p>
                      </div>

                      {creator.integrity.flags.length > 0 && (
                        <ul className="mt-3 space-y-1.5">
                          {creator.integrity.flags.map((flag) => (
                            <li
                              key={flag}
                              className="flex items-start gap-2 rounded-xl bg-amber-50 p-2.5 text-xs font-semibold text-amber-900"
                            >
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                              <span>{flag}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-neutral-100 pt-4 text-xs text-neutral-600">
                      <div className="flex justify-between">
                        <span>Excluded self-interactions:</span>
                        <strong>
                          {creator.integrity.excludedSelfInteractions}
                        </strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Deduplicated repeats:</span>
                        <strong>
                          {creator.integrity.deduplicatedRepeatedInteractions}
                        </strong>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Main Factors Contributing to Your Ranking */}
                <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                        <Award className="h-4 w-4 text-[#E5A00D]" />
                        <span>Main Factors Contributing to Your Ranking</span>
                      </h2>
                      <p className="text-xs text-neutral-500">
                        Transparent weighted breakdown showing how your organic
                        score of {creator.overallScore.toFixed(1)} is
                        calculated.
                      </p>
                    </div>
                    <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700">
                      Subscription weight: 0% (Organic Only)
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 sm:mt-5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
                    {creator.factors.map((factor) => (
                      <div
                        key={factor.key}
                        className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-neutral-950">
                            {factor.label}
                          </span>
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                            {Math.round(factor.weight * 100)}%
                          </span>
                        </div>

                        <div className="mt-3 flex items-baseline justify-between">
                          <span className="text-xl font-extrabold text-neutral-950">
                            {factor.score.toFixed(0)}
                            <span className="text-xs font-normal text-neutral-400">
                              /100
                            </span>
                          </span>
                          <span className="text-xs font-bold text-emerald-700">
                            +{factor.weightedPoints.toFixed(1)} pts
                          </span>
                        </div>

                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-200">
                          <div
                            className="h-full rounded-full bg-[#FCBC0C]"
                            style={{ width: `${Math.min(100, factor.score)}%` }}
                          />
                        </div>

                        <p className="mt-2.5 text-[11px] leading-relaxed text-neutral-600">
                          {factor.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* TAB 2: CAMPUS LEADERBOARD & DISCOVER CREATORS (MOBILE-FIRST) */}
            {activeTab === "leaderboard" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-neutral-200 bg-white p-4 sm:p-5">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "top", label: "Top Campus" },
                        { id: "rising", label: "Rising" },
                        { id: "trending", label: "Trending" },
                      ] as const
                    ).map((bucket) => (
                      <button
                        key={bucket.id}
                        type="button"
                        onClick={() => setLeaderboardBucket(bucket.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                          leaderboardBucket === bucket.id
                            ? "bg-neutral-950 text-white"
                            : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                        }`}
                      >
                        {bucket.label}
                      </button>
                    ))}
                  </div>

                  <Link
                    href={discoverCreatorsHref}
                    className="inline-flex items-center gap-1 text-xs font-extrabold text-[#A36D00] hover:underline"
                  >
                    <span>Full Creator Directory</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {activeLeaderboardList.length === 0 ? (
                  <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center">
                    <Users className="mx-auto h-7 w-7 text-neutral-400" />
                    <p className="mt-2 text-sm font-extrabold text-neutral-950">
                      Creator leaderboard is loading
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      Check back shortly or browse the full Discover Creators
                      directory.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {activeLeaderboardList.map((ranked, index) => {
                      const isFollowing = followingHandles.includes(
                        ranked.handle
                      );
                      return (
                        <article
                          key={ranked.creatorId}
                          className="flex items-center justify-between gap-3 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-xs font-black text-[#FCBC0C]">
                              #{index + 1}
                            </span>
                            <Link
                              href={`/${encodeURIComponent(ranked.handle)}/profile`}
                              className="shrink-0"
                            >
                              <UserAvatar
                                src={ranked.avatarUrl}
                                name={ranked.fullName}
                                handle={ranked.handle}
                                className="h-11 w-11"
                              />
                            </Link>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1">
                                <Link
                                  href={`/${encodeURIComponent(ranked.handle)}/profile`}
                                  className="truncate text-sm font-extrabold text-neutral-950 hover:underline"
                                >
                                  {ranked.fullName}
                                </Link>
                                {ranked.isVerified && (
                                  <VerifiedTick
                                    variant={
                                      ranked.subscriptionTier === "BUSINESS"
                                        ? "business"
                                        : "creator"
                                    }
                                    className="h-[18px] w-[18px]"
                                  />
                                )}
                              </div>
                              <p className="truncate text-[11px] font-semibold text-neutral-500">
                                @{ranked.handle} · {ranked.campus}
                              </p>
                              <p className="mt-0.5 text-[11px] font-bold text-emerald-700">
                                Score {ranked.overallScore.toFixed(1)} ·{" "}
                                {ranked.followersCount.toLocaleString()}{" "}
                                followers
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleFollow(ranked.handle)}
                            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                              isFollowing
                                ? "border border-neutral-300 bg-white text-neutral-900"
                                : "bg-neutral-950 text-white hover:bg-neutral-800"
                            }`}
                          >
                            {isFollowing ? "Following" : "Follow"}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: MONETISATION, VERIFIED PERKS & CREATOR BOOST */}
            {activeTab === "monetisation" && (
              <div className="grid gap-5 lg:grid-cols-2">
                {/* Jomvera Verified & Monetisation Perks */}
                <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                      <BadgeCheck className="h-5 w-5 text-[#E5A00D]" />
                      <span>Verified Monetisation &amp; Perks</span>
                    </h2>
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${
                        isVerifiedSubscriber
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {isVerifiedSubscriber ? "Verified Active" : "Unverified"}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-neutral-600">
                    {isVerifiedSubscriber
                      ? "Your verified Jomvera Profile Premium subscription with the Light Yellow badge unlocks full content analytics, monetisation eligibility tracking, priority campus reach, and Creator Bounties."
                      : "Get verified to track your content and monetisation analytics, unlock Creator Bounties, and access verified discovery opportunities—without manipulating organic CreatorRank."}
                  </p>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
                    <p className="text-xs font-extrabold text-neutral-950">
                      {CREATOR_PAYOUTS_COMING_SOON_NOTICE}
                    </p>
                    <ul className="mt-2 space-y-1 text-[11px] text-neutral-700">
                      {CREATOR_MONETISATION_REQUIREMENTS.map((req) => (
                        <li key={req.id} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
                          <span>{req.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2.5">
                    {dashboard.verifiedOpportunities.map((opp) => {
                      const unlocked = isVerifiedSubscriber || opp.unlocked;
                      return (
                        <div
                          key={opp.id}
                          className="flex items-start justify-between gap-3 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5"
                        >
                          <div>
                            <p className="text-xs font-extrabold text-neutral-950">
                              {opp.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-neutral-600">
                              {opp.reward}
                            </p>
                            <p className="mt-1 text-[10px] font-semibold text-neutral-400">
                              {opp.eligibility}
                            </p>
                          </div>
                          {unlocked ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">
                              <CheckCircle2 className="h-3 w-3" />
                              Qualified
                            </span>
                          ) : (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-200 px-2.5 py-1 text-[10px] font-bold text-neutral-600">
                              <Lock className="h-3 w-3" />
                              Verify
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!isVerifiedSubscriber && (
                    <Link
                      href={subscriptionsHref}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FCBC0C] py-3 text-xs font-extrabold text-neutral-950 transition hover:bg-[#eab00a]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Get Verified to Unlock Monetisation Analytics</span>
                    </Link>
                  )}
                </section>

                {/* Separate Paid Creator Boost Panel */}
                <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                      <Megaphone className="h-5 w-5 text-[#E5A00D]" />
                      <span>Creator Boost (Sponsored)</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setBoostOpen(true)}
                      className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-white"
                    >
                      <Plus className="h-3 w-3 text-[#FCBC0C]" />
                      <span>New Boost</span>
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-neutral-600">
                    Promote your profile or content in clearly labelled{" "}
                    <strong>Sponsored</strong> placements with per-viewer
                    24-hour frequency limits and live conversion tracking.
                  </p>

                  {dashboard.activeBoosts.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAF8] p-6 text-center">
                      <Flame className="mx-auto h-6 w-6 text-neutral-400" />
                      <p className="mt-2 text-xs font-bold text-neutral-800">
                        No active Creator Boost campaigns
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-500">
                        Launch a Sponsored Creator Boost to reach targeted
                        campuses with frequency caps.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {dashboard.activeBoosts.map((boost) => (
                        <div
                          key={boost.id}
                          className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-neutral-950">
                              Sponsored · {boost.status}
                            </span>
                            <span className="text-[11px] font-bold text-neutral-600">
                              Cap: {boost.maxImpressionsPerViewer24h}x / 24h
                            </span>
                          </div>
                          <p className="mt-2 text-xs font-extrabold text-neutral-950">
                            {boost.headline}
                          </p>

                          <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-amber-100 bg-white p-2.5 text-center">
                            <div>
                              <p className="text-[10px] font-bold text-neutral-400">
                                Impressions
                              </p>
                              <p className="inline-flex items-center gap-1 text-sm font-extrabold text-neutral-950">
                                <Eye className="h-3.5 w-3.5 text-neutral-400" />
                                {boost.impressionsCount.toLocaleString()}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-neutral-400">
                                Profile Visits
                              </p>
                              <p className="text-sm font-extrabold text-neutral-950">
                                {boost.profileVisitsCount.toLocaleString()}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-neutral-400">
                                Follows
                              </p>
                              <p className="text-sm font-extrabold text-emerald-700">
                                +{boost.followsGeneratedCount}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
              </>
            )}
          </>
        )}
      </div>

      {/* Create Sponsored Creator Boost Modal */}
      {boostOpen && isVerifiedSubscriber && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
          onClick={() => setBoostOpen(false)}
        >
          <form
            onSubmit={handleLaunchBoost}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-neutral-950">
                <Megaphone className="h-4 w-4 text-[#E5A00D]" />
                <span>Launch Sponsored Creator Boost</span>
              </h3>
              <button
                type="button"
                onClick={() => setBoostOpen(false)}
                className="rounded-full bg-neutral-100 p-1.5 text-neutral-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-neutral-500">
              Clearly labelled as <strong>Sponsored</strong> in Creator Studio
              and Discover Creators. Separate from organic CreatorRank scores.
            </p>

            {boostMessage && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-950">
                {boostMessage}
              </div>
            )}

            <input
              type="text"
              required
              minLength={5}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Headline (e.g. Weekly UNILAG Tech & Internship Drops)"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm"
            />

            <textarea
              rows={2}
              required
              minLength={10}
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
              placeholder="Short pitch explaining why campus students should follow you..."
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm"
            />

            <input
              type="text"
              value={targetCampusesInput}
              onChange={(e) => setTargetCampusesInput(e.target.value)}
              placeholder="Target campuses (comma-separated, e.g. UNILAG, UNN, OAU)"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs"
            />

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-neutral-600">
                  Budget (₦)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={budgetNgn}
                  onChange={(e) =>
                    setBudgetNgn(Math.max(1000, Number(e.target.value) || 1000))
                  }
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-neutral-600">
                  Days
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={durationDays}
                  onChange={(e) =>
                    setDurationDays(
                      Math.min(30, Math.max(1, Number(e.target.value) || 7))
                    )
                  }
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-neutral-600">
                  Cap / 24h
                </label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={freqCap}
                  onChange={(e) =>
                    setFreqCap(
                      Math.min(5, Math.max(1, Number(e.target.value) || 2))
                    )
                  }
                  className="w-full rounded-xl border border-neutral-200 px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={boostSubmitting}
              className="w-full rounded-full bg-[#FCBC0C] py-3 text-xs font-extrabold text-neutral-950 disabled:opacity-60"
            >
              {boostSubmitting
                ? "Launching..."
                : `Launch Sponsored Boost (₦${budgetNgn.toLocaleString()})`}
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
}
