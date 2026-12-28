import { NextRequest, NextResponse } from "next/server";
import type { StudentAiProfile } from "@/lib/opportunities/ai-matcher";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";
import { logAiDemandEvent } from "@/lib/opportunities/ai-analytics";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { createClient } from "@/lib/supabase/server";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

interface CompareInputOpp {
  id: string;
  title: string;
  sponsor: string;
  reward: string;
  location: string;
  deadline: string;
  matchScore: number;
  verifiedSource?: boolean;
  eligibility?: string[];
  minCgpa5?: number | null;
}

export interface CompareEvaluation {
  winnerId: string;
  winnerTitle: string;
  winnerReason: string;
  attackPlan: string[];
  assessments: Array<{
    id: string;
    winProbability: "High" | "Strong" | "Competitive" | "Stretch";
    competitiveness: string;
    keyAdvantage: string;
    missingCheck: string;
    documentsSummary: string;
  }>;
  poweredBy: "gemini" | "builtin";
}

function sanitize(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function buildFallbackCompare(
  profile: StudentAiProfile,
  opps: CompareInputOpp[]
): CompareEvaluation {
  const sorted = [...opps].sort((a, b) => b.matchScore - a.matchScore);
  const winner = sorted[0];

  const assessments = opps.map((opp) => {
    const winProb: CompareEvaluation["assessments"][number]["winProbability"] =
      opp.matchScore >= 88
        ? "High"
        : opp.matchScore >= 78
          ? "Strong"
          : opp.matchScore >= 68
            ? "Competitive"
            : "Stretch";

    const isIntl = !/nigeria|all public universities/i.test(opp.location);
    return {
      id: opp.id,
      winProbability: winProb,
      competitiveness: isIntl
        ? "High global competition — strong essay & impact story critical"
        : "National merit pool — CGPA & clean docs give strong edge",
      keyAdvantage:
        profile.cgpa && Number(profile.cgpa) >= 4.0
          ? `Your ${profile.cgpa}/${profile.cgpaScale} CGPA stands out strongly.`
          : `Good alignment with ${profile.course || profile.academicLevel} profile.`,
      missingCheck: isIntl
        ? "Confirm passport validity, English proof & exact referee count."
        : "Verify academic level window & official school portal upload format.",
      documentsSummary: isIntl
        ? "Transcript, CV, SOP, 2 Referees, Passport"
        : "Student ID, Transcript, CV, Statement, National ID",
    };
  });

  return {
    winnerId: winner.id,
    winnerTitle: winner.title,
    winnerReason: `${winner.title} scores highest (${winner.matchScore}% match) for your ${profile.academicLevel} ${profile.course || "academic"} profile and gives the strongest balance of eligibility fit and reward value (${winner.reward}).`,
    attackPlan: [
      `Prioritize ${winner.title} first — tailor your Statement of Purpose and checklist PDF directly to ${winner.sponsor}.`,
      `Reuse your core CV, transcript, and referee letters to submit ${sorted[1]?.title || "your second pick"} in parallel with minimal extra effort.`,
      `Set deadline reminders on all ${opps.length} cards so you finish drafts at least 7 days before closing.`,
    ],
    assessments,
    poweredBy: "builtin",
  };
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
      routeKey: "ai-compare",
      userId,
      maxHits: userId ? 15 : 6,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || !Array.isArray(body.opportunities)) {
      return NextResponse.json(
        { error: "Select 2 or 3 opportunities to compare." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const rawOpps = body.opportunities.slice(0, 3);
    const opportunities: CompareInputOpp[] = rawOpps
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const r = item as Record<string, unknown>;
        const id = sanitize(r.id, 160);
        const title = sanitize(r.title, 180);
        if (!id || !title) return null;
        return {
          id,
          title,
          sponsor: sanitize(r.sponsor, 120) || "Provider",
          reward: sanitize(r.reward, 120) || "Funding available",
          location: sanitize(r.location, 120) || "Nigeria / Global",
          deadline: sanitize(r.deadline, 100) || "Check portal",
          matchScore:
            typeof r.matchScore === "number" ? Math.round(r.matchScore) : 80,
          verifiedSource: Boolean(r.verifiedSource),
          eligibility: Array.isArray(r.eligibility)
            ? r.eligibility.map((e) => sanitize(e, 180)).filter(Boolean).slice(0, 4)
            : [],
          minCgpa5: typeof r.minCgpa5 === "number" ? r.minCgpa5 : null,
        } as CompareInputOpp;
      })
      .filter((x): x is CompareInputOpp => x !== null);

    if (opportunities.length < 2) {
      return NextResponse.json(
        { error: "Select at least 2 opportunities to compare side-by-side." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const p = (body.profile || {}) as Record<string, unknown>;
    const profile: StudentAiProfile = {
      country: sanitize(p.country, 80) || "Nigeria",
      institution: sanitize(p.institution, 160),
      academicLevel: sanitize(p.academicLevel, 60) || "300 level",
      course: sanitize(p.course, 140),
      cgpa: sanitize(p.cgpa, 12),
      cgpaScale: p.cgpaScale === "4.00" ? "4.00" : "5.00",
      interests: sanitize(p.interests, 320),
      preferredFunding:
        sanitize(p.preferredFunding, 140) ||
        "Fully funded scholarships and grants",
    };

    void logAiDemandEvent({
      eventType: "assistant",
      topic: `Compare: ${opportunities.map((o) => o.sponsor).join(" vs ").slice(0, 90)}`,
      course: profile.course,
      country: profile.country,
      academicLevel: profile.academicLevel,
      cgpa: profile.cgpa,
      cgpaScale: profile.cgpaScale,
    });

    const prompt = [
      "You are Jomvera AI's Win-Probability Coach comparing scholarships/opportunities side-by-side for a student.",
      `Student Profile: ${profile.country}, ${profile.institution || "University"}, ${profile.academicLevel}, ${profile.course || "General"}, CGPA ${profile.cgpa || "N/A"}/${profile.cgpaScale}, interests: ${profile.interests || "N/A"}.`,
      `Opportunities to compare: ${JSON.stringify(opportunities)}`,
      'Return ONLY valid JSON: {"winnerId":"exact id","winnerTitle":"title","winnerReason":"1-2 crisp sentences why to apply here FIRST","attackPlan":["step 1","step 2","step 3"],"assessments":[{"id":"exact id","winProbability":"High|Strong|Competitive|Stretch","competitiveness":"short 8-12 word note","keyAdvantage":"short advantage","missingCheck":"one critical check","documentsSummary":"comma separated docs"}]}',
    ].join("\n");

    const aiRes = await callGeminiJson<Omit<CompareEvaluation, "poweredBy">>(
      prompt,
      { temperature: 0.25, useSearchGrounding: false, timeoutMs: 18000 }
    );

    const comparison: CompareEvaluation =
      aiRes?.data?.winnerId && Array.isArray(aiRes.data.assessments)
        ? {
            winnerId: aiRes.data.winnerId,
            winnerTitle: aiRes.data.winnerTitle || opportunities[0].title,
            winnerReason: aiRes.data.winnerReason || "",
            attackPlan: Array.isArray(aiRes.data.attackPlan)
              ? aiRes.data.attackPlan.slice(0, 4)
              : [],
            assessments: aiRes.data.assessments,
            poweredBy: "gemini",
          }
        : buildFallbackCompare(profile, opportunities);

    return NextResponse.json(
      { ok: true, comparison },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to compare opportunities right now.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
