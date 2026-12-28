import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetSeconds: number;
}

// Graceful per-instance fallback if Supabase RPC check_ai_rate_limit is not yet migrated
const memoryBuckets = new Map<string, { start: number; count: number }>();

function checkMemoryRateLimit(
  bucketKey: string,
  maxHits: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const existing = memoryBuckets.get(bucketKey);

  if (!existing || now - existing.start >= windowMs) {
    memoryBuckets.set(bucketKey, { start: now, count: 1 });
    // Prevent unbounded growth
    if (memoryBuckets.size > 2000) {
      const oldestKey = memoryBuckets.keys().next().value;
      if (oldestKey) memoryBuckets.delete(oldestKey);
    }
    return { allowed: true, remaining: maxHits - 1, resetSeconds: windowSeconds };
  }

  existing.count += 1;
  const resetSeconds = Math.max(
    1,
    Math.ceil((windowMs - (now - existing.start)) / 1000)
  );
  return {
    allowed: existing.count <= maxHits,
    remaining: Math.max(0, maxHits - existing.count),
    resetSeconds,
  };
}

export function getClientIdentifier(
  request: NextRequest,
  userId?: string | null
): string {
  if (userId) return `u:${userId}`;
  const fwd = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const ip = (fwd?.split(",")[0] || realIp || "anon").trim().slice(0, 64);
  return `ip:${ip}`;
}

export async function enforceAiRateLimit(params: {
  request: NextRequest;
  routeKey: string;
  userId?: string | null;
  maxHits: number;
  windowSeconds: number;
}): Promise<NextResponse | null> {
  const { request, routeKey, userId, maxHits, windowSeconds } = params;
  const bucketKey = `${routeKey}:${getClientIdentifier(request, userId)}`;

  let result: RateLimitResult | null = null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("check_ai_rate_limit", {
      p_bucket_key: bucketKey,
      p_max_hits: maxHits,
      p_window_seconds: windowSeconds,
    });
    if (!error && Array.isArray(data) && data[0]) {
      result = {
        allowed: Boolean(data[0].allowed),
        remaining: Number(data[0].remaining ?? 0),
        resetSeconds: Number(data[0].reset_seconds ?? windowSeconds),
      };
    }
  } catch {
    // Fall back to in-memory window if RPC is unavailable
  }

  if (!result) {
    result = checkMemoryRateLimit(bucketKey, maxHits, windowSeconds);
  }

  if (!result.allowed) {
    return NextResponse.json(
      {
        error: `Too many AI requests. Please wait ${result.resetSeconds}s and try again.`,
        retryAfter: result.resetSeconds,
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(result.resetSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  return null;
}
