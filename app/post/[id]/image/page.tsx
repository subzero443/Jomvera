import React, { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import PostImageViewer from "@/components/jomvera/PostImageViewer";
import { getPublicPostForViewer } from "@/lib/posts/public-post";
import { ArrowLeft, FileX2, Lock } from "lucide-react";

type ImagePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ i?: string }>;
};

export default function PostImageViewPage({
  params,
  searchParams,
}: ImagePageProps) {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 flex items-center justify-center bg-black text-sm font-bold text-white/60">
          Loading image...
        </div>
      }
    >
      <PostImageViewContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PostImageViewContent({
  params,
  searchParams,
}: ImagePageProps) {
  await connection();
  const { id } = await params;
  const resolvedSearch = await searchParams;
  const parsedIdx = Number.parseInt(resolvedSearch.i || "0", 10);
  const initialIndex = Number.isFinite(parsedIdx) && parsedIdx >= 0 ? parsedIdx : 0;

  const result = await getPublicPostForViewer(id);

  if (result.status !== "ok") {
    const isPrivate = result.status === "private";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black px-4 text-center text-white">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[#FCBC0C]">
          {isPrivate ? (
            <Lock className="h-6 w-6" />
          ) : (
            <FileX2 className="h-6 w-6" />
          )}
        </div>
        <h1 className="mt-4 text-lg font-black">
          {isPrivate ? "This post is private" : "Image not found"}
        </h1>
        <p className="mt-1.5 max-w-sm text-xs text-white/65">
          {isPrivate
            ? "Follow this creator or sign in to view this post."
            : "This image may have been removed or is unavailable."}
        </p>
        <Link
          href="/home"
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-extrabold text-neutral-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>
    );
  }

  const { post } = result;
  const images = (post.media || [])
    .filter((item) => item.type === "image" && Boolean(item.url))
    .map((item) => ({
      url: item.url,
      alt: item.alt || `${post.authorName}'s photo`,
    }));

  if (images.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black px-4 text-center text-white">
        <p className="text-sm font-bold text-white/80">
          This post doesn&apos;t have any images to preview.
        </p>
        <Link
          href={`/post/${encodeURIComponent(post.id)}`}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-5 py-2.5 text-xs font-extrabold text-neutral-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Open Post</span>
        </Link>
      </div>
    );
  }

  return (
    <PostImageViewer
      postId={post.id}
      authorName={post.authorName}
      authorHandle={post.authorHandle}
      authorAvatar={post.authorAvatar}
      authorBadge={post.authorBadge || null}
      caption={post.caption}
      images={images}
      initialIndex={initialIndex}
      initialComments={post.comments || []}
      initialCommentsCount={post.commentsCount || 0}
      isAuthenticated={Boolean(result.viewer?.isAuthenticated)}
    />
  );
}
