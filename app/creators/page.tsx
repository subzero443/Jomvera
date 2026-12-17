"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import {
  CreatorBoostPlacement,
  CreatorRankDiscoveryResponse,
  RankedCreator,
} from "@/types/creator-rank";
import { PillarCategory } from "@/types/database";
import { socialStore } from "@/lib/jomvera-store";
import {
  Award,
  BadgeCheck,
  BarChart3,
  Flame,
  Loader2,
  MapPin,
  Megaphone,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";

type DiscoveryTab = "all" | "top" | "rising" | "trending";

const CATEGORY_OPTIONS: { id: "all" | PillarCategory; label: string }[] = [
  { id: "all", label: "All Categories" },
  { id: "entertainment", label: "Entertainment" },
  { id: "education", label: "Education" },
  { id: "careers", label: "Careers" },
  { id: "earnings", label: "Earnings" },
];

export default function DiscoverCreatorsPage() {
  const [settings] = useState(() => socialStore.getSettings());
  const [activeTab, setActiveTab] = useState<DiscoveryTab>("all");
  const [selectedCampus, setSelectedCampus] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | PillarCategory
  >("all");
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [data, setData] = useState<CreatorRankDiscoveryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [followedHandles, setFollowedHandles] = useState<Record<string, boolean>>(
    {}
  );
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const trackedImpressions = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const params = new URLSearchParams();
        if (selectedCampus !== "all") params.set("campus", selectedCampus);
        if (selectedCategory !== "all") params.set("category", selectedCategory);
        if (verifiedOnly) params.set("verifiedOnly", "1");

        const res = await fetch(`/api/creator-rank?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Unable to load CreatorRank.");
        }

        if (!cancelled) {
          const payload = json as CreatorRankDiscoveryResponse;
          setData(payload);

          const initialFollows: Record<string, boolean> = {};
          const localFollowed = socialStore.getFollowing();
          for (const list of [
            payload.topCreators,
            payload.risingCreators,
            payload.trendingCreators,
          ]) {
            for (const c of list) {
              initialFollows[c.handle.toLowerCase()] = Boolean(
                c.isFollowing || localFollowed.includes(c.handle.toLowerCase())
              );
            }
          }
          setFollowedHandles(initialFollows);

          // Record frequency-capped impressions for visible sponsored boosts
          for (const boost of payload.sponsoredBoosts) {
            if (!trackedImpressions.current.has(boost.id)) {
              trackedImpressions.current.add(boost.id);
              void fetch("/api/creator-rank/boosts", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  boostId: boost.id,
                  eventType: "impression",
                }),
              }).catch(() => {});
            }
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Unable to load creators."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [selectedCampus, selectedCategory, verifiedOnly]);

  const handleToggleFollow = async (handle: string, boostId?: string) => {
    const key = handle.toLowerCase();
    const nextEnabled = !followedHandles[key];
    setFollowBusy(key);

    // Optimistic state update
    setFollowedHandles((prev) => ({ ...prev, [key]: nextEnabled }));

    try {
      const res = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: key, enabled: nextEnabled }),
      });

      if (res.status === 401 || res.status === 404) {
        // Persist locally if user is browsing preview/unauthenticated
        const existing = socialStore.getFollowing();
        const updated = nextEnabled
          ? Array.from(new Set([...existing, key]))
          : existing.filter((h) => h !== key);
        socialStore.saveFollowing(updated);
      }

      if (nextEnabled && boostId) {
        void fetch("/api/creator-rank/boosts", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ boostId, eventType: "follow" }),
        }).catch(() => {});
      }
    } catch {
      const existing = socialStore.getFollowing();
      const updated = nextEnabled
        ? Array.from(new Set([...existing, key]))
        : existing.filter((h) => h !== key);
      socialStore.saveFollowing(updated);
    } finally {
      setFollowBusy(null);
    }
  };

  const trackProfileVisit = (handle: string, boostId?: string) => {
    void fetch("/api/creator-rank/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        handle: handle.toLowerCase(),
        source: boostId ? "boost" : "discover",
      }),
    }).catch(() => {});

    if (boostId) {
      void fetch("/api/creator-rank/boosts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ boostId, eventType: "profile_visit" }),
      }).catch(() => {});
    }
  };

  const filterBySearch = (list: RankedCreator[]) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.handle.toLowerCase().includes(q) ||
        c.campus.toLowerCase().includes(q) ||
        (c.bio || "").toLowerCase().includes(q)
    );
  };

  const topCreators = useMemo(
    () => filterBySearch(data?.topCreators || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, searchQuery]
  );
  const risingCreators = useMemo(
    () => filterBySearch(data?.risingCreators || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, searchQuery]
  );
  const trendingCreators = useMemo(
    () => filterBySearch(data?.trendingCreators || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, searchQuery]
  );

  const renderCreatorCard = (
    creator: RankedCreator,
    metricLabel: string,
    metricValue: number
  ) => {
    const key = creator.handle.toLowerCase();
    const isFollowing = Boolean(followedHandles[key]);
    const profileHref = `/${encodeURIComponent(key)}/profile`;

    return (
      <div
        key={`${metricLabel}-${creator.creatorId}`}
        className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs transition hover:border-[#E5A00D]"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <Link
              href={profileHref}
              onClick={() => trackProfileVisit(creator.handle)}
              className="flex min-w-0 items-center gap-3"
            >
              {creator.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={creator.avatarUrl}
                  alt={creator.fullName}
                  className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-neutral-100"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-sm font-extrabold text-[#FCBC0C]">
                  {creator.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-extrabold text-neutral-950 hover:underline">
                    {creator.fullName}
                  </span>
                  {creator.isVerified && (
                    <VerifiedTick
                      variant={
                        creator.subscriptionTier === "BUSINESS"
                          ? "business"
                          : "creator"
                      }
                      className="h-[18px] w-[18px]"
                    />
                  )}
                </div>
                <p className="truncate text-xs text-neutral-500">
                  @{creator.handle}
                </p>
              </div>
            </Link>

            <span className="shrink-0 rounded-full bg-neutral-950 px-2.5 py-1 text-[11px] font-extrabold text-[#FCBC0C]">
              #{creator.rankPosition}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-neutral-700">
              <MapPin className="h-3 w-3 text-neutral-400" />
              {creator.campus} (#{creator.campusRankPosition})
            </span>
            {creator.primaryCategory &&
              creator.primaryCategory !== "entertainment" && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 capitalize text-amber-900">
                  {creator.primaryCategory}
                </span>
              )}
          </div>

          {creator.bio && (
            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-neutral-600">
              {creator.bio}
            </p>
          )}

          {/* Organic Metrics Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-2.5 text-center">
            <div>
              <p className="text-[10px] font-bold uppercase text-neutral-400">
                {metricLabel}
              </p>
              <p className="text-sm font-extrabold text-neutral-950">
                {metricValue.toFixed(1)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-neutral-400">
                Followers
              </p>
              <p className="text-sm font-extrabold text-neutral-950">
                {creator.followersCount.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase text-neutral-400">
                +7d Growth
              </p>
              <p className="text-sm font-extrabold text-emerald-700">
                +{creator.newFollowers7d}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-neutral-100 pt-3.5">
          <button
            type="button"
            disabled={followBusy === key}
            onClick={() => handleToggleFollow(creator.handle)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
              isFollowing
                ? "border border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-50"
                : "bg-neutral-950 text-white hover:bg-neutral-800"
            }`}
          >
            {isFollowing ? (
              <>
                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                <span>Following</span>
              </>
            ) : (
              <>
                <UserPlus className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>Follow</span>
              </>
            )}
          </button>

          <Link
            href={profileHref}
            onClick={() => trackProfileVisit(creator.handle)}
            className="rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs font-bold text-neutral-800 hover:border-neutral-400"
          >
            Profile
          </Link>
        </div>
      </div>
    );
  };

  const renderSponsoredBoost = (boost: CreatorBoostPlacement) => {
    const key = boost.handle.toLowerCase();
    const isFollowing = Boolean(followedHandles[key]);
    const profileHref = `/${encodeURIComponent(key)}/profile`;

    return (
      <div
        key={boost.id}
        className="rounded-3xl border border-amber-300 bg-amber-50/40 p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-neutral-950">
            <Megaphone className="h-3 w-3" />
            <span>Sponsored · Creator Boost</span>
          </span>
          <span className="text-[11px] font-semibold text-amber-900">
            Separate from organic CreatorRank · Max{" "}
            {boost.maxImpressionsPerViewer24h}x / 24h
          </span>
        </div>

        <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            {boost.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={boost.avatarUrl}
                alt={boost.fullName}
                className="h-12 w-12 rounded-full object-cover ring-2 ring-white"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-950 text-xs font-extrabold text-[#FCBC0C]">
                {boost.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={profileHref}
                  onClick={() => trackProfileVisit(boost.handle, boost.id)}
                  className="text-sm font-extrabold text-neutral-950 hover:underline"
                >
                  {boost.fullName}
                </Link>
                {boost.isVerified && (
                  <VerifiedTick className="h-[18px] w-[18px]" />
                )}
                <span className="text-xs text-neutral-500">
                  @{boost.handle} · {boost.campus}
                </span>
              </div>
              <p className="mt-1 text-sm font-bold text-neutral-900">
                {boost.headline}
              </p>
              <p className="mt-0.5 text-xs text-neutral-600">{boost.pitch}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleFollow(boost.handle, boost.id)}
              className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                isFollowing
                  ? "border border-neutral-300 bg-white text-neutral-900"
                  : "bg-neutral-950 text-white hover:bg-neutral-800"
              }`}
            >
              {isFollowing ? "Following" : "Follow"}
            </button>
            <Link
              href={profileHref}
              onClick={() => trackProfileVisit(boost.handle, boost.id)}
              className="rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-950 hover:bg-amber-50"
            >
              Visit Profile
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
              <Award className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>Jomvera CreatorRank</span>
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
              Discover Campus Creators
            </h1>
            <p className="mt-1 text-xs text-neutral-500 sm:text-sm">
              Fair, server-calculated organic discovery highlighting popular,
              emerging, and trending campus creators—never sold for money.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/creator-rank"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-neutral-800"
            >
              <BarChart3 className="h-3.5 w-3.5 text-[#FCBC0C]" />
              <span>My CreatorRank Dashboard</span>
            </Link>
          </div>
        </div>

        {/* Integrity Transparency Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-600">
          <span className="inline-flex items-center gap-2 font-semibold text-neutral-800">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>
              Organic rankings use normalised engagement, time decay, follower
              growth, profile visits, consistency &amp; originality—calculated
              server-side.
            </span>
          </span>
          {data?.schemaNotice && (
            <span className="text-[11px] font-semibold text-amber-800">
              {data.schemaNotice}
            </span>
          )}
        </div>

        {/* Search + Filters */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search creators by name, @handle, campus, or bio..."
              className="w-full rounded-full border border-neutral-300 bg-white py-2.5 pl-11 pr-4 text-xs sm:text-sm outline-none focus:border-neutral-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedCampus}
              onChange={(e) => setSelectedCampus(e.target.value)}
              className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-bold text-neutral-800 outline-none focus:border-neutral-950"
            >
              <option value="all">All Campuses</option>
              {(data?.availableCampuses || []).map((campus) => (
                <option key={campus} value={campus}>
                  {campus}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setVerifiedOnly((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition ${
                verifiedOnly
                  ? "bg-amber-100 border border-amber-300 text-amber-950"
                  : "border border-neutral-300 bg-white text-neutral-700"
              }`}
            >
              <BadgeCheck className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>Jomvera Verified</span>
            </button>
          </div>
        </div>

        {/* Category Pills + Discovery Bucket Tabs */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_OPTIONS.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat.id
                    ? "bg-neutral-950 text-white"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full border border-neutral-200 bg-white p-1">
            {(
              [
                { id: "all", label: "All Lists" },
                { id: "top", label: "Top Campus" },
                { id: "rising", label: "Rising" },
                { id: "trending", label: "Trending" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  activeTab === tab.id
                    ? "bg-[#FCBC0C] text-neutral-950"
                    : "text-neutral-600 hover:text-neutral-950"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Separate Paid Promotional Placement (Creator Boost) */}
        {!loading &&
          data?.sponsoredBoosts &&
          data.sponsoredBoosts.length > 0 && (
            <section className="space-y-3">
              {data.sponsoredBoosts.map((boost) => renderSponsoredBoost(boost))}
            </section>
          )}

        {errorMsg && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
          </div>
        ) : (
          <div className="space-y-10">
            {/* 1. Top Campus Creators */}
            {(activeTab === "all" || activeTab === "top") && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-neutral-950">
                    <Award className="h-5 w-5 text-[#E5A00D]" />
                    <span>Top Campus Creators</span>
                  </h2>
                  <span className="text-xs font-semibold text-neutral-500">
                    Ranked by overall organic CreatorRank score
                  </span>
                </div>
                {topCreators.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center text-xs text-neutral-500">
                    No creators match your current campus or category filters.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {topCreators.map((c) =>
                      renderCreatorCard(c, "CreatorRank", c.overallScore)
                    )}
                  </div>
                )}
              </section>
            )}

            {/* 2. Rising Creators */}
            {(activeTab === "all" || activeTab === "rising") && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-neutral-950">
                    <Sparkles className="h-5 w-5 text-emerald-600" />
                    <span>Rising Creators</span>
                  </h2>
                  <span className="text-xs font-semibold text-neutral-500">
                    Emerging campus voices with fast audience momentum
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {risingCreators.map((c) =>
                    renderCreatorCard(c, "Rising", c.risingScore)
                  )}
                </div>
              </section>
            )}

            {/* 3. Trending Creators */}
            {(activeTab === "all" || activeTab === "trending") && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-neutral-950">
                    <Flame className="h-5 w-5 text-rose-500" />
                    <span>Trending Creators</span>
                  </h2>
                  <span className="text-xs font-semibold text-neutral-500">
                    High recent engagement velocity (2.5-day decay window)
                  </span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {trendingCreators.map((c) =>
                    renderCreatorCard(c, "Trending", c.trendingScore)
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Footer CTA */}
        <div className="rounded-3xl border border-neutral-200 bg-neutral-950 p-6 text-white flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FCBC0C]">
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Track Your Growth</span>
            </p>
            <h3 className="mt-1 text-lg font-extrabold">
              See your CreatorRank position, score factors &amp; optional Boost
              metrics.
            </h3>
          </div>
          <Link
            href="/creator-rank"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-5 py-3 text-xs font-extrabold text-neutral-950 hover:bg-[#eab00a]"
          >
            <Users className="h-4 w-4" />
            <span>Open CreatorRank Dashboard</span>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
