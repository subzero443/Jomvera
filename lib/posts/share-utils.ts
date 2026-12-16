import { SocialPost } from "@/lib/jomvera-social";

const DEFAULT_SITE_URL = "https://jomvera.vercel.app";

export function getSiteOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin.replace(/\/$/, "");
  }
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/$/, "");
  }
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdUrl) {
    return `https://${vercelProdUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  }
  return DEFAULT_SITE_URL;
}

export function getJomveraDomainLabel(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const candidate =
    configured ||
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : DEFAULT_SITE_URL);
  try {
    const parsed = new URL(candidate);
    if (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1"
    ) {
      return "jomvera.vercel.app";
    }
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return "jomvera.vercel.app";
  }
}

export function getPostPermalinkPath(postId: string): string {
  return `/post/${encodeURIComponent(postId)}`;
}

export function getPostPermalinkUrl(postId: string, origin?: string): string {
  const base = (origin || getSiteOrigin()).replace(/\/$/, "");
  return `${base}${getPostPermalinkPath(postId)}`;
}

export function buildPostShareText(
  post: Pick<SocialPost, "authorName" | "authorHandle" | "caption">
): string {
  const cleanedCaption = post.caption.replace(/\s+/g, " ").trim();
  const snippet =
    cleanedCaption.length > 160
      ? `${cleanedCaption.slice(0, 157)}...`
      : cleanedCaption;

  if (!snippet) {
    return `Check out this post by @${post.authorHandle} on Jomvera`;
  }
  return `"${snippet}" — @${post.authorHandle} on Jomvera`;
}

export interface PlatformShareLinks {
  whatsapp: string;
  x: string;
  telegram: string;
}

export function buildPlatformShareLinks(
  post: Pick<SocialPost, "id" | "authorName" | "authorHandle" | "caption">,
  permalinkUrl: string
): PlatformShareLinks {
  const text = buildPostShareText(post);
  const combined = `${text}\n${permalinkUrl}`;

  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(combined)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      text
    )}&url=${encodeURIComponent(permalinkUrl)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(
      permalinkUrl
    )}&text=${encodeURIComponent(text)}`,
  };
}
