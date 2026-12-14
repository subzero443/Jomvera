"use client";

import React, { useEffect, useState } from "react";
import JomveraLogo from "@/components/JomveraLogo";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import type { ActivePublicProfile } from "@/app/api/profiles/route";
import { socialStore } from "@/lib/jomvera-store";
import { ArrowRight, Loader2, Sparkles, UserCheck, UserPlus } from "lucide-react";

interface CreatorCandidate {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  isBusinessVerified: boolean;
  isRemote: boolean;
}

interface NewUserCreatorsStepProps {
  currentHandle?: string;
  onContinue: () => void;
  onSkip: () => void;
}

export default function NewUserCreatorsStep({
  currentHandle = "",
  onContinue,
  onSkip,
}: NewUserCreatorsStepProps) {
  const [creators, setCreators] = useState<CreatorCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [followedHandles, setFollowedHandles] = useState<string[]>(() =>
    socialStore.getFollowing()
  );
  const [busyHandle, setBusyHandle] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const normalizedSelf = currentHandle.trim().toLowerCase();

    const loadCreators = async () => {
      const picked: CreatorCandidate[] = [];
      const seenHandles = new Set<string>();

      try {
        const res = await fetch("/api/profiles?limit=15", {
          cache: "no-store",
        });
        if (res.ok) {
          const data: { profiles?: ActivePublicProfile[] } = await res.json();
          for (const profile of data.profiles || []) {
            const handle = profile.username.trim().toLowerCase();
            if (
              !handle ||
              profile.isCurrentUser ||
              (normalizedSelf && handle === normalizedSelf) ||
              seenHandles.has(handle)
            ) {
              continue;
            }
            seenHandles.add(handle);
            picked.push({
              id: profile.id,
              username: handle,
              displayName: profile.displayName || `@${handle}`,
              avatarUrl: profile.avatarUrl || null,
              isVerified: Boolean(profile.isVerified),
              isBusinessVerified: Boolean(profile.isBusinessVerified),
              isRemote: true,
            });
            if (picked.length >= 5) break;
          }
        }
      } catch {
        // Fallback to local creator directory below
      }

      if (picked.length < 5) {
        const fallbackCreators = socialStore.getCreators();
        for (const fallback of fallbackCreators) {
          const handle = fallback.username.trim().toLowerCase();
          if (
            !handle ||
            (normalizedSelf && handle === normalizedSelf) ||
            seenHandles.has(handle)
          ) {
            continue;
          }
          seenHandles.add(handle);
          picked.push({
            id: fallback.id || handle,
            username: handle,
            displayName: fallback.displayName || `@${handle}`,
            avatarUrl: fallback.avatar || null,
            isVerified: Boolean(fallback.isVerified || fallback.badge),
            isBusinessVerified: fallback.badge === "Business",
            isRemote: false,
          });
          if (picked.length >= 5) break;
        }
      }

      if (active) {
        setCreators(picked.slice(0, 5));
        setLoading(false);
      }
    };

    void loadCreators();
    return () => {
      active = false;
    };
  }, [currentHandle]);

  const handleToggleFollow = async (creator: CreatorCandidate) => {
    const normalized = creator.username.trim().toLowerCase();
    if (!normalized) return;

    const currentlyFollowing = followedHandles.some(
      (h) => h.toLowerCase() === normalized
    );
    const nextEnabled = !currentlyFollowing;

    setFollowedHandles((prev) => {
      const filtered = prev.filter((h) => h.toLowerCase() !== normalized);
      const updated = nextEnabled ? [...filtered, normalized] : filtered;
      socialStore.saveFollowing(updated);
      return updated;
    });

    if (!creator.isRemote) return;

    setBusyHandle(normalized);
    try {
      await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: normalized,
          enabled: nextEnabled,
        }),
      });
    } catch {
      // Keep optimistic local follow state if offline
    } finally {
      setBusyHandle(null);
    }
  };

  const followedInListCount = creators.filter((c) =>
    followedHandles.some((h) => h.toLowerCase() === c.username.toLowerCase())
  ).length;

  return (
    <div className="jomvera-auth-card relative z-10 w-full max-w-lg rounded-3xl border border-white/80 bg-white/88 p-5 shadow-[0_24px_80px_rgba(10,10,10,0.2)] backdrop-blur-md sm:p-7">
      <div className="absolute right-4 top-4 sm:right-5 sm:top-5">
        <ThemeToggle variant="compact" />
      </div>

      <div className="mb-4 flex justify-center">
        <JomveraLogo size="md" whiteBg={false} />
      </div>

      <div className="mb-5 text-center">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF08A]/85 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
          <Sparkles className="h-3 w-3 text-[#C68400]" />
          <span>Campus Creators</span>
        </span>
        <h1 className="mt-2 text-xl font-extrabold tracking-tight text-neutral-950 sm:text-2xl">
          Follow Jomvera Creators
        </h1>
        <p className="mt-1 text-xs text-neutral-700 sm:text-sm">
          Follow creators to personalize your campus feed, or skip for now.
        </p>
      </div>

      <div className="space-y-2.5">
        {loading ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-white/80 px-3.5 py-2.5 animate-pulse"
            >
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-full bg-neutral-200" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 rounded bg-neutral-200" />
                  <div className="h-2.5 w-20 rounded bg-neutral-100" />
                </div>
              </div>
              <div className="h-8 w-20 rounded-full bg-neutral-200" />
            </div>
          ))
        ) : (
          creators.map((creator) => {
            const isFollowing = followedHandles.some(
              (h) => h.toLowerCase() === creator.username.toLowerCase()
            );
            const isBusy = busyHandle === creator.username.toLowerCase();

            return (
              <div
                key={creator.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-200/85 bg-white/90 px-3.5 py-2.5 shadow-2xs transition hover:border-[#FCBC0C]/70"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar
                    src={creator.avatarUrl}
                    name={creator.displayName}
                    handle={creator.username}
                    shape={creator.isBusinessVerified ? "business" : "circle"}
                    className="h-11 w-11"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-sm font-extrabold text-neutral-950">
                        {creator.displayName}
                      </p>
                      {creator.isVerified && (
                        <VerifiedTick
                          variant={
                            creator.isBusinessVerified ? "business" : "creator"
                          }
                          className="h-3.5 w-3.5 shrink-0"
                        />
                      )}
                    </div>
                    <p className="truncate text-xs font-semibold text-neutral-500">
                      @{creator.username}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleToggleFollow(creator)}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition active:scale-95 disabled:opacity-60 ${
                    isFollowing
                      ? "border border-neutral-300 bg-neutral-100 text-neutral-900 hover:bg-neutral-200"
                      : "bg-neutral-950 text-white hover:bg-neutral-800"
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : isFollowing ? (
                    <UserCheck className="h-3.5 w-3.5 text-[#E5A00D]" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5 text-[#FCBC0C]" />
                  )}
                  <span>{isFollowing ? "Following" : "Follow"}</span>
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onSkip}
          className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-neutral-300 bg-white/95 px-4 py-3 text-xs font-extrabold text-neutral-800 transition hover:bg-neutral-100 active:scale-[0.98] sm:text-sm"
        >
          Skip
        </button>
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FCBC0C] px-4 py-3 text-xs font-black text-neutral-950 shadow-sm transition hover:bg-[#E5A00D] active:scale-[0.98] sm:text-sm"
        >
          <span>
            {followedInListCount > 0
              ? `Continue (${followedInListCount})`
              : "Continue"}
          </span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </button>
      </div>
    </div>
  );
}
