import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizeOfficialUrl } from "@/lib/opportunities/validators";
import { verifyOfficialUrl } from "@/lib/opportunities/gemini-client";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const partnerSubmissionSchema = z.object({
  title: z.string().trim().min(4, "Enter a clear opportunity title.").max(140),
  sponsor: z.string().trim().min(2, "Enter your organisation name.").max(120),
  partnerType: z
    .enum(["scholarship_body", "tech_company", "edtech_employer"])
    .default("scholarship_body"),
  pillar: z.enum(["education", "careers", "earnings"]).default("education"),
  category: z.string().trim().min(2).max(60).default("Scholarship"),
  reward: z.string().trim().min(2, "Describe the award, stipend, or salary.").max(120),
  fundingType: z
    .enum(["fully_funded", "partially_funded", "grant", "paid_internship", "prize", "unknown"])
    .default("fully_funded"),
  location: z.string().trim().min(2).max(100).default("Nigeria"),
  deadline: z.string().trim().min(2).max(100).default("Check official portal"),
  deadlineAt: z.string().trim().optional().nullable(),
  externalUrl: z.string().trim().min(8, "Provide the official application URL.").max(500),
  logoUrl: z.string().trim().max(600).optional().nullable().default(null),
  coverUrl: z.string().trim().max(600).optional().nullable().default(null),
  summary: z.string().trim().min(15, "Provide a concise summary (at least 15 characters).").max(1000),
  eligibility: z.array(z.string().trim().max(240)).max(15).optional().default([]),
  minCgpa5: z.number().min(0).max(5).optional().nullable(),
});

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) + `-p-${Date.now().toString(36).slice(-4)}`
  );
}

function deriveReviewState(row: { status?: string | null; verified_source?: boolean | null; tags?: string[] | null; archived_at?: string | null }) {
  const tags = Array.isArray(row.tags) ? row.tags : [];
  if (row.archived_at || row.status === "closed") return "closed";
  if (row.status === "open" && row.verified_source) return "live_verified";
  if (tags.includes("changes_requested")) return "changes_requested";
  return "pending_review";
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Please sign in to access the Partner Portal." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const admin = createAdminClient();
    const { data: rows, error } = await admin
      .from("opportunities")
      .select(
        "id, slug, title, sponsor, pillar, category, reward, funding_type, location, deadline, deadline_at, external_url, logo_url, cover_url, status, verified_source, link_status, last_verified_at, tags, archived_at, created_at, updated_at"
      )
      .eq("poster_id", user.id)
      .contains("tags", ["partner_submission"])
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const list = rows || [];
    const ids = list.map((r) => String(r.id));
    const savedCounts = new Map<string, number>();
    const appCounts = new Map<string, number>();

    if (ids.length > 0) {
      const [savesRes, appsRes] = await Promise.all([
        admin
          .from("saved_scholarships")
          .select("opportunity_id")
          .in("opportunity_id", ids),
        admin
          .from("scholarship_applications")
          .select("opportunity_id")
          .in("opportunity_id", ids),
      ]);
      for (const s of savesRes.data || []) {
        const key = String(s.opportunity_id || "");
        savedCounts.set(key, (savedCounts.get(key) || 0) + 1);
      }
      for (const a of appsRes.data || []) {
        const key = String(a.opportunity_id || "");
        appCounts.set(key, (appCounts.get(key) || 0) + 1);
      }
    }

    const submissions = list.map((r) => ({
      ...r,
      reviewStatus: deriveReviewState(r),
      savedCount: savedCounts.get(String(r.id)) || 0,
      applicationsCount: appCounts.get(String(r.id)) || 0,
    }));

    return NextResponse.json(
      {
        ok: true,
        partnerEmail: user.email || "",
        submissions,
        stats: {
          total: submissions.length,
          pendingReview: submissions.filter((s) => s.reviewStatus === "pending_review").length,
          liveVerified: submissions.filter((s) => s.reviewStatus === "live_verified").length,
          totalEngagement: submissions.reduce(
            (sum, s) => sum + s.savedCount + s.applicationsCount,
            0
          ),
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load partner submissions." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Please sign in to submit an opportunity." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const raw = await request.json().catch(() => null);
    const parsed = partnerSubmissionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid submission fields." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const url = normalizeOfficialUrl(v.externalUrl);
    if (!url) {
      return NextResponse.json(
        { error: "Provide a valid https:// official application URL." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const { data: existingDup } = await admin
      .from("opportunities")
      .select("id, title")
      .ilike("external_url", url)
      .is("archived_at", null)
      .maybeSingle();

    if (existingDup) {
      return NextResponse.json(
        { error: `An opportunity using this official URL is already registered ("${existingDup.title}").` },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const linkOk = await verifyOfficialUrl(url);
    const linkStatus = linkOk ? "live" : "check";
    const domain = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    const nowIso = new Date().toISOString();

    const deadlineAtIso =
      v.deadlineAt && /^\d{4}-\d{2}-\d{2}$/.test(v.deadlineAt)
        ? `${v.deadlineAt}T23:59:59.000Z`
        : null;

    const emoji =
      v.pillar === "careers" ? "💼" : v.pillar === "earnings" ? "🏆" : "🎓";

    const cleanLogoUrl = v.logoUrl ? normalizeOfficialUrl(v.logoUrl) : null;
    const cleanCoverUrl = v.coverUrl ? normalizeOfficialUrl(v.coverUrl) : null;

    const { data: inserted, error } = await admin
      .from("opportunities")
      .insert({
        poster_id: user.id,
        slug: slugify(v.title),
        title: v.title,
        short_title: v.title.slice(0, 60),
        sponsor: v.sponsor,
        pillar: v.pillar,
        category: v.category,
        emoji,
        summary: v.summary,
        reward: v.reward,
        funding_type: v.fundingType,
        location: v.location,
        deadline: v.deadline,
        deadline_at: deadlineAtIso,
        external_url: url,
        logo_url: cleanLogoUrl,
        cover_url: cleanCoverUrl,
        source_name: v.sponsor,
        verified_source: false, // Must be verified & approved by Jomvera Admin before going live
        status: "draft", // Never auto-publishes to students
        link_status: linkStatus,
        last_verified_at: nowIso,
        min_cgpa_5: v.minCgpa5 ?? null,
        eligibility: v.eligibility.filter(Boolean),
        highlights: [
          `Submitted via Partner Portal by ${v.sponsor}`,
          `Official portal: ${domain}`,
        ],
        tags: ["partner_submission", "pending_review", v.partnerType],
        featured: false,
        updated_at: nowIso,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { error: error?.message || "Failed to save submission." },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const oppId = String(inserted.id);
    await Promise.all([
      admin.from("opportunity_sources").upsert(
        {
          opportunity_id: oppId,
          source_name: v.sponsor,
          official_url: url,
          domain,
          verified: false,
          link_status: linkStatus,
          last_verified_at: nowIso,
          notes: `Submitted via Partner Portal (${v.partnerType}) by ${user.email || user.id}`,
          updated_at: nowIso,
        },
        { onConflict: "opportunity_id,official_url" }
      ),
      admin.from("scholarship_eligibility").upsert(
        {
          opportunity_id: oppId,
          min_cgpa_5: v.minCgpa5 ?? null,
          verified_criteria: v.eligibility.filter(Boolean),
          updated_at: nowIso,
        },
        { onConflict: "opportunity_id" }
      ),
    ]);

    return NextResponse.json(
      { ok: true, id: oppId, linkStatus, reviewStatus: "pending_review" },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit opportunity." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const id = request.nextUrl.searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("opportunities")
    .select("id, poster_id, status")
    .eq("id", id)
    .maybeSingle();

  if (!row || row.poster_id !== user.id) {
    return NextResponse.json({ error: "Not found." }, { status: 404, headers: NO_STORE_HEADERS });
  }
  if (row.status !== "draft") {
    return NextResponse.json(
      { error: "Only pending draft submissions can be withdrawn. Contact support to edit live listings." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { error } = await admin.from("opportunities").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
  }

  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
