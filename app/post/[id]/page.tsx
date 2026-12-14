import React, { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import JomveraLogo from "@/components/JomveraLogo";
import PostDetailView from "@/components/jomvera/PostDetailView";
import {
  getPublicPostForMetadata,
  getPublicPostForViewer,
} from "@/lib/posts/public-post";
import { getPostPermalinkUrl, getSiteOrigin } from "@/lib/posts/share-utils";
import { Lock, FileX2 } from "lucide-react";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const result = await getPublicPostForMetadata(id);
  const siteOrigin = getSiteOrigin();
  const canonicalUrl = getPostPermalinkUrl(id, siteOrigin);

  if (result.status !== "ok") {
    return {
      title: "Post on Jomvera",
      description:
        "Discover campus creators, content, scholarships, and opportunities on Jomvera.",
      robots: {
        index: false,
        follow: false,
      },
      openGraph: {
        title: "Jomvera — Discover more and Connect",
        description:
          "Campus content, creators, scholarships, and opportunities.",
        siteName: "Jomvera",
        type: "website",
        url: canonicalUrl,
      },
    };
  }

  const { post } = result;
  const cleanCaption = post.caption.replace(/\s+/g, " ").trim();
  const description =
    cleanCaption.length > 180
      ? `${cleanCaption.slice(0, 177)}...`
      : cleanCaption || `Post by @${post.authorHandle} on Jomvera`;
  const title = `${post.authorName} (@${post.authorHandle}) on Jomvera`;

  const primaryImageUrl =
    (post.contentType === "image" || post.contentType === "carousel") &&
    post.media[0]?.type === "image" &&
    post.media[0]?.url
      ? post.media[0].url
      : post.contentType === "short_video" && post.media[0]?.thumbnailUrl
        ? post.media[0].thumbnailUrl
        : `${siteOrigin}/api/og/post/${encodeURIComponent(post.id)}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "Jomvera",
      type: "article",
      publishedTime: post.createdAtIso,
      authors: [`@${post.authorHandle}`],
      images: [
        {
          url: primaryImageUrl,
          width: 1200,
          height: 630,
          alt: `${post.authorName} on Jomvera`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [primaryImageUrl],
    },
  };
}

export default function PublicPostPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAF8] px-4 py-8 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="h-14 animate-pulse rounded-2xl bg-neutral-200" />
            <div className="h-96 animate-pulse rounded-3xl bg-white border border-neutral-200" />
          </div>
        </div>
      }
    >
      <PublicPostPageContent params={params} />
    </Suspense>
  );
}

async function PublicPostPageContent({ params }: PageProps) {
  await connection();
  const { id } = await params;
  const result = await getPublicPostForViewer(id);

  if (result.status === "ok") {
    return (
      <PostDetailView
        initialPost={result.post}
        source={result.source}
        viewer={result.viewer}
      />
    );
  }

  if (result.status === "private") {
    const loginHref = `/login?redirect=${encodeURIComponent(`/post/${id}`)}`;
    return (
      <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
        <header className="border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
            <JomveraLogo size="xs" whiteBg={false} href="/" />
            <Link
              href={loginHref}
              className="rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white"
            >
              Sign in
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-700">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-extrabold text-neutral-950">
              This post is private
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-neutral-500">
              Only approved followers
              {result.authorHandle ? ` of @${result.authorHandle}` : ""} can view
              this post. Sign in with an authorised account to view it.
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <Link
                href={loginHref}
                className="rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white"
              >
                Sign in
              </Link>
              <Link
                href="/"
                className="rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-extrabold text-neutral-900"
              >
                Explore Jomvera
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 sm:px-6">
          <JomveraLogo size="xs" whiteBg={false} href="/" />
          <Link
            href="/"
            className="rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950"
          >
            Open Jomvera
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
            <FileX2 className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-extrabold text-neutral-950">
            Post unavailable
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500">
            This post may have been deleted or is no longer publicly accessible.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <Link
              href="/home"
              className="rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white"
            >
              Go to Feed
            </Link>
            <Link
              href="/"
              className="rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-extrabold text-neutral-900"
            >
              Home Page
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
