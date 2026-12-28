import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { scholarshipReportSchema } from "@/lib/opportunities/validators";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to report inaccurate scholarship details." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const raw = await request.json().catch(() => null);
    const parsed = scholarshipReportSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid report details." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      v.opportunityId
    );
    const oppDbId = v.opportunityDbId || (isUuid ? v.opportunityId : null);

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("scholarship_reports")
      .insert({
        opportunity_id: v.opportunityId,
        opportunity_db_id: oppDbId,
        reporter_id: user.id,
        reason: v.reason,
        details: v.details,
        status: "open",
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    if (oppDbId) {
      const { data: oppRow } = await admin
        .from("opportunities")
        .select("report_count")
        .eq("id", oppDbId)
        .maybeSingle();
      if (oppRow) {
        await admin
          .from("opportunities")
          .update({ report_count: Number(oppRow.report_count || 0) + 1 })
          .eq("id", oppDbId);
      }
    }

    return NextResponse.json(
      { ok: true, reportId: data.id },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to submit report." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
