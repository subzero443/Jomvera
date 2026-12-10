import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { runExpiredVideoCleanup } from "@/lib/media/video-expiry";

function safeSecretEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function authorizeCronRequest(
  request: NextRequest
): Promise<{ authorized: boolean; triggeredBy: string }> {
  const configuredSecret =
    process.env.VIDEO_CLEANUP_CRON_SECRET || process.env.CRON_SECRET || "";

  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";

  if (
    configuredSecret &&
    bearerToken &&
    safeSecretEqual(bearerToken, configuredSecret)
  ) {
    return { authorized: true, triggeredBy: "supabase_cron" };
  }

  // Allow authenticated Super Admins to run or inspect cleanup securely
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (profile?.role === "superadmin") {
        return { authorized: true, triggeredBy: `admin:${user.id}` };
      }
    }
  } catch {
    // Fall through to unauthorized
  }

  return { authorized: false, triggeredBy: "unauthorized" };
}

async function handleCleanup(request: NextRequest) {
  const auth = await authorizeCronRequest(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: "Unauthorized. Valid cron secret or superadmin session required." },
      { status: 401 }
    );
  }

  try {
    let batchSize: number | undefined;
    let source = auth.triggeredBy;

    if (request.method === "POST") {
      try {
        const body = (await request.json()) as {
          batchSize?: number;
          source?: string;
        };
        if (typeof body?.batchSize === "number") {
          batchSize = body.batchSize;
        }
        if (typeof body?.source === "string" && body.source.trim()) {
          source = body.source.trim().slice(0, 64);
        }
      } catch {
        // Empty JSON body is fine
      }
    }

    const summary = await runExpiredVideoCleanup({
      batchSize,
      triggeredBy: source,
    });

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Expired video cleanup failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return handleCleanup(request);
}

export async function GET(request: NextRequest) {
  return handleCleanup(request);
}
