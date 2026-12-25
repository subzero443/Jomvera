import { NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";

async function verifySuperAdmin(): Promise<boolean> {
  const supabase = await createAdminSessionClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return false;

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  const role = String(profile?.role || "").toLowerCase();
  const status = String(profile?.status || "active").toLowerCase();
  return (
    status === "active" &&
    (role === "super_admin" || role === "superadmin" || role === "admin")
  );
}

function topCounts(
  values: string[],
  limit = 8
): Array<{ label: string; count: number }> {
  const map = new Map<string, number>();
  for (const raw of values) {
    const label = raw.trim();
    if (!label) continue;
    map.set(label, (map.get(label) || 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({ label, count }));
}

export async function GET() {
  const allowed = await verifySuperAdmin();
  if (!allowed) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const admin = createAdminClient();
    const thirtyDaysAgo = new Date(
      Date.now() - 30 * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data, error } = await admin
      .from("ai_demand_events")
      .select(
        "event_type, topic, course, country, academic_level, cgpa_tier, provider_domain, created_at"
      )
      .gte("created_at", thirtyDaysAgo)
      .order("created_at", { ascending: false })
      .limit(1500);

    if (error) {
      return NextResponse.json(
        {
          missingTable: /does not exist|schema cache/i.test(error.message || ""),
          totalEvents: 0,
          byType: {},
          topTopics: [],
          topCourses: [],
          topProviders: [],
          cgpaTiers: [],
          topCountries: [],
          error: error.message,
        },
        {
          status: /does not exist|schema cache/i.test(error.message || "")
            ? 200
            : 500,
        }
      );
    }

    const rows = Array.isArray(data) ? data : [];
    const byType: Record<string, number> = {};
    for (const row of rows) {
      const key = String(row.event_type || "other");
      byType[key] = (byType[key] || 0) + 1;
    }

    return NextResponse.json({
      success: true,
      missingTable: false,
      windowDays: 30,
      totalEvents: rows.length,
      byType,
      topTopics: topCounts(rows.map((r) => String(r.topic || "")), 8),
      topCourses: topCounts(rows.map((r) => String(r.course || "")), 8),
      topProviders: topCounts(
        rows.map((r) => String(r.provider_domain || "")),
        8
      ),
      cgpaTiers: topCounts(rows.map((r) => String(r.cgpa_tier || "")), 6),
      topCountries: topCounts(rows.map((r) => String(r.country || "")), 6),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to load AI demand insights.",
      },
      { status: 500 }
    );
  }
}
