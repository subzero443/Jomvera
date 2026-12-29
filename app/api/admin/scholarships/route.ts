import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminScholarshipSchema, normalizeOfficialUrl } from "@/lib/opportunities/validators";
import { verifyOfficialUrl } from "@/lib/opportunities/gemini-client";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function getVerifiedAdmin() {
  const supabase = await createAdminSessionClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  const role = String(profile?.role || "").toLowerCase();
  const status = String(profile?.status || "active").toLowerCase();
  const ok =
    status === "active" &&
    (role === "super_admin" || role === "superadmin" || role === "admin");
  return ok ? { userId: user.id, admin } : null;
}

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) + `-${Date.now().toString(36).slice(-4)}`
  );
}

export async function GET() {
  const ctx = await getVerifiedAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE_HEADERS });
  }

  try {
    const { admin } = ctx;
    const [
      oppsRes,
      reportsRes,
      appsRes,
      savedCountRes,
      convsCountRes,
      docsCountRes,
      profilesCountRes,
    ] = await Promise.all([
      admin
        .from("opportunities")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(120),
      admin
        .from("scholarship_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60),
      admin
        .from("scholarship_applications")
        .select(
          "id, user_id, opportunity_id, title, sponsor, status, progress_pct, deadline, deadline_at, submitted_at, source_url, updated_at"
        )
        .order("updated_at", { ascending: false })
        .limit(150),
      admin
        .from("saved_scholarships")
        .select("id", { count: "exact", head: true }),
      admin
        .from("ai_conversations")
        .select("id", { count: "exact", head: true }),
      admin
        .from("application_documents")
        .select("id", { count: "exact", head: true }),
      admin
        .from("student_profiles")
        .select("user_id", { count: "exact", head: true }),
    ]);

    const appRows = appsRes.data || [];
    const userIds = Array.from(
      new Set(appRows.map((a) => String(a.user_id || "")).filter(Boolean))
    );
    const profilesMap = new Map<string, { handle: string; fullName: string }>();
    if (userIds.length > 0) {
      const [pubProfilesRes, studentProfsRes] = await Promise.all([
        admin
          .from("profiles")
          .select("id, handle, display_name")
          .in("id", userIds),
        admin
          .from("student_profiles")
          .select("user_id, full_name")
          .in("user_id", userIds),
      ]);
      for (const p of pubProfilesRes.data || []) {
        profilesMap.set(String(p.id), {
          handle: String(p.handle || "member"),
          fullName: String(p.display_name || p.handle || "Student"),
        });
      }
      for (const sp of studentProfsRes.data || []) {
        const key = String(sp.user_id);
        const existing = profilesMap.get(key) || { handle: "member", fullName: "Student" };
        if (sp.full_name) existing.fullName = String(sp.full_name);
        profilesMap.set(key, existing);
      }
    }

    const applicationsByStatus: Record<string, number> = {};
    const targetCounts = new Map<string, number>();
    const applications = appRows.map((a) => {
      const st = String(a.status || "saved");
      applicationsByStatus[st] = (applicationsByStatus[st] || 0) + 1;
      const tTitle = String(a.title || "Scholarship");
      targetCounts.set(tTitle, (targetCounts.get(tTitle) || 0) + 1);
      const student = profilesMap.get(String(a.user_id));
      return {
        id: a.id,
        opportunityId: a.opportunity_id,
        title: a.title,
        sponsor: a.sponsor || "",
        status: st,
        progressPct: Number(a.progress_pct || 0),
        deadline: a.deadline || "Check portal",
        submittedAt: a.submitted_at || null,
        updatedAt: a.updated_at,
        studentHandle: student?.handle || "member",
        studentName: student?.fullName || "Student",
      };
    });

    const topTargets = Array.from(targetCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([title, count]) => ({ title, count }));

    return NextResponse.json(
      {
        ok: true,
        scholarships: oppsRes.data || [],
        reports: reportsRes.data || [],
        applications,
        applicationsByStatus,
        topTargets,
        stats: {
          totalScholarships: oppsRes.data?.length || 0,
          openScholarships: (oppsRes.data || []).filter((o) => o.status === "open" && !o.archived_at).length,
          openReports: (reportsRes.data || []).filter((r) => r.status === "open").length,
          totalApplications: appRows.length,
          submittedApplications:
            (applicationsByStatus.submitted || 0) +
            (applicationsByStatus.interview || 0) +
            (applicationsByStatus.awarded || 0),
          savedScholarships: savedCountRes.count || 0,
          totalConversations: convsCountRes.count || 0,
          totalDocuments: docsCountRes.count || 0,
          totalStudentProfiles: profilesCountRes.count || 0,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load admin scholarships." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  const ctx = await getVerifiedAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE_HEADERS });
  }

  try {
    const raw = await request.json().catch(() => null);
    const parsed = adminScholarshipSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid scholarship fields." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const url = normalizeOfficialUrl(v.externalUrl);
    if (!url) {
      return NextResponse.json(
        { error: "Provide a valid official URL." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { admin, userId } = ctx;
    const nowIso = new Date().toISOString();

    // Prevent duplicate official URLs
    const { data: existingDup } = await admin
      .from("opportunities")
      .select("id, title")
      .ilike("external_url", url)
      .is("archived_at", null)
      .maybeSingle();

    if (existingDup && (!v.id || existingDup.id !== v.id)) {
      return NextResponse.json(
        { error: `Duplicate URL: "${existingDup.title}" already uses this official link.` },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const linkOk = await verifyOfficialUrl(url);
    const linkStatus = linkOk ? "live" : "check";
    const domain = new URL(url).hostname.replace(/^www\./, "").toLowerCase();

    const payload = {
      poster_id: userId,
      slug: v.id ? undefined : slugify(v.title),
      title: v.title,
      short_title: v.shortTitle || v.title.slice(0, 60),
      sponsor: v.sponsor,
      pillar: v.pillar,
      category: v.category,
      emoji: v.emoji || "🎓",
      summary: v.summary,
      reward: v.reward,
      funding_type: v.fundingType,
      degree_levels: v.degreeLevels,
      eligible_countries: v.eligibleCountries,
      study_destinations: v.studyDestinations,
      location: v.location,
      deadline: v.deadline,
      deadline_at: v.deadlineAt || null,
      external_url: url,
      source_name: v.sourceName || v.sponsor,
      verified_source: v.verifiedSource,
      link_status: linkStatus,
      last_verified_at: nowIso,
      min_cgpa_5: v.minCgpa5 ?? null,
      highlights: v.highlights,
      eligibility: v.eligibility,
      tags: v.tags,
      featured: v.featured,
      status: v.status,
      updated_at: nowIso,
    };

    let oppId = v.id;
    if (v.id) {
      const { slug: _ignore, ...updateFields } = payload;
      void _ignore;
      const { error } = await admin
        .from("opportunities")
        .update(updateFields)
        .eq("id", v.id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
      }
    } else {
      const { data: inserted, error } = await admin
        .from("opportunities")
        .insert(payload)
        .select("id")
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
      }
      oppId = String(inserted.id);
    }

    if (oppId) {
      await Promise.all([
        admin.from("opportunity_sources").upsert(
          {
            opportunity_id: oppId,
            source_name: v.sourceName || v.sponsor,
            official_url: url,
            domain,
            verified: v.verifiedSource,
            verified_by: userId,
            link_status: linkStatus,
            last_verified_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: "opportunity_id,official_url" }
        ),
        admin.from("scholarship_eligibility").upsert(
          {
            opportunity_id: oppId,
            min_cgpa_5: v.minCgpa5 ?? null,
            degree_levels: v.degreeLevels,
            eligible_nationalities: v.eligibleCountries,
            verified_criteria: v.eligibility,
            updated_at: nowIso,
          },
          { onConflict: "opportunity_id" }
        ),
      ]);

      if (Array.isArray(v.requiredDocuments) && v.requiredDocuments.length > 0) {
        await admin.from("scholarship_documents").delete().eq("opportunity_id", oppId);
        await admin.from("scholarship_documents").insert(
          v.requiredDocuments.map((d, idx) => ({
            opportunity_id: oppId,
            doc_type: d.docType || "other",
            label: d.label,
            required: d.required,
            guidance: d.guidance || "",
            sort_order: idx + 1,
          }))
        );
      }
    }

    return NextResponse.json(
      { ok: true, id: oppId, linkStatus },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save scholarship." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const ctx = await getVerifiedAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE_HEADERS });
  }

  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const { admin, userId } = ctx;
    const action = String(body.action || "");
    const nowIso = new Date().toISOString();

    if (action === "verify_url" && typeof body.id === "string") {
      const { data: opp } = await admin
        .from("opportunities")
        .select("id, external_url")
        .eq("id", body.id)
        .maybeSingle();
      if (!opp?.external_url) {
        return NextResponse.json({ error: "No official URL found." }, { status: 400, headers: NO_STORE_HEADERS });
      }
      const ok = await verifyOfficialUrl(String(opp.external_url));
      const linkStatus = ok ? "live" : "check";
      await admin
        .from("opportunities")
        .update({ link_status: linkStatus, last_verified_at: nowIso, updated_at: nowIso })
        .eq("id", opp.id);
      await admin
        .from("opportunity_sources")
        .update({ link_status: linkStatus, last_verified_at: nowIso, verified_by: userId })
        .eq("opportunity_id", opp.id);
      return NextResponse.json({ ok: true, linkStatus, lastVerifiedAt: nowIso }, { headers: NO_STORE_HEADERS });
    }

    if (action === "archive_expired") {
      const { data: archived } = await admin
        .from("opportunities")
        .update({ status: "closed", archived_at: nowIso, updated_at: nowIso })
        .not("deadline_at", "is", null)
        .lte("deadline_at", nowIso)
        .is("archived_at", null)
        .select("id");
      return NextResponse.json({ ok: true, archivedCount: archived?.length || 0 }, { headers: NO_STORE_HEADERS });
    }

    if (action === "update_deadline" && typeof body.id === "string") {
      await admin
        .from("opportunities")
        .update({
          deadline: String(body.deadline || "Check official portal").slice(0, 120),
          deadline_at: body.deadlineAt ? String(body.deadlineAt) : null,
          updated_at: nowIso,
        })
        .eq("id", body.id);
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    if (action === "approve_partner" && typeof body.id === "string") {
      const { data: opp } = await admin
        .from("opportunities")
        .select("id, external_url, tags")
        .eq("id", body.id)
        .maybeSingle();
      if (!opp) {
        return NextResponse.json({ error: "Submission not found." }, { status: 404, headers: NO_STORE_HEADERS });
      }
      const urlOk = opp.external_url
        ? await verifyOfficialUrl(String(opp.external_url))
        : false;
      const linkStatus = urlOk ? "live" : "check";
      const existingTags = Array.isArray(opp.tags) ? (opp.tags as string[]) : [];
      const nextTags = Array.from(
        new Set([
          ...existingTags.filter(
            (t) => t !== "pending_review" && t !== "changes_requested"
          ),
          "partner_submission",
          "partner_approved",
        ])
      );
      await admin
        .from("opportunities")
        .update({
          status: "open",
          verified_source: true,
          link_status: linkStatus,
          last_verified_at: nowIso,
          tags: nextTags,
          updated_at: nowIso,
        })
        .eq("id", opp.id);
      await admin
        .from("opportunity_sources")
        .update({
          verified: true,
          verified_by: userId,
          link_status: linkStatus,
          last_verified_at: nowIso,
          updated_at: nowIso,
        })
        .eq("opportunity_id", opp.id);
      return NextResponse.json(
        { ok: true, status: "open", linkStatus },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (action === "request_changes" && typeof body.id === "string") {
      const { data: opp } = await admin
        .from("opportunities")
        .select("id, tags")
        .eq("id", body.id)
        .maybeSingle();
      if (!opp) {
        return NextResponse.json({ error: "Submission not found." }, { status: 404, headers: NO_STORE_HEADERS });
      }
      const existingTags = Array.isArray(opp.tags) ? (opp.tags as string[]) : [];
      const nextTags = Array.from(
        new Set([
          ...existingTags.filter(
            (t) => t !== "pending_review" && t !== "partner_approved"
          ),
          "partner_submission",
          "changes_requested",
        ])
      );
      await admin
        .from("opportunities")
        .update({
          status: "draft",
          verified_source: false,
          tags: nextTags,
          updated_at: nowIso,
        })
        .eq("id", opp.id);
      return NextResponse.json({ ok: true, status: "draft" }, { headers: NO_STORE_HEADERS });
    }

    if (action === "resolve_report" && typeof body.reportId === "string") {
      const status = body.status === "dismissed" ? "dismissed" : "resolved";
      await admin
        .from("scholarship_reports")
        .update({
          status,
          admin_note: String(body.note || "").slice(0, 500),
          reviewed_by: userId,
          reviewed_at: nowIso,
        })
        .eq("id", body.reportId);
      return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400, headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const ctx = await getVerifiedAdmin();
  if (!ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE_HEADERS });
  }
  const id = request.nextUrl.searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid scholarship ID." }, { status: 400, headers: NO_STORE_HEADERS });
  }
  const { error } = await ctx.admin.from("opportunities").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
}
