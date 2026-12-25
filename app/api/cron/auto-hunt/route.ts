import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authorizeCronRequest } from "@/lib/opportunities/cron-auth";
import {
  evaluateOpportunityMatches,
  normalizeBaseOpportunity,
  type StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";
import {
  isWebPushReady,
  sendPushToUser,
} from "@/lib/notifications/web-push-sender";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function runAutoHunt(request: NextRequest) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  if (!isWebPushReady()) {
    return NextResponse.json(
      { success: false, error: "Web push VAPID keys are not configured." },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    const [profilesRes, oppsRes] = await Promise.all([
      admin
        .from("student_ai_profiles")
        .select(
          "user_id, country, institution, academic_level, course, cgpa, cgpa_scale, interests, preferred_funding, auto_hunt_min_score, last_auto_hunt_opp_ids"
        )
        .eq("auto_hunt_enabled", true)
        .limit(200),
      admin
        .from("opportunities")
        .select(
          "id, poster_id, pillar, category, emoji, title, short_title, summary, reward, location, sponsor, deadline, deadline_at, external_url, source_name, verified_source, link_status, last_verified_at, min_cgpa_5, highlights, eligibility, tags, featured"
        )
        .eq("status", "open")
        .eq("verified_source", true)
        .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    if (profilesRes.error || oppsRes.error) {
      return NextResponse.json(
        {
          success: false,
          error:
            profilesRes.error?.message ||
            oppsRes.error?.message ||
            "Auto-Hunt query failed.",
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const students = Array.isArray(profilesRes.data) ? profilesRes.data : [];
    const catalog = (Array.isArray(oppsRes.data) ? oppsRes.data : []).map((row) =>
      normalizeBaseOpportunity({
        id: row.id,
        posterId: row.poster_id,
        pillar: row.pillar,
        categoryLabel: row.category || "Scholarship",
        emoji: row.emoji || "🎓",
        title: row.title,
        shortTitle: row.short_title || row.title,
        summary: row.summary,
        reward: row.reward,
        location: row.location,
        sponsor: row.sponsor,
        deadline: row.deadline || "Open",
        deadlineAt: row.deadline_at || null,
        sourceName: row.source_name || row.sponsor,
        sourceUrl: row.external_url || undefined,
        verifiedSource: Boolean(row.verified_source),
        lastVerifiedAt: row.last_verified_at || null,
        linkStatus: row.link_status || "unchecked",
        minCgpa5:
          typeof row.min_cgpa_5 === "number" ? row.min_cgpa_5 : undefined,
        highlights: Array.isArray(row.highlights) ? row.highlights : [],
        eligibility:
          Array.isArray(row.eligibility) && row.eligibility.length > 0
            ? row.eligibility
            : ["Open to eligible students"],
        tags: Array.isArray(row.tags) ? row.tags : ["Scholarship"],
        featured: Boolean(row.featured),
      })
    );

    if (students.length === 0 || catalog.length === 0) {
      return NextResponse.json(
        {
          success: true,
          studentsChecked: students.length,
          opportunitiesChecked: catalog.length,
          alertsSent: 0,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    let alertsSent = 0;

    for (const s of students) {
      const profile: StudentAiProfile = {
        country: s.country || "Nigeria",
        institution: s.institution || "",
        academicLevel: s.academic_level || "300 level",
        course: s.course || "",
        cgpa: s.cgpa || "",
        cgpaScale: s.cgpa_scale === "4.00" ? "4.00" : "5.00",
        interests: s.interests || "",
        preferredFunding:
          s.preferred_funding || "Fully funded scholarships and grants",
      };
      const minScore = Math.max(
        60,
        Math.min(95, Number(s.auto_hunt_min_score || 80))
      );
      const alreadySent = new Set<string>(
        Array.isArray(s.last_auto_hunt_opp_ids) ? s.last_auto_hunt_opp_ids : []
      );

      const matches = evaluateOpportunityMatches(profile, catalog);
      const bestFresh = matches.find(
        (m) => m.matchScore >= minScore && !alreadySent.has(m.opportunity.id)
      );

      if (!bestFresh) continue;

      const pushRes = await sendPushToUser(s.user_id, {
        title: `New ${bestFresh.matchScore}% Match: ${bestFresh.opportunity.shortTitle || bestFresh.opportunity.title} 🎯`,
        body: `${bestFresh.opportunity.reward} · ${bestFresh.opportunity.deadline}. Tap to review eligibility & draft your SOP on Jomvera AI.`,
        url: "/opportunities",
        tag: `jomvera-autohunt-${bestFresh.opportunity.id}`,
        topic: "opportunities",
      });
      alertsSent += pushRes.sent;

      const nextSent = Array.from(
        new Set([bestFresh.opportunity.id, ...alreadySent])
      ).slice(0, 60);

      await admin
        .from("student_ai_profiles")
        .update({
          last_auto_hunt_at: nowIso,
          last_auto_hunt_opp_ids: nextSent,
        })
        .eq("user_id", s.user_id);
    }

    return NextResponse.json(
      {
        success: true,
        studentsChecked: students.length,
        opportunitiesChecked: catalog.length,
        alertsSent,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Auto-Hunt run failed.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function GET(request: NextRequest) {
  return runAutoHunt(request);
}

export async function POST(request: NextRequest) {
  return runAutoHunt(request);
}
