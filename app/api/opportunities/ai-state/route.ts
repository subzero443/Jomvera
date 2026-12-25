import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function cleanStr(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function isMissingTableError(msg: string | undefined): boolean {
  return /does not exist|schema cache/i.test(msg || "");
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { authenticated: false, profile: null, reminders: [], cloudReady: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const [profileRes, remindersRes] = await Promise.all([
      admin
        .from("student_ai_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      admin
        .from("student_ai_reminders")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

    if (
      isMissingTableError(profileRes.error?.message) ||
      isMissingTableError(remindersRes.error?.message)
    ) {
      return NextResponse.json(
        { authenticated: true, profile: null, reminders: [], cloudReady: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    const profileRow = profileRes.data;
    return NextResponse.json(
      {
        authenticated: true,
        cloudReady: true,
        profile: profileRow
          ? {
              country: profileRow.country || "Nigeria",
              institution: profileRow.institution || "",
              academicLevel: profileRow.academic_level || "300 level",
              course: profileRow.course || "",
              cgpa: profileRow.cgpa || "",
              cgpaScale: profileRow.cgpa_scale === "4.00" ? "4.00" : "5.00",
              interests: profileRow.interests || "",
              preferredFunding:
                profileRow.preferred_funding ||
                "Fully funded scholarships and grants",
            }
          : null,
        autoHuntEnabled: Boolean(profileRow?.auto_hunt_enabled),
        autoHuntMinScore: Number(profileRow?.auto_hunt_min_score || 80),
        reminders: Array.isArray(remindersRes.data)
          ? remindersRes.data.map((r) => ({
              id: r.opportunity_id,
              title: r.title,
              sponsor: r.sponsor || "",
              deadline: r.deadline || "Check official portal",
              deadlineAt: r.deadline_at || null,
              sourceUrl: r.source_url || null,
              savedAt: r.created_at,
            }))
          : [],
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to load saved AI profile.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { saved: false, cloudReady: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body) {
      return NextResponse.json(
        { error: "Invalid profile payload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const upsertPayload: Record<string, unknown> = {
      user_id: user.id,
      country: cleanStr(body.country, 80) || "Nigeria",
      institution: cleanStr(body.institution, 160),
      academic_level: cleanStr(body.academicLevel, 60) || "300 level",
      course: cleanStr(body.course, 140),
      cgpa: cleanStr(body.cgpa, 12),
      cgpa_scale: body.cgpaScale === "4.00" ? "4.00" : "5.00",
      interests: cleanStr(body.interests, 320),
      preferred_funding:
        cleanStr(body.preferredFunding, 140) ||
        "Fully funded scholarships and grants",
      updated_at: new Date().toISOString(),
    };
    if (typeof body.autoHuntEnabled === "boolean") {
      upsertPayload.auto_hunt_enabled = body.autoHuntEnabled;
    }
    if (typeof body.autoHuntMinScore === "number") {
      upsertPayload.auto_hunt_min_score = Math.max(
        60,
        Math.min(95, Math.round(body.autoHuntMinScore))
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("student_ai_profiles")
      .upsert(upsertPayload, { onConflict: "user_id" });

    if (error) {
      if (isMissingTableError(error.message)) {
        return NextResponse.json(
          { saved: false, cloudReady: false },
          { headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { saved: true, cloudReady: true },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save profile." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { saved: false, cloudReady: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const opportunityId = cleanStr(body?.id, 160);
    const title = cleanStr(body?.title, 180);
    if (!opportunityId || !title) {
      return NextResponse.json(
        { error: "Opportunity id and title are required." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rawDeadlineAt = cleanStr(body?.deadlineAt, 64);
    let parsedDeadlineAt: string | null = null;
    if (rawDeadlineAt) {
      const d = new Date(rawDeadlineAt);
      if (!Number.isNaN(d.getTime())) parsedDeadlineAt = d.toISOString();
    }

    const rawUrl = cleanStr(body?.sourceUrl, 400);
    const sourceUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : null;

    const admin = createAdminClient();
    const { error } = await admin.from("student_ai_reminders").upsert(
      {
        user_id: user.id,
        opportunity_id: opportunityId,
        title,
        sponsor: cleanStr(body?.sponsor, 120),
        deadline: cleanStr(body?.deadline, 100) || "Check official portal",
        deadline_at: parsedDeadlineAt,
        source_url: sourceUrl,
      },
      { onConflict: "user_id,opportunity_id" }
    );

    if (error) {
      if (isMissingTableError(error.message)) {
        return NextResponse.json(
          { saved: false, cloudReady: false },
          { headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { saved: true, cloudReady: true },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save reminder.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { deleted: false, cloudReady: false },
        { headers: NO_STORE_HEADERS }
      );
    }

    const oppId = cleanStr(
      request.nextUrl.searchParams.get("opportunityId"),
      160
    );
    if (!oppId) {
      return NextResponse.json(
        { error: "opportunityId is required." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from("student_ai_reminders")
      .delete()
      .eq("user_id", user.id)
      .eq("opportunity_id", oppId);

    if (error && !isMissingTableError(error.message)) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { deleted: true, cloudReady: !error },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to delete reminder.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
