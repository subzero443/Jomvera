import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const updateApplicantSchema = z.object({
  applicationId: z.string().uuid(),
  status: z.enum(["submitted", "interview", "awarded", "rejected"]),
  note: z.string().trim().max(400).optional().default(""),
});

const STATUS_LABELS: Record<string, { title: string; label: string; notifType: "info" | "success" | "opportunity" }> = {
  submitted: {
    title: "Application Received / Under Review",
    label: "Submitted / Under Review",
    notifType: "opportunity",
  },
  interview: {
    title: "You've Been Shortlisted / Interview Stage!",
    label: "Shortlisted / Interview",
    notifType: "success",
  },
  awarded: {
    title: "Congratulations! Scholarship / Grant Awarded",
    label: "Awarded",
    notifType: "success",
  },
  rejected: {
    title: "Application Status Update",
    label: "Not Selected",
    notifType: "info",
  },
};

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Please sign in to access partner applicants." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const admin = createAdminClient();
    const { data: myOpps, error: oppsErr } = await admin
      .from("opportunities")
      .select("id, title, sponsor, status, verified_source")
      .eq("poster_id", user.id)
      .contains("tags", ["partner_submission"]);

    if (oppsErr) {
      return NextResponse.json({ error: oppsErr.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    const oppRows = myOpps || [];
    if (oppRows.length === 0) {
      return NextResponse.json(
        { ok: true, applicants: [] },
        { headers: NO_STORE_HEADERS }
      );
    }

    const oppIds = oppRows.map((o) => String(o.id));
    const oppMap = new Map(oppRows.map((o) => [String(o.id), o]));

    const { data: appRows, error: appsErr } = await admin
      .from("scholarship_applications")
      .select(
        "id, user_id, opportunity_id, title, sponsor, status, progress_pct, interview_notes, submitted_at, updated_at"
      )
      .in("opportunity_id", oppIds)
      .order("updated_at", { ascending: false })
      .limit(300);

    if (appsErr) {
      return NextResponse.json({ error: appsErr.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    const list = appRows || [];
    const userIds = Array.from(new Set(list.map((a) => String(a.user_id || "")).filter(Boolean)));

    const profileMap = new Map<
      string,
      { fullName: string; handle: string; campus: string }
    >();
    const studentMap = new Map<
      string,
      { institution: string; course: string; academicLevel: string; cgpa: string; cgpaScale: string }
    >();

    if (userIds.length > 0) {
      const [profilesRes, studentsRes] = await Promise.all([
        admin
          .from("profiles")
          .select("id, full_name, handle, campus")
          .in("id", userIds),
        admin
          .from("student_profiles")
          .select("user_id, full_name, institution, course, academic_level, cgpa, cgpa_scale")
          .in("user_id", userIds),
      ]);

      for (const p of profilesRes.data || []) {
        profileMap.set(String(p.id), {
          fullName: String(p.full_name || p.handle || "Student"),
          handle: String(p.handle || "member"),
          campus: String(p.campus || ""),
        });
      }
      for (const s of studentsRes.data || []) {
        const uid = String(s.user_id);
        const existing = profileMap.get(uid);
        if (existing && s.full_name) {
          existing.fullName = String(s.full_name);
        }
        studentMap.set(uid, {
          institution: String(s.institution || existing?.campus || ""),
          course: String(s.course || ""),
          academicLevel: String(s.academic_level || ""),
          cgpa: String(s.cgpa || ""),
          cgpaScale: String(s.cgpa_scale || "5.00"),
        });
      }
    }

    const applicants = list.map((a) => {
      const uid = String(a.user_id || "");
      const prof = profileMap.get(uid) || { fullName: "Student", handle: "member", campus: "" };
      const stu = studentMap.get(uid);
      const opp = oppMap.get(String(a.opportunity_id || ""));

      return {
        id: String(a.id),
        opportunityId: String(a.opportunity_id || ""),
        opportunityTitle: String(opp?.title || a.title || "Opportunity"),
        sponsor: String(opp?.sponsor || a.sponsor || ""),
        status: String(a.status || "saved"),
        progressPct: Number(a.progress_pct || 0),
        partnerNote: String(a.interview_notes || ""),
        submittedAt: a.submitted_at || null,
        updatedAt: a.updated_at || null,
        // Minimal academic details only — no email, phone, or private Vault documents exposed
        studentName: prof.fullName,
        studentHandle: prof.handle,
        campus: stu?.institution || prof.campus || "Unspecified",
        course: stu?.course || "Unspecified",
        academicLevel: stu?.academicLevel || "",
        cgpa: stu?.cgpa ? `${stu.cgpa}/${stu.cgpaScale}` : "—",
      };
    });

    return NextResponse.json({ ok: true, applicants }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load applicants." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const raw = await request.json().catch(() => null);
    const parsed = updateApplicantSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const { applicationId, status, note } = parsed.data;
    const admin = createAdminClient();

    // Load application and verify ownership of the linked partner opportunity
    const { data: app } = await admin
      .from("scholarship_applications")
      .select("id, user_id, opportunity_id, title, sponsor, submitted_at, interview_notes")
      .eq("id", applicationId)
      .maybeSingle();

    if (!app || !app.opportunity_id) {
      return NextResponse.json({ error: "Application not found." }, { status: 404, headers: NO_STORE_HEADERS });
    }

    const { data: opp } = await admin
      .from("opportunities")
      .select("id, poster_id, title, sponsor, tags")
      .eq("id", app.opportunity_id)
      .maybeSingle();

    const tags = Array.isArray(opp?.tags) ? (opp.tags as string[]) : [];
    if (!opp || opp.poster_id !== user.id || !tags.includes("partner_submission")) {
      return NextResponse.json(
        { error: "Forbidden: you can only update applicants for your own partner listings." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const nowIso = new Date().toISOString();
    const dateShort = nowIso.slice(0, 10);
    const statusMeta = STATUS_LABELS[status];
    const cleanNote = note.trim();
    const formattedProviderNote = cleanNote
      ? `[Partner Update · ${statusMeta.label} · ${dateShort}] ${cleanNote}`
      : `[Partner Update · ${statusMeta.label} · ${dateShort}] Status updated by ${opp.sponsor || "the provider"}.`;

    const { error: updateErr } = await admin
      .from("scholarship_applications")
      .update({
        status,
        interview_notes: formattedProviderNote,
        submitted_at: app.submitted_at || nowIso,
        updated_at: nowIso,
      })
      .eq("id", app.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    // Notify student instantly so there is zero radio silence
    const notifMessage = cleanNote
      ? `${opp.title} (${opp.sponsor}): ${cleanNote}`
      : `${opp.title} (${opp.sponsor}) moved to "${statusMeta.label}". Open your Application Tracker for details.`;

    await admin.from("notifications").insert({
      user_id: app.user_id,
      actor_id: user.id,
      opportunity_id: opp.id,
      title: statusMeta.title,
      message: notifMessage,
      type: statusMeta.notifType,
      is_read: false,
    });

    return NextResponse.json(
      {
        ok: true,
        status,
        partnerNote: formattedProviderNote,
        notified: true,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update applicant status." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
