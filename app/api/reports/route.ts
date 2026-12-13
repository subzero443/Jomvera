import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_TARGET_TYPES = new Set(["post", "profile", "business", "event"]);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to submit a moderation report." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      targetType?: unknown;
      targetId?: unknown;
      reason?: unknown;
      details?: unknown;
    } | null;

    const targetType =
      typeof body?.targetType === "string"
        ? body.targetType.trim().toLowerCase()
        : "";
    const targetId =
      typeof body?.targetId === "string" ? body.targetId.trim() : "";
    const reason =
      typeof body?.reason === "string" ? body.reason.trim().slice(0, 160) : "";
    const details =
      typeof body?.details === "string"
        ? body.details.trim().slice(0, 600) || null
        : null;

    if (!ALLOWED_TARGET_TYPES.has(targetType)) {
      return NextResponse.json(
        { error: "Invalid report target type." },
        { status: 400 }
      );
    }

    if (!UUID_REGEX.test(targetId)) {
      return NextResponse.json(
        { error: "Invalid target ID for report." },
        { status: 400 }
      );
    }

    if (reason.length < 3) {
      return NextResponse.json(
        { error: "Please select or provide a reason for your report." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("reports")
      .insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        details,
        status: "pending",
      })
      .select("id, status, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        report: data,
        message: "Report submitted to the Jomvera moderation queue.",
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to submit report.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
