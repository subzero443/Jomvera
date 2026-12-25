import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authorizeCronRequest } from "@/lib/opportunities/cron-auth";
import { verifyOfficialUrl } from "@/lib/opportunities/gemini-client";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function runVerification(request: NextRequest) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("opportunities")
      .select("id, title, external_url, status")
      .eq("status", "open")
      .not("external_url", "is", null)
      .order("last_verified_at", { ascending: true, nullsFirst: true })
      .limit(40);

    if (error) {
      return NextResponse.json(
        {
          success: false,
          missingColumns: /does not exist|schema cache/i.test(
            error.message || ""
          ),
          error: error.message,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const rows = Array.isArray(data) ? data : [];
    const checkedAt = new Date().toISOString();
    let liveCount = 0;
    let checkCount = 0;

    await Promise.all(
      rows.map(async (row) => {
        const url = String(row.external_url || "").trim();
        if (!/^https?:\/\//i.test(url)) return;
        const ok = await verifyOfficialUrl(url);
        const linkStatus = ok ? "live" : "check";
        if (ok) liveCount += 1;
        else checkCount += 1;

        await admin
          .from("opportunities")
          .update({
            link_status: linkStatus,
            last_verified_at: checkedAt,
          })
          .eq("id", row.id);
      })
    );

    return NextResponse.json(
      {
        success: true,
        checked: rows.length,
        liveCount,
        checkCount,
        checkedAt,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Opportunity verification failed.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function GET(request: NextRequest) {
  return runVerification(request);
}

export async function POST(request: NextRequest) {
  return runVerification(request);
}
