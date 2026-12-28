import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  evaluateOpportunityMatches,
  getMergedPillarOneCatalog,
  type StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";
import { generateGeminiMatchInsights } from "@/lib/opportunities/gemini-client";
import { logAiDemandEvent } from "@/lib/opportunities/ai-analytics";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { createClient } from "@/lib/supabase/server";
import type { OpportunityItem } from "@/lib/jomvera-data";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

function sanitizeString(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function formatDeadlineLabel(date: Date): string {
  return `Deadline: ${date.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })}`;
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id || null;
    } catch {
      userId = null;
    }
    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-match",
      userId,
      maxHits: userId ? 20 : 8,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Please provide your student profile details." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rawScale = sanitizeString((body as Record<string, unknown>).cgpaScale, 8);
    const profile: StudentAiProfile = {
      country: sanitizeString((body as Record<string, unknown>).country, 80) || "Nigeria",
      institution: sanitizeString((body as Record<string, unknown>).institution, 160),
      academicLevel:
        sanitizeString((body as Record<string, unknown>).academicLevel, 60) || "300 level",
      course: sanitizeString((body as Record<string, unknown>).course, 140),
      cgpa: sanitizeString((body as Record<string, unknown>).cgpa, 12),
      cgpaScale: rawScale === "4.00" ? "4.00" : "5.00",
      interests: sanitizeString((body as Record<string, unknown>).interests, 320),
      preferredFunding:
        sanitizeString((body as Record<string, unknown>).preferredFunding, 140) ||
        "Fully funded scholarships and grants",
    };

    let liveOpps: Array<
      OpportunityItem & {
        deadlineAt?: string | null;
        posterId?: string | null;
        linkStatus?: "live" | "check" | "broken" | "unchecked";
        lastVerifiedAt?: string | null;
        minCgpa5?: number | null;
      }
    > = [];

    try {
      const admin = createAdminClient();
      const nowIso = new Date().toISOString();
      let { data, error: queryError } = await admin
        .from("opportunities")
        .select(
          "id, poster_id, pillar, category, emoji, title, short_title, summary, reward, location, sponsor, deadline, deadline_at, external_url, source_name, verified_source, link_status, last_verified_at, min_cgpa_5, highlights, eligibility, tags, featured"
        )
        .eq("status", "open")
        .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
        .order("created_at", { ascending: false })
        .limit(80);

      if (queryError && /does not exist|schema cache/i.test(queryError.message || "")) {
        const fallback = await admin
          .from("opportunities")
          .select(
            "id, poster_id, pillar, category, emoji, title, short_title, summary, reward, location, sponsor, deadline, deadline_at, external_url, source_name, verified_source, highlights, eligibility, tags, featured"
          )
          .eq("status", "open")
          .or(`deadline_at.is.null,deadline_at.gt.${nowIso}`)
          .order("created_at", { ascending: false })
          .limit(80);
        data = fallback.data
          ? fallback.data.map((r) => ({
              ...r,
              link_status: "unchecked",
              last_verified_at: null,
              min_cgpa_5: null,
            }))
          : null;
        queryError = fallback.error;
      }

      if (!queryError && Array.isArray(data)) {
        liveOpps = data.map((row) => ({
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
          deadline:
            row.deadline ||
            (row.deadline_at
              ? formatDeadlineLabel(new Date(row.deadline_at))
              : "Open"),
          deadlineAt: row.deadline_at || null,
          sourceName: row.source_name || row.sponsor,
          sourceUrl: row.external_url || undefined,
          verifiedSource: Boolean(row.verified_source),
          linkStatus: (row.link_status || "unchecked") as
            | "live"
            | "check"
            | "broken"
            | "unchecked",
          lastVerifiedAt: row.last_verified_at || null,
          minCgpa5:
            typeof row.min_cgpa_5 === "number" ? row.min_cgpa_5 : undefined,
          highlights: Array.isArray(row.highlights) ? row.highlights : [],
          eligibility:
            Array.isArray(row.eligibility) && row.eligibility.length > 0
              ? row.eligibility
              : ["Open to eligible students"],
          tags: Array.isArray(row.tags) ? row.tags : ["Scholarship"],
          featured: Boolean(row.featured),
        }));
      }
    } catch {
      // Fall back gracefully to curated catalog if Supabase is unavailable
      liveOpps = [];
    }

    const catalog = getMergedPillarOneCatalog(liveOpps);
    let matches = evaluateOpportunityMatches(profile, catalog);

    void logAiDemandEvent({
      eventType: "match",
      topic: profile.preferredFunding || "Scholarship Match",
      course: profile.course,
      country: profile.country,
      academicLevel: profile.academicLevel,
      cgpa: profile.cgpa,
      cgpaScale: profile.cgpaScale,
    });

    // Enrich top matches with Gemini AI explanations + live discovered opportunities
    const geminiInsights = await generateGeminiMatchInsights({
      profile,
      matches,
    });
    if (geminiInsights) {
      matches = matches.map((match) => {
        const refined = geminiInsights.explanationById.get(match.opportunity.id);
        return refined
          ? { ...match, eligibilityExplanation: refined }
          : match;
      });
      if (geminiInsights.discoveredMatches.length > 0) {
        matches = [...geminiInsights.discoveredMatches, ...matches].sort(
          (a, b) => b.matchScore - a.matchScore
        );
      }
    }

    const verifiedCount = matches.filter(
      (m) => m.sourceType === "verified"
    ).length;
    const aiRecommendedCount = matches.filter(
      (m) => m.sourceType === "ai_recommendation"
    ).length;
    const averageScore =
      matches.length > 0
        ? Math.round(
            matches.slice(0, 5).reduce((sum, m) => sum + m.matchScore, 0) /
              Math.min(5, matches.length)
          )
        : 0;

    return NextResponse.json(
      {
        ok: true,
        generatedAt: new Date().toISOString(),
        poweredBy: geminiInsights ? "gemini" : "builtin",
        grounded: Boolean(geminiInsights?.grounded),
        sources: geminiInsights?.sources || [],
        aiNote: geminiInsights?.aiNote || "",
        profile,
        verifiedCount,
        aiRecommendedCount,
        topAverageScore: averageScore,
        matches,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to generate AI opportunity matches right now.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
