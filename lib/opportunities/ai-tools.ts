import { createAdminClient } from "@/lib/supabase/admin";
import { assessStructuredEligibility } from "@/lib/opportunities/eligibility-engine";
import {
  mapDbRowToFullProfile,
  type FullStudentProfile,
} from "@/lib/opportunities/student-profile";

export const GEMINI_FUNCTION_DECLARATIONS = [
  {
    name: "search_verified_scholarships",
    description:
      "Search Jomvera's verified PostgreSQL scholarship & opportunity database. ALWAYS call this BEFORE answering any specific scholarship, grant, fellowship, funding, deadline, or eligibility question. Never invent scholarships or URLs.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Keywords like MTN, Chevening, engineering, masters, Nigeria, UK, startup grant, etc.",
        },
        funding_type: {
          type: "string",
          enum: ["fully_funded", "partially_funded", "grant", "paid_internship", "prize", "all"],
          description: "Optional funding filter.",
        },
        degree_level: {
          type: "string",
          description: "Optional degree level such as undergraduate, masters, phd, postgraduate.",
        },
        limit: {
          type: "integer",
          description: "Maximum results to return (1-8).",
        },
      },
    },
  },
  {
    name: "get_student_profile",
    description:
      "Retrieve the authenticated student's saved academic profile (ONLY call when the user asks about THEIR own eligibility, personal matches, profile completion, or personalized recommendations — NEVER call for casual greetings or unrelated questions).",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "check_scholarship_eligibility",
    description:
      "Evaluate the authenticated student's eligibility against a specific scholarship's verified criteria in Jomvera's database. Returns match score, eligibility status, reasons, missing requirements, and disqualifying conditions.",
    parameters: {
      type: "object",
      properties: {
        scholarship_query: {
          type: "string",
          description: "Exact scholarship title, sponsor, or UUID.",
        },
      },
      required: ["scholarship_query"],
    },
  },
  {
    name: "get_my_applications",
    description:
      "List the authenticated student's saved scholarships and tracked applications (status, progress percentage, and deadlines).",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "save_scholarship",
    description:
      "Bookmark a verified scholarship into the authenticated student's Saved Scholarships list when the user explicitly asks to save or bookmark it.",
    parameters: {
      type: "object",
      properties: {
        opportunity_id: { type: "string", description: "Opportunity ID from search_verified_scholarships." },
        title: { type: "string", description: "Exact scholarship title." },
        sponsor: { type: "string", description: "Sponsor / organization name." },
        deadline: { type: "string", description: "Deadline label." },
        source_url: { type: "string", description: "Official verified portal URL." },
      },
      required: ["opportunity_id", "title"],
    },
  },
] as const;

export interface ToolExecutionContext {
  userId: string | null;
  sessionHasProfile?: boolean;
}

export interface ExecutedToolResult {
  name: string;
  data: Record<string, unknown>;
  sources: Array<{ title: string; url: string }>;
}

export async function executeAiTool(
  name: string,
  args: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<ExecutedToolResult> {
  const admin = createAdminClient();
  const sources: Array<{ title: string; url: string }> = [];

  if (name === "search_verified_scholarships") {
    const query = String(args.query || "").trim().toLowerCase().slice(0, 100);
    const fundingType = String(args.funding_type || "all").trim();
    const degreeLevel = String(args.degree_level || "").trim().toLowerCase();
    const limit = Math.min(8, Math.max(1, Number(args.limit || 6)));
    const nowIso = new Date().toISOString();

    let dbQuery = admin
      .from("scholarships")
      .select(
        "id, title, short_title, sponsor, reward, funding_type, location, deadline, deadline_at, external_url, source_name, verified_source, link_status, last_verified_at, min_cgpa_5, eligibility, tags, summary"
      )
      .eq("status", "open")
      .is("archived_at", null)
      .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
      .order("featured", { ascending: false })
      .order("last_verified_at", { ascending: false, nullsFirst: false })
      .limit(50);

    if (fundingType && fundingType !== "all") {
      dbQuery = dbQuery.eq("funding_type", fundingType);
    }

    const { data, error } = await dbQuery;
    if (error) {
      return { name, data: { error: error.message, results: [] }, sources };
    }

    const matches = (data || [])
      .filter((r) => {
        const hay = [
          r.title,
          r.sponsor,
          r.summary,
          r.location,
          r.reward,
          ...(Array.isArray(r.eligibility) ? r.eligibility : []),
          ...(Array.isArray(r.tags) ? r.tags : []),
        ]
          .join(" ")
          .toLowerCase();
        if (query && !query.split(/\s+/).filter(Boolean).some((t) => hay.includes(t))) {
          return false;
        }
        if (degreeLevel && !hay.includes(degreeLevel)) {
          return false;
        }
        return true;
      })
      .slice(0, limit);

    const results = matches.map((r) => {
      if (r.external_url) {
        sources.push({
          title: `${r.short_title || r.title} (Official Portal)`,
          url: String(r.external_url),
        });
      }
      return {
        id: r.id,
        title: r.title,
        sponsor: r.sponsor,
        reward: r.reward,
        fundingType: r.funding_type,
        location: r.location,
        deadline: r.deadline || "Check official portal",
        officialUrl: r.external_url || null,
        verifiedSource: Boolean(r.verified_source),
        linkStatus: r.link_status || "unchecked",
        lastVerifiedAt: r.last_verified_at || null,
        minCgpa5: r.min_cgpa_5 ?? null,
        eligibility: Array.isArray(r.eligibility) ? r.eligibility.slice(0, 4) : [],
      };
    });

    return {
      name,
      data: {
        count: results.length,
        source: "Jomvera Verified PostgreSQL Scholarship Database",
        results,
      },
      sources,
    };
  }

  if (name === "get_student_profile") {
    if (!ctx.userId) {
      return {
        name,
        data: {
          authenticated: false,
          note: "User is not signed in. Ask them to share their course, level, country, and CGPA in chat or sign in.",
        },
        sources,
      };
    }
    const { data } = await admin
      .from("student_profiles")
      .select("*")
      .eq("user_id", ctx.userId)
      .maybeSingle();

    if (!data) {
      return {
        name,
        data: {
          authenticated: true,
          profileExists: false,
          note: "No saved student profile yet. Invite the user to share their details in chat or complete the Profile tab.",
        },
        sources,
      };
    }
    const p = mapDbRowToFullProfile(data);
    return {
      name,
      data: {
        authenticated: true,
        profileExists: p.completionPct > 0,
        completionPct: p.completionPct,
        profile: p,
      },
      sources,
    };
  }

  if (name === "check_scholarship_eligibility") {
    const q = String(args.scholarship_query || "").trim().toLowerCase();
    if (!q) {
      return { name, data: { error: "Provide a scholarship name or ID." }, sources };
    }

    let profile: FullStudentProfile | null = null;
    if (ctx.userId) {
      const { data: profRow } = await admin
        .from("student_profiles")
        .select("*")
        .eq("user_id", ctx.userId)
        .maybeSingle();
      if (profRow) profile = mapDbRowToFullProfile(profRow);
    }

    const { data: rows } = await admin
      .from("scholarships")
      .select("*")
      .eq("status", "open")
      .is("archived_at", null)
      .limit(50);

    const found = (rows || []).find(
      (r) =>
        String(r.id).toLowerCase() === q ||
        String(r.title || "").toLowerCase().includes(q) ||
        String(r.sponsor || "").toLowerCase().includes(q)
    );

    if (!found) {
      return {
        name,
        data: {
          found: false,
          note: `No exact verified scholarship matching "${args.scholarship_query}" was found in Jomvera's database. Be honest and do not invent eligibility criteria.`,
        },
        sources,
      };
    }

    if (found.external_url) {
      sources.push({
        title: `${found.short_title || found.title} (Official Portal)`,
        url: String(found.external_url),
      });
    }

    const assessment = assessStructuredEligibility({
      profile,
      scholarship: {
        title: String(found.title || ""),
        summary: String(found.summary || ""),
        reward: String(found.reward || ""),
        fundingType: String(found.funding_type || "unknown"),
        location: String(found.location || ""),
        minCgpa5: typeof found.min_cgpa_5 === "number" ? found.min_cgpa_5 : null,
        verifiedCriteria: Array.isArray(found.verified_criteria)
          ? found.verified_criteria.map(String)
          : Array.isArray(found.eligibility)
            ? found.eligibility.map(String)
            : [],
        excludedConditions: Array.isArray(found.excluded_conditions)
          ? found.excluded_conditions.map(String)
          : [],
        degreeLevels: Array.isArray(found.degree_levels)
          ? found.degree_levels.map(String)
          : [],
        academicLevels: Array.isArray(found.academic_levels)
          ? found.academic_levels.map(String)
          : [],
        eligibleNationalities: Array.isArray(found.eligible_nationalities)
          ? found.eligible_nationalities.map(String)
          : [],
        requiredCourses: Array.isArray(found.required_courses)
          ? found.required_courses.map(String)
          : [],
        tags: Array.isArray(found.tags) ? found.tags.map(String) : [],
      },
    });

    return {
      name,
      data: {
        found: true,
        scholarship: {
          id: found.id,
          title: found.title,
          sponsor: found.sponsor,
          deadline: found.deadline,
          officialUrl: found.external_url,
          lastVerifiedAt: found.last_verified_at,
        },
        assessment,
      },
      sources,
    };
  }

  if (name === "get_my_applications") {
    if (!ctx.userId) {
      return {
        name,
        data: { authenticated: false, saved: [], applications: [] },
        sources,
      };
    }
    const [savedRes, appsRes] = await Promise.all([
      admin
        .from("saved_scholarships")
        .select("opportunity_id, title, sponsor, deadline, source_url")
        .eq("user_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(20),
      admin
        .from("scholarship_applications")
        .select("opportunity_id, title, sponsor, status, progress_pct, deadline, source_url")
        .eq("user_id", ctx.userId)
        .order("updated_at", { ascending: false })
        .limit(20),
    ]);
    return {
      name,
      data: {
        authenticated: true,
        savedCount: savedRes.data?.length || 0,
        saved: savedRes.data || [],
        applicationsCount: appsRes.data?.length || 0,
        applications: appsRes.data || [],
      },
      sources,
    };
  }

  if (name === "save_scholarship") {
    if (!ctx.userId) {
      return {
        name,
        data: { saved: false, error: "Sign in to save scholarships." },
        sources,
      };
    }
    const opportunityId = String(args.opportunity_id || "").trim().slice(0, 160);
    const title = String(args.title || "").trim().slice(0, 200);
    if (!opportunityId || !title) {
      return { name, data: { saved: false, error: "Missing scholarship ID or title." }, sources };
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      opportunityId
    );
    const { error } = await admin.from("saved_scholarships").upsert(
      {
        user_id: ctx.userId,
        opportunity_id: opportunityId,
        opportunity_db_id: isUuid ? opportunityId : null,
        title,
        sponsor: String(args.sponsor || "").slice(0, 140),
        deadline: String(args.deadline || "").slice(0, 120),
        source_url: args.source_url ? String(args.source_url).slice(0, 400) : null,
      },
      { onConflict: "user_id,opportunity_id" }
    );
    return {
      name,
      data: error ? { saved: false, error: error.message } : { saved: true, title },
      sources,
    };
  }

  return { name, data: { error: `Unknown tool: ${name}` }, sources };
}
