import type { NextRequest } from "next/server";

const CANONICAL_PRODUCTION_SITE_URL = "https://jomvera.vercel.app";

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const parsed = new URL(
      /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    );
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical public origin used for Supabase email authentication
 * redirects (signup confirmation, password reset, email change).
 *
 * - Keeps localhost / 127.0.0.1 origins during local development.
 * - Always uses NEXT_PUBLIC_SITE_URL / NEXT_PUBLIC_APP_URL (defaulting to
 *   https://jomvera.vercel.app) in production so emails never fall back to
 *   secondary Vercel aliases like jomvera-jomvera.vercel.app.
 */
export function resolveAuthSiteUrl(request?: NextRequest): string {
  if (request) {
    const reqOrigin = request.nextUrl.origin;
    if (
      reqOrigin.startsWith("http://localhost") ||
      reqOrigin.startsWith("http://127.0.0.1")
    ) {
      return reqOrigin.replace(/\/+$/, "");
    }
  }

  return (
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL) ||
    CANONICAL_PRODUCTION_SITE_URL
  );
}
