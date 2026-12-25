import crypto from "crypto";
import type { NextRequest } from "next/server";

function safeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Authorizes internal cron routes via CRON_SECRET bearer token, Vercel Cron
 * header (when CRON_SECRET is unset), or x-jomvera-cron-key header.
 */
export function authorizeCronRequest(request: NextRequest): boolean {
  const configuredSecret = (process.env.CRON_SECRET || "").trim();
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  if (
    configuredSecret &&
    bearerToken &&
    safeSecretEqual(bearerToken, configuredSecret)
  ) {
    return true;
  }

  if (!configuredSecret && request.headers.get("x-vercel-cron") === "1") {
    return true;
  }

  const cronHeader = (request.headers.get("x-jomvera-cron-key") || "").trim();
  const fallbackSecret =
    configuredSecret || (process.env.VIDEO_CLEANUP_CRON_SECRET || "").trim();
  if (
    fallbackSecret &&
    cronHeader &&
    safeSecretEqual(cronHeader, fallbackSecret)
  ) {
    return true;
  }

  return false;
}
