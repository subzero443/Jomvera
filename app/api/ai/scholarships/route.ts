import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { assessStructuredEligibility } from "@/lib/opportunities/eligibility-engine";
import {
  mapDbRowToFullProfile,
  type FullStudentProfile,
} from "@/lib/opportunities/student-profile";
import { searchWebScholarships } from "@/lib/opportunities/web-scholarship-search";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim().toLowerCase().slice(0, 120);
    const category = (sp.get("category") || "").trim().toLowerCase().slice(0, 60);
    const fundingType = (sp.get("fundingType") || "").trim();
    const degreeLevel = (sp.get("degreeLevel") || "").trim().toLowerCase();
    const country = (sp.get("country") || "").trim().toLowerCase();
    const destination = (sp.get("destination") || "").trim().toLowerCase();
    const course = (sp.get("course") || "").trim().toLowerCase();
    const minCgpaRaw = sp.get("cgpa");
    const verifiedOnly = sp.get("verifiedOnly") === "1";
    const includeWeb = sp.get("web") !== "0" && !verifiedOnly;
    const includeMatch = sp.get("match") === "1";
    const limit = Math.min(80, Math.max(1, Number(sp.get("limit") || 40)));

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    let query = admin
      .from("scholarships")
      .select("*")
      .eq("status", "open")
      .is("archived_at", null)
      .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
      .order("featured", { ascending: false })
      .order("last_verified_at", { ascending: false, nullsFirst: false })
      .limit(100);

    if (fundingType && fundingType !== "all") {
      query = query.eq("funding_type", fundingType);
    }
    if (verifiedOnly) {
      query = query.eq("verified_source", true);
    }

    const { data: rows, error } = await query;
    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const ids = (rows || []).map((r) => String(r.id));
    const [docsRes, sourcesRes] = ids.length
      ? await Promise.all([
          admin
            .from("scholarship_documents")
            .select("opportunity_id, doc_type, label, required, guidance, sort_order")
            .in("opportunity_id", ids)
            .order("sort_order", { ascending: true }),
          admin
            .from("opportunity_sources")
            .select("opportunity_id, source_name, official_url, domain, verified, link_status, last_verified_at")
            .in("opportunity_id", ids),
        ])
      : [{ data: [] }, { data: [] }];

    const docsByOpp = new Map<string, Array<Record<string, unknown>>>();
    for (const d of docsRes.data || []) {
      const k = String(d.opportunity_id);
      if (!docsByOpp.has(k)) docsByOpp.set(k, []);
      docsByOpp.get(k)!.push(d);
    }
    const sourceByOpp = new Map<string, Record<string, unknown>>();
    for (const s of sourcesRes.data || []) {
      sourceByOpp.set(String(s.opportunity_id), s);
    }

    let profile: FullStudentProfile | null = null;
    if (includeMatch) {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profRow } = await admin
          .from("student_profiles")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (profRow) {
          profile = mapDbRowToFullProfile(profRow);
        }
      }
    }

    const parsedCgpa = minCgpaRaw ? Number.parseFloat(minCgpaRaw) : null;

    const filtered = (rows || [])
      .filter((r) => {
        const haystack = [
          r.title,
          r.summary,
          r.sponsor,
          r.location,
          r.category,
          r.reward,
          ...(Array.isArray(r.tags) ? r.tags : []),
          ...(Array.isArray(r.eligibility) ? r.eligibility : []),
        ]
          .join(" ")
          .toLowerCase();

        if (q && !haystack.includes(q)) return false;
        if (category && !haystack.includes(category)) return false;
        if (degreeLevel && !haystack.includes(degreeLevel)) {
          const degs = Array.isArray(r.degree_levels)
            ? r.degree_levels.map((x: string) => x.toLowerCase())
            : [];
          if (degs.length > 0 && !degs.some((d: string) => d.includes(degreeLevel))) {
            return false;
          }
        }
        if (country) {
          const elig = Array.isArray(r.eligible_countries)
            ? r.eligible_countries.map((x: string) => x.toLowerCase())
            : [];
          if (
            elig.length > 0 &&
            !elig.some((c: string) => c.includes(country) || c === "all") &&
            !haystack.includes(country) &&
            !haystack.includes("african") &&
            !haystack.includes("global")
          ) {
            return false;
          }
        }
        if (destination && !haystack.includes(destination)) {
          const dests = Array.isArray(r.study_destinations)
            ? r.study_destinations.map((x: string) => x.toLowerCase())
            : [];
          if (dests.length > 0 && !dests.some((d: string) => d.includes(destination))) {
            return false;
          }
        }
        if (course && !haystack.includes(course)) {
          const reqCourses = Array.isArray(r.required_courses)
            ? r.required_courses.map((x: string) => x.toLowerCase())
            : [];
          if (reqCourses.length > 0 && !reqCourses.some((c: string) => c.includes(course))) {
            return false;
          }
        }
        if (
          parsedCgpa !== null &&
          Number.isFinite(parsedCgpa) &&
          typeof r.min_cgpa_5 === "number" &&
          parsedCgpa < r.min_cgpa_5
        ) {
          return false;
        }
        return true;
      })
      .map((r) => {
        const oppId = String(r.id);
        const source = sourceByOpp.get(oppId);
        const requiredDocuments = docsByOpp.get(oppId) || [];
        const verifiedCriteria =
          Array.isArray(r.verified_criteria) && r.verified_criteria.length > 0
            ? r.verified_criteria.map(String)
            : Array.isArray(r.eligibility)
              ? r.eligibility.map(String)
              : [];
        const assessment = assessStructuredEligibility({
          profile,
          scholarship: {
            title: String(r.title || ""),
            summary: String(r.summary || ""),
            reward: String(r.reward || ""),
            fundingType: String(r.funding_type || "unknown"),
            location: String(r.location || ""),
            minCgpa5: typeof r.min_cgpa_5 === "number" ? r.min_cgpa_5 : null,
            verifiedCriteria,
            excludedConditions: Array.isArray(r.excluded_conditions)
              ? r.excluded_conditions.map(String)
              : [],
            degreeLevels: Array.isArray(r.degree_levels)
              ? r.degree_levels.map(String)
              : [],
            academicLevels: Array.isArray(r.academic_levels)
              ? r.academic_levels.map(String)
              : [],
            eligibleNationalities: Array.isArray(r.eligible_nationalities)
              ? r.eligible_nationalities.map(String)
              : [],
            requiredCourses: Array.isArray(r.required_courses)
              ? r.required_courses.map(String)
              : [],
            tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
          },
        });

        return {
          id: oppId,
          slug: r.slug,
          pillar: r.pillar,
          category: r.category,
          emoji: r.emoji || "🎓",
          title: r.title,
          shortTitle: r.short_title || r.title,
          summary: r.summary,
          reward: r.reward,
          fundingType: r.funding_type || "unknown",
          fundingCoverage: assessment.fundingCoverage,
          degreeLevels: r.degree_levels || [],
          location: r.location,
          sponsor: r.sponsor,
          deadline: r.deadline || "Check official portal",
          deadlineAt: r.deadline_at || null,
          externalUrl: source?.official_url || r.external_url || null,
          logoUrl: r.logo_url ? String(r.logo_url) : null,
          coverUrl: r.cover_url ? String(r.cover_url) : null,
          ogImage: r.cover_url ? String(r.cover_url) : undefined,
          iconUrl: r.logo_url ? String(r.logo_url) : undefined,
          sourceName: source?.source_name || r.source_name || r.sponsor,
          sourceDomain: source?.domain || "",
          verifiedSource: Boolean(r.verified_source),
          linkStatus: source?.link_status || r.link_status || "unchecked",
          lastVerifiedAt: source?.last_verified_at || r.last_verified_at || null,
          minCgpa5: typeof r.min_cgpa_5 === "number" ? r.min_cgpa_5 : null,
          highlights: Array.isArray(r.highlights) ? r.highlights : [],
          verifiedCriteria,
          tags: Array.isArray(r.tags) ? r.tags : [],
          featured: Boolean(r.featured),
          reportCount: Number(r.report_count || 0),
          requiredDocuments: requiredDocuments.map((d) => ({
            docType: String(d.doc_type),
            label: String(d.label),
            required: Boolean(d.required),
            guidance: String(d.guidance || ""),
          })),
          assessment,
        };
      });

    if (includeMatch && profile && profile.completionPct > 0) {
      filtered.sort((a, b) => b.assessment.matchScore - a.assessment.matchScore);
    }

    const dbResults = filtered.slice(0, limit).map((item) => ({
      ...item,
      sourceOrigin: "verified_db" as const,
      ogImage: null as string | null,
      iconUrl: null as string | null,
    }));

    // When the user types a search query, expand results live from the broader web
    // enriched with real official website metadata (og:image, apple-touch-icon, HTTP status).
    let webResults: Array<Record<string, unknown>> = [];
    if (includeWeb && q.length >= 2 && dbResults.length < 6) {
      const existingTitles = new Set(dbResults.map((r) => String(r.title || "").toLowerCase()));
      const discovered = await searchWebScholarships({
        query: q,
        degreeLevel: degreeLevel || undefined,
        country: country || undefined,
        fundingType: fundingType || undefined,
        existingTitles,
        limit: Math.min(5, Math.max(3, 6 - dbResults.length)),
      });
      webResults = discovered.map((item) => {
        const assessment = assessStructuredEligibility({
          profile,
          scholarship: {
            title: item.title,
            summary: item.summary,
            reward: item.reward,
            fundingType: item.fundingType,
            location: item.location,
            minCgpa5: null,
            verifiedCriteria: item.verifiedCriteria,
            excludedConditions: [],
            degreeLevels: [],
            academicLevels: [],
            eligibleNationalities: [],
            requiredCourses: [],
            tags: [],
          },
        });
        return {
          ...item,
          featured: false,
          reportCount: 0,
          tags: ["Web Result"],
          assessment: {
            ...assessment,
            aiExplanation:
              "Discovered live from the web — always verify final deadlines and exact requirements directly on the official provider page.",
          },
        };
      });
    }

    const combined = [...dbResults, ...webResults].slice(0, limit);

    return NextResponse.json(
      {
        ok: true,
        count: combined.length,
        verifiedCount: dbResults.length,
        webResultsCount: webResults.length,
        profileCompletionPct: profile?.completionPct ?? 0,
        scholarships: combined,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to load verified scholarships.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
