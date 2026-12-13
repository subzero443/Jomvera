"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import type { ActivePublicProfile } from "@/app/api/profiles/route";
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  GraduationCap,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";

interface SuggestedCampusPanelProps {
  profiles: ActivePublicProfile[];
  followingHandles: string[];
  pendingFollowHandles: string[];
  loading?: boolean;
  refreshing?: boolean;
  onToggleFollow: (username: string) => void;
  onRefresh?: () => void;
}

function formatCompactFollowers(count: number): string {
  const safe = Math.max(0, Number.isFinite(count) ? count : 0);
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(safe >= 10_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  }
  if (safe >= 1_000) {
    return `${(safe / 1_000).toFixed(safe >= 10_000 ? 0 : 1).replace(/\.0$/, "")}K`;
  }
  return safe.toLocaleString();
}

export default function SuggestedCampusPanel({
  profiles,
  followingHandles,
  pendingFollowHandles,
  loading = false,
  refreshing = false,
  onToggleFollow,
  onRefresh,
}: SuggestedCampusPanelProps) {
  const [filterText, setFilterText] = useState("");
  const [expanded, setExpanded] = useState(false);

  const followingSet = useMemo(
    () => new Set(followingHandles.map((h) => h.toLowerCase())),
    [followingHandles]
  );

  const pendingSet = useMemo(
    () => new Set(pendingFollowHandles.map((h) => h.toLowerCase())),
    [pendingFollowHandles]
  );

  const filteredProfiles = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return profiles;

    return profiles.filter(
      (person) =>
        person.displayName.toLowerCase().includes(q) ||
        person.username.toLowerCase().includes(q) ||
        (person.campus || "").toLowerCase().includes(q) ||
        (person.bio || "").toLowerCase().includes(q)
    );
  }, [profiles, filterText]);

  const initialLimit = 5;
  const maxExpandedLimit = 12;
  const visibleProfiles = expanded
    ? filteredProfiles.slice(0, maxExpandedLimit)
    : filteredProfiles.slice(0, initialLimit);
  const remainingCount = Math.max(
    0,
    Math.min(filteredProfiles.length, maxExpandedLimit) - initialLimit
  );

  return (
    <section
      aria-label="Suggested people to follow on campus"
      className="overflow-hidden rounded-[26px] border border-neutral-200 bg-white shadow-[0_10px_30px_-18px_rgba(15,23,42,0.16)]"
    >
      {/* Signature Jomvera gold top highlight bar */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-[#FCBC0C] via-[#FDE047] to-[#E5A00D]"
      />

      {/* Header */}
      <div className="px-4 pb-3 pt-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C] shadow-xs">
              <Flame className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-[14px] font-black tracking-tight text-neutral-950">
                Suggested On Campus
              </h2>
              <p className="truncate text-[11px] text-neutral-500">
                Most followed voices across campus
              </p>
            </div>
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing || loading}
              aria-label="Refresh campus suggestions"
              title="Refresh suggestions"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-600 transition hover:border-neutral-300 hover:bg-neutral-100 hover:text-neutral-950 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-[#E5A00D]" : ""}`}
              />
            </button>
          )}
        </div>

        {/* Single Top Followed pill bar for all users */}
        <div className="mt-3 flex items-center justify-between rounded-full border border-neutral-200/80 bg-[#FAFAF8] px-3 py-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-neutral-950">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FCBC0C]" />
            <span>Top Followed</span>
          </span>
          <span className="text-[10px] font-bold text-neutral-500">
            All Campuses
          </span>
        </div>

        {/* Compact Quick Filter (appears when there are enough profiles to browse) */}
        {profiles.length > 4 && (
          <div className="mt-2.5 flex items-center gap-2 rounded-full border border-neutral-200/80 bg-[#FAFAF8] px-3 py-1.5 focus-within:border-neutral-950">
            <Search className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Find @handle or campus..."
              aria-label="Filter suggested people on campus"
              className="min-w-0 flex-1 bg-transparent text-[11px] font-bold text-neutral-950 outline-none placeholder:text-neutral-400"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText("")}
                aria-label="Clear filter"
                className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-200 hover:text-neutral-800"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="border-t border-neutral-100">
        {loading ? (
          <div className="divide-y divide-neutral-100">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={`skeleton-${idx}`}
                className="flex items-center gap-2.5 px-4 py-3"
              >
                <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-neutral-100" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="h-3 w-24 animate-pulse rounded-full bg-neutral-100" />
                  <div className="h-2.5 w-16 animate-pulse rounded-full bg-neutral-100" />
                </div>
                <div className="h-7 w-16 shrink-0 animate-pulse rounded-full bg-neutral-100" />
              </div>
            ))}
          </div>
        ) : visibleProfiles.length === 0 ? (
          <div className="px-4 py-7 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-[#A36D00]">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <p className="mt-2.5 text-xs font-extrabold text-neutral-900">
              {filterText.trim()
                ? "No campus matches found"
                : "No suggestions available yet"}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
              {filterText.trim()
                ? "Try searching another name, handle, or campus."
                : "Campus leaders will appear here as creators join."}
            </p>
            {filterText.trim() && (
              <button
                type="button"
                onClick={() => setFilterText("")}
                className="mt-3 cursor-pointer rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
              >
                Clear Filter
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {visibleProfiles.map((person, index) => {
              const handleLower = person.username.toLowerCase();
              const isFollowingPerson = followingSet.has(handleLower);
              const isPending = pendingSet.has(handleLower);
              const displayFollowers = Math.max(
                0,
                person.followersCount +
                  (isFollowingPerson && !person.isFollowing
                    ? 1
                    : !isFollowingPerson && person.isFollowing
                      ? -1
                      : 0)
              );
              const showRankBadge = !filterText.trim() && index < 3;

              return (
                <div
                  key={person.id}
                  className="group flex items-start justify-between gap-2.5 px-4 py-3 transition-colors hover:bg-neutral-50"
                >
                  <Link
                    href={`/${encodeURIComponent(person.username)}/profile`}
                    className="flex min-w-0 flex-1 items-start gap-2.5"
                  >
                    <div className="relative shrink-0 pt-0.5">
                      <UserAvatar
                        src={person.avatarUrl}
                        name={person.displayName}
                        handle={person.username}
                        shape={person.isBusinessVerified ? "business" : "circle"}
                        className={`h-10 w-10 ${
                          showRankBadge && index === 0
                            ? "ring-2 ring-[#FCBC0C]"
                            : showRankBadge
                              ? "ring-1 ring-amber-300"
                              : "ring-1 ring-neutral-200"
                        }`}
                      />
                      {showRankBadge && (
                        <span
                          aria-label={`Rank ${index + 1}`}
                          className={`absolute -bottom-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border border-neutral-200 px-1 text-[9px] font-black leading-none shadow-xs ${
                            index === 0
                              ? "border-[#FCBC0C]/60 bg-neutral-950 text-[#FCBC0C]"
                              : "border-amber-200 bg-amber-100 text-[#A36D00]"
                          }`}
                        >
                          {index + 1}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="truncate text-[13px] font-extrabold leading-snug text-neutral-950 transition-colors group-hover:text-[#A36D00]">
                          {person.displayName}
                        </p>
                        {person.isVerified && (
                          <VerifiedTick
                            variant={
                              person.isBusinessVerified ? "business" : "creator"
                            }
                            className="h-3.5 w-3.5 shrink-0"
                          />
                        )}
                      </div>

                      <p className="truncate text-[11px] font-bold text-neutral-500">
                        @{person.username}
                      </p>

                      {person.bio && (
                        <p className="mt-1 line-clamp-1 text-[11px] leading-snug text-neutral-600">
                          {person.bio}
                        </p>
                      )}

                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold text-[#A36D00]">
                          {formatCompactFollowers(displayFollowers)}{" "}
                          {displayFollowers === 1 ? "follower" : "followers"}
                        </span>

                        {person.campus && (
                          <span className="inline-flex max-w-[112px] items-center gap-1 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-700">
                            <GraduationCap className="h-2.5 w-2.5 shrink-0 text-neutral-500" />
                            <span className="truncate">{person.campus}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onToggleFollow(person.username)}
                    aria-label={
                      isFollowingPerson
                        ? `Unfollow ${person.displayName}`
                        : `Follow ${person.displayName}`
                    }
                    className={`mt-0.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition active:scale-95 disabled:opacity-60 ${
                      isFollowingPerson
                        ? "border border-neutral-200 bg-white text-neutral-800 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        : "bg-neutral-950 text-[#FCBC0C] shadow-xs hover:bg-neutral-800"
                    }`}
                  >
                    {isFollowingPerson ? (
                      <>
                        <Check className="h-3 w-3 stroke-[2.6]" />
                        <span>Following</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-3 w-3 stroke-[2.4]" />
                        <span>Follow</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer */}
      {!loading && visibleProfiles.length > 0 && (
        <div className="border-t border-neutral-100 bg-[#FAFAF8] px-4 py-2.5">
          {remainingCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full py-1 text-[11px] font-extrabold text-neutral-800 transition hover:text-[#A36D00]"
            >
              <span>
                {expanded
                  ? "Show fewer suggestions"
                  : `Show ${remainingCount} more on campus`}
              </span>
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          ) : (
            <p className="text-center text-[10px] font-bold text-neutral-500">
              Ranked live by campus followers
            </p>
          )}
        </div>
      )}
    </section>
  );
}
