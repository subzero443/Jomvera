import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { notificationPrefsSchema } from "@/lib/opportunities/validators";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const DEFAULT_PREFS = {
  deadline7d: true,
  deadline48h: true,
  deadline24h: true,
  autoHuntEnabled: false,
  autoHuntMinScore: 80,
  pushEnabled: true,
  emailEnabled: true,
};

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { authenticated: false, preferences: DEFAULT_PREFS },
        { headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const { data } = await admin
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    return NextResponse.json(
      {
        authenticated: true,
        preferences: data
          ? {
              deadline7d: Boolean(data.deadline_7d),
              deadline48h: Boolean(data.deadline_48h),
              deadline24h: Boolean(data.deadline_24h),
              autoHuntEnabled: Boolean(data.auto_hunt_enabled),
              autoHuntMinScore: Number(data.auto_hunt_min_score || 80),
              pushEnabled: Boolean(data.push_enabled),
              emailEnabled: Boolean(data.email_enabled),
            }
          : DEFAULT_PREFS,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to load preferences." },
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
        { error: "Sign in to update alert preferences." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const raw = await request.json().catch(() => null);
    const parsed = notificationPrefsSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid preferences." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const nowIso = new Date().toISOString();
    const admin = createAdminClient();

    const { data, error } = await admin
      .from("notification_preferences")
      .upsert(
        {
          user_id: user.id,
          deadline_7d: v.deadline7d ?? true,
          deadline_48h: v.deadline48h ?? true,
          deadline_24h: v.deadline24h ?? true,
          auto_hunt_enabled: v.autoHuntEnabled ?? false,
          auto_hunt_min_score: v.autoHuntMinScore ?? 80,
          push_enabled: v.pushEnabled ?? true,
          email_enabled: v.emailEnabled ?? true,
          updated_at: nowIso,
        },
        { onConflict: "user_id" }
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    // Keep legacy auto-hunt cron flag synced on student_ai_profiles
    if (typeof v.autoHuntEnabled === "boolean" || typeof v.autoHuntMinScore === "number") {
      await admin
        .from("student_ai_profiles")
        .upsert(
          {
            user_id: user.id,
            ...(typeof v.autoHuntEnabled === "boolean"
              ? { auto_hunt_enabled: v.autoHuntEnabled }
              : {}),
            ...(typeof v.autoHuntMinScore === "number"
              ? { auto_hunt_min_score: v.autoHuntMinScore }
              : {}),
            updated_at: nowIso,
          },
          { onConflict: "user_id" }
        );
    }

    return NextResponse.json(
      {
        ok: true,
        preferences: {
          deadline7d: Boolean(data.deadline_7d),
          deadline48h: Boolean(data.deadline_48h),
          deadline24h: Boolean(data.deadline_24h),
          autoHuntEnabled: Boolean(data.auto_hunt_enabled),
          autoHuntMinScore: Number(data.auto_hunt_min_score || 80),
          pushEnabled: Boolean(data.push_enabled),
          emailEnabled: Boolean(data.email_enabled),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to save preferences." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
