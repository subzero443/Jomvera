import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authorizeCronRequest } from "@/lib/opportunities/cron-auth";
import { assessStructuredEligibility } from "@/lib/opportunities/eligibility-engine";
import { mapDbRowToFullProfile } from "@/lib/opportunities/student-profile";
import { sendPushToUser } from "@/lib/notifications/web-push-sender";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function runWeeklyDigest(request: NextRequest) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const admin = createAdminClient();
    const now = new Date();
    const in14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

    const [profilesRes, oppsRes] = await Promise.all([
      admin.from("student_profiles").select("*").limit(500),
      admin
        .from("scholarships")
        .select("*")
        .eq("status", "open")
        .eq("verified_source", true)
        .is("archived_at", null)
        .gte("deadline_at", now.toISOString())
        .lte("deadline_at", in14Days.toISOString())
        .limit(80),
    ]);

    const profiles = profilesRes.data || [];
    const closingOpps = oppsRes.data || [];

    if (closingOpps.length === 0) {
      return NextResponse.json(
        { ok: true, notified: 0, closingOpportunities: 0 },
        { headers: NO_STORE_HEADERS }
      );
    }

    let notified = 0;
    for (const row of profiles) {
      const userId = String(row.user_id || "");
      if (!userId) continue;
      const profile = mapDbRowToFullProfile(row);
      const highFit = closingOpps
        .map((opp) => {
          const assessment = assessStructuredEligibility({
            profile,
            scholarship: {
              title: String(opp.title || ""),
              summary: String(opp.summary || ""),
              reward: String(opp.reward || ""),
              fundingType: String(opp.funding_type || "unknown"),
              location: String(opp.location || ""),
              minCgpa5: opp.min_cgpa_5 != null ? Number(opp.min_cgpa_5) : null,
              verifiedCriteria: Array.isArray(opp.eligibility) ? opp.eligibility.map(String) : [],
              excludedConditions: [],
              degreeLevels: Array.isArray(opp.degree_levels) ? opp.degree_levels.map(String) : [],
              academicLevels: [],
              eligibleNationalities: Array.isArray(opp.eligible_countries)
                ? opp.eligible_countries.map(String)
                : [],
              requiredCourses: [],
              tags: Array.isArray(opp.tags) ? opp.tags.map(String) : [],
            },
          });
          return { opp, score: assessment.matchScore };
        })
        .filter((x) => x.score >= 80)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      if (highFit.length === 0) continue;

      const title = `${highFit.length} High-Fit Deadline${highFit.length > 1 ? "s" : ""} (≥80% Match)`;
      const summary = highFit
        .map((h) => `${h.opp.title} (${h.score}%)`)
        .join(" · ");
      const message = `Closing in 14 days: ${summary}. Open Jomvera AI to prep your SOP or CV.`;

      await admin.from("notifications").insert([
        {
          user_id: userId,
          title,
          message,
          type: "info",
        },
      ]);
      await sendPushToUser(userId, {
        title,
        body: message,
        url: "/opportunities",
        tag: `weekly-digest-${now.toISOString().slice(0, 10)}`,
        topic: "opportunities",
      }).catch(() => {});
      notified += 1;
    }

    return NextResponse.json(
      { ok: true, notified, closingOpportunities: closingOpps.length },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Weekly digest failed." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function GET(request: NextRequest) {
  return runWeeklyDigest(request);
}

export async function POST(request: NextRequest) {
  return runWeeklyDigest(request);
}
