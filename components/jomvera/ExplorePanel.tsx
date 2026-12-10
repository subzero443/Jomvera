"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import PostCard from "@/components/jomvera/PostCard";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import { computeTrendingScore } from "@/lib/jomvera-social";
import { socialStore } from "@/lib/jomvera-store";
import { isPostExpired } from "@/lib/media/video-expiry-helpers";
import { getPostPermalinkPath } from "@/lib/posts/share-utils";
import {
  Search,
  TrendingUp,
  Hash,
  Users,
  Sparkles,
} from "lucide-react";

export type ExploreSearchCategory = "posts" | "people" | "hashtags";

const INTEREST_TOPICS = [
  "All Interests",
  "Memes & Comedy",
  "Scholarships",
  "Graphic Design",
  "Software Engineering",
  "Startups",
];

interface ExplorePanelProps {
  initialQuery?: string;
  initialTab?: ExploreSearchCategory;
  showHeading?: boolean;
}

export default function ExplorePanel({
  initialQuery = "",
  initialTab = "posts",
  showHeading = true,
}: ExplorePanelProps) {
  const [query, setQuery] = useState(initialQuery);
  const [searchCategory, setSearchCategory] =
    useState<ExploreSearchCategory>(initialTab);
  const [selectedInterest, setSelectedInterest] = useState("All Interests");

  const [posts, setPosts] = useState(() => socialStore.getPosts());
  const [creators] = useState(() => socialStore.getCreators());
  const [following, setFollowing] = useState(() => socialStore.getFollowing());
  const [likedIds, setLikedIds] = useState(() => socialStore.getLikedIds());
  const [repostedIds, setRepostedIds] = useState(() =>
    socialStore.getRepostedIds()
  );
  const [savedPostIds, setSavedPostIds] = useState(() =>
    socialStore.getSavedPostIds()
  );
  const [settings] = useState(() => socialStore.getSettings());

  // Publicly accessible posts only (exclude private accounts unless followed, and exclude long videos)
  const publicPosts = useMemo(() => {
    return posts.filter(
      (p) =>
        !p.deletedAt &&
        !isPostExpired(p) &&
        p.contentType !== "long_video" &&
        (!p.isPrivateAuthor ||
          p.authorHandle === settings.currentUsername ||
          following.includes(p.authorHandle))
    );
  }, [posts, settings.currentUsername, following]);

  // Defined Trending Ranking: computed strictly by computeTrendingScore
  const trendingPosts = useMemo(() => {
    return [...publicPosts]
      .sort((a, b) => computeTrendingScore(b) - computeTrendingScore(a))
      .slice(0, 4);
  }, [publicPosts]);

  // Popular hashtags ranked by frequency + engagement
  const popularHashtags = useMemo(() => {
    const counts = new Map<string, { count: number; score: number }>();
    for (const p of publicPosts) {
      const score = computeTrendingScore(p);
      for (const tag of p.hashtags) {
        const current = counts.get(tag) || { count: 0, score: 0 };
        counts.set(tag, {
          count: current.count + 1,
          score: current.score + score,
        });
      }
    }
    return Array.from(counts.entries())
      .map(([tag, data]) => ({ tag, ...data }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [publicPosts]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publicPosts.filter((p) => {
      const matchesInterest =
        selectedInterest === "All Interests" ||
        p.caption
          .toLowerCase()
          .includes(selectedInterest.split(" ")[0].toLowerCase()) ||
        (selectedInterest === "Scholarships" && p.pillar === "education") ||
        (selectedInterest === "Graphic Design" && p.pillar === "earnings") ||
        (selectedInterest === "Startups" && p.pillar === "careers");

      const matchesQuery =
        !q ||
        (searchCategory === "hashtags"
          ? p.hashtags.some((h) => h.includes(q.startsWith("#") ? q : `#${q}`))
          : p.caption.toLowerCase().includes(q) ||
            p.authorName.toLowerCase().includes(q) ||
            p.authorHandle.toLowerCase().includes(q));

      return matchesInterest && matchesQuery;
    });
  }, [publicPosts, query, searchCategory, selectedInterest]);

  const filteredCreators = useMemo(() => {
    const q = query.trim().replace(/^@/, "").toLowerCase();
    return creators.filter(
      (c) =>
        !q ||
        c.displayName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.campus.toLowerCase().includes(q) ||
        c.interests.some((i) => i.toLowerCase().includes(q))
    );
  }, [creators, query]);

  const toggleFollow = (handle: string) => {
    setFollowing((prev) => {
      const next = prev.includes(handle)
        ? prev.filter((h) => h !== handle)
        : [...prev, handle];
      socialStore.saveFollowing(next);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {showHeading && (
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-neutral-950">
            Trending &amp; Explore
          </h1>
          <p className="text-xs text-neutral-500">
            Discover trending campus gist, creators, hashtags, and interest hubs.
          </p>
        </div>
      )}

      {/* Search + Category Tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, trending posts, or #hashtags..."
            className="w-full rounded-full border border-neutral-300 bg-white py-3 pl-11 pr-4 text-sm text-neutral-950 outline-none focus:border-neutral-950"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "posts", label: "Posts" },
              { id: "people", label: "People" },
              { id: "hashtags", label: "Hashtags" },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSearchCategory(cat.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition ${
                searchCategory === cat.id
                  ? "bg-neutral-950 text-white"
                  : "border border-neutral-200 bg-white text-neutral-700"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Popular Hashtags */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
          <Hash className="h-4 w-4 text-[#E5A00D]" />
          <span>Popular Hashtags</span>
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {popularHashtags.map((item) => (
            <button
              key={item.tag}
              type="button"
              onClick={() => {
                setQuery(item.tag);
                setSearchCategory("hashtags");
              }}
              className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              {item.tag} ({item.count})
            </button>
          ))}
        </div>
      </div>

      {/* Ranked Trending Content */}
      {searchCategory !== "people" && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
              <TrendingUp className="h-4 w-4 text-[#E5A00D]" />
              <span>Trending Content (Engagement × Recency Ranked)</span>
            </h2>
            <span className="text-[11px] font-semibold text-neutral-500">
              Top {trendingPosts.length} by live ranking score
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {trendingPosts.map((post, idx) => (
              <div
                key={post.id}
                className="rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-amber-300"
              >
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#E5A00D]">#{idx + 1} Trending</span>
                  <span className="text-emerald-700">
                    Score: {computeTrendingScore(post)}
                  </span>
                </div>
                <Link
                  href={`/${encodeURIComponent(post.authorHandle)}/profile`}
                  className="mt-1.5 block text-xs font-extrabold text-neutral-950 hover:underline"
                >
                  {post.authorName} (@{post.authorHandle})
                </Link>
                <Link
                  href={getPostPermalinkPath(post.id)}
                  className="mt-1 block line-clamp-2 text-xs text-neutral-600 hover:text-neutral-950"
                >
                  {post.caption}
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Suggested Creators */}
      <section className="rounded-3xl border border-neutral-200 bg-white p-5">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
          <Users className="h-4 w-4 text-[#E5A00D]" />
          <span>
            {searchCategory === "people"
              ? "People Results"
              : "Suggested Creators"}
          </span>
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {filteredCreators.map((creator) => {
            const isFollowing = following.includes(creator.username);
            return (
              <div
                key={creator.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-3"
              >
                <Link
                  href={`/${encodeURIComponent(creator.username)}/profile`}
                  className="flex min-w-0 items-center gap-3"
                >
                  <Image
                    src={creator.avatar}
                    alt={creator.displayName}
                    width={40}
                    height={40}
                    unoptimized
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="truncate text-xs font-extrabold text-neutral-950">
                        {creator.displayName}
                      </p>
                      {(creator.isVerified || creator.badge) && (
                        <VerifiedTick
                          variant={
                            creator.badge === "Business"
                              ? "business"
                              : "creator"
                          }
                          className="h-4 w-4"
                        />
                      )}
                    </div>
                    <p className="truncate text-[11px] text-neutral-500">
                      @{creator.username} · {creator.campus}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => toggleFollow(creator.username)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                    isFollowing
                      ? "border border-neutral-300 bg-white text-neutral-800"
                      : "bg-neutral-950 text-white"
                  }`}
                >
                  {isFollowing ? "Following" : "Follow"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interest-Based Content & Search Results */}
      {searchCategory !== "people" && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
              <Sparkles className="h-4 w-4 text-[#E5A00D]" />
              <span>Interest-Based Feed</span>
            </h2>
          </div>

          <div className="mb-4 flex flex-wrap gap-2">
            {INTEREST_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setSelectedInterest(topic)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  selectedInterest === topic
                    ? "bg-[#FCBC0C] text-neutral-950"
                    : "border border-neutral-200 bg-white text-neutral-700"
                }`}
              >
                {topic}
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-white">
            {filteredPosts.length === 0 ? (
              <p className="p-8 text-center text-xs text-neutral-500">
                No matching posts found.
              </p>
            ) : (
              filteredPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  isLiked={likedIds.includes(post.id)}
                  isReposted={repostedIds.includes(post.id)}
                  isSaved={savedPostIds.includes(post.id)}
                  isFollowing={following.includes(post.authorHandle)}
                  onToggleLike={(id) => {
                    const next = likedIds.includes(id)
                      ? likedIds.filter((i) => i !== id)
                      : [...likedIds, id];
                    setLikedIds(next);
                    socialStore.saveLikedIds(next);
                  }}
                  onToggleRepost={(id) => {
                    const next = repostedIds.includes(id)
                      ? repostedIds.filter((i) => i !== id)
                      : [...repostedIds, id];
                    setRepostedIds(next);
                    socialStore.saveRepostedIds(next);
                    const isReposting = !repostedIds.includes(id);
                    const updatedPosts = posts.map((item) =>
                      item.id === id
                        ? {
                            ...item,
                            repostsCount: Math.max(
                              0,
                              item.repostsCount + (isReposting ? 1 : -1)
                            ),
                          }
                        : item
                    );
                    setPosts(updatedPosts);
                    socialStore.savePosts(updatedPosts);
                  }}
                  onToggleSave={(id) => {
                    const next = savedPostIds.includes(id)
                      ? savedPostIds.filter((postId) => postId !== id)
                      : [...savedPostIds, id];
                    setSavedPostIds(next);
                    socialStore.saveSavedPostIds(next);
                  }}
                  onToggleFollow={toggleFollow}
                  onAddComment={(id, content) => {
                    const next = posts.map((p) =>
                      p.id === id
                        ? {
                            ...p,
                            comments: [
                              ...p.comments,
                              {
                                id: `c-${Date.now()}`,
                                authorName: settings.displayName,
                                authorHandle: settings.currentUsername,
                                authorAvatar:
                                  settings.avatarUrl || creators[0].avatar,
                                content,
                                createdAt: "Just now",
                              },
                            ],
                          }
                        : p
                    );
                    setPosts(next);
                    socialStore.savePosts(next);
                  }}
                  onHidePost={() => {}}
                  onReportPost={() => {}}
                />
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
