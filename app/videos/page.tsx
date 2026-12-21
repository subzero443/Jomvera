import React, { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import PostDetailView from "@/components/jomvera/PostDetailView";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicPostForViewer } from "@/lib/posts/public-post";
import { ArrowLeft, Film } from "lucide-react";

export const metadata: Metadata = {
  title: "Videos · Jomvera",
  description:
    "Watch short creator videos, campus vibes, and trending clips on Jomvera.",
};

export default function VideosFeedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0C0C10] text-sm font-bold text-white/70">
          Loading videos...
        </div>
      }
    >
      <VideosFeedContent />
    </Suspense>
  );
}

async function VideosFeedContent() {
  await connection();

  const admin = createAdminClient();
  const nowIso = new Date().toISOString();

  // Pull the latest active creator/user video post (CinemaVideoPlayer loads all remaining videos in the scroll stream)
  const { data: latestVideos } = await admin
    .from("posts")
    .select("id, content_type, expires_at, expired_at, deletion_status")
    .in("content_type", ["short_video", "long_video"])
    .is("deleted_at", null)
    .is("expired_at", null)
    .eq("deletion_status", "active")
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .order("created_at", { ascending: false })
    .limit(10);

  let selectedResult: Awaited<ReturnType<typeof getPublicPostForViewer>> | null =
    null;

  for (const row of latestVideos || []) {
    const candidate = await getPublicPostForViewer(row.id);
    if (candidate.status === "ok" && candidate.post.media.length > 0) {
      selectedResult = candidate;
      break;
    }
  }

  if (!selectedResult || selectedResult.status !== "ok") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#0C0C10] via-[#16161D] to-[#09090C] px-4 text-center text-white">
        <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-white/10 text-[#FCBC0C] ring-1 ring-white/15">
          <Film className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-xl font-black tracking-tight">
          No videos yet
        </h1>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-neutral-400">
          When creators and users upload MP4 videos (up to 30 MB), they&apos;ll
          appear right here in the Jomvera Videos stream.
        </p>
        <Link
          href="/home"
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-black text-neutral-950 transition hover:bg-[#e5aa06]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home Feed</span>
        </Link>
      </div>
    );
  }

  return (
    <PostDetailView
      initialPost={selectedResult.post}
      viewer={selectedResult.viewer}
      source={selectedResult.source}
    />
  );
}
