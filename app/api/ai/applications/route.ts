import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { applicationUpsertSchema } from "@/lib/opportunities/validators";
import { callGeminiJson } from "@/lib/opportunities/gemini-client";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

const DEFAULT_CHECKLIST = [
  { id: "eligibility", label: "Verify official eligibility & deadline", done: false, required: true },
  { id: "transcript", label: "Prepare academic transcript / result sheet", done: false, required: true },
  { id: "cv", label: "Update & review CV / Resume", done: false, required: true },
  { id: "sop", label: "Draft & polish Statement of Purpose / Essay", done: false, required: true },
  { id: "referees", label: "Contact referees for recommendation letters", done: false, required: true },
  { id: "submit", label: "Review files & submit on official portal", done: false, required: true },
];

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { authenticated: false, saved: [], applications: [] },
        { headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const [savedRes, appsRes] = await Promise.all([
      admin
        .from("saved_scholarships")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(80),
      admin
        .from("scholarship_applications")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(80),
    ]);

    return NextResponse.json(
      {
        authenticated: true,
        saved: (savedRes.data || []).map((r) => ({
          id: r.id,
          opportunityId: r.opportunity_id,
          title: r.title,
          sponsor: r.sponsor,
          deadline: r.deadline,
          deadlineAt: r.deadline_at,
          sourceUrl: r.source_url,
          createdAt: r.created_at,
        })),
        applications: (appsRes.data || []).map((r) => ({
          id: r.id,
          opportunityId: r.opportunity_id,
          title: r.title,
          sponsor: r.sponsor,
          status: r.status,
          progressPct: r.progress_pct,
          checklistState:
            Array.isArray(r.checklist_state) && r.checklist_state.length > 0
              ? r.checklist_state
              : DEFAULT_CHECKLIST,
          interviewNotes: r.interview_notes || "",
          interviewPrep: r.interview_prep || {},
          userNotes: r.user_notes || "",
          sourceUrl: r.source_url,
          deadline: r.deadline,
          deadlineAt: r.deadline_at,
          submittedAt: r.submitted_at,
          updatedAt: r.updated_at,
        })),
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to load applications." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to track scholarship applications." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const action = request.nextUrl.searchParams.get("action");
    const admin = createAdminClient();

    // Generate AI Interview Preparation for a specific tracked application
    if (action === "interview-prep") {
      const limited = await enforceAiRateLimit({
        request,
        routeKey: "ai-interview-prep",
        userId: user.id,
        maxHits: 10,
        windowSeconds: 60,
      });
      if (limited) return limited;

      const body = (await request.json().catch(() => null)) as {
        opportunityId?: string;
        title?: string;
        sponsor?: string;
      } | null;
      const title = String(body?.title || "Scholarship Interview").trim().slice(0, 180);
      const sponsor = String(body?.sponsor || "").trim().slice(0, 120);

      const prompt = [
        `Prepare a concise scholarship interview prep kit for "${title}"${sponsor ? ` (${sponsor})` : ""}.`,
        'Return ONLY valid JSON: {"questions":[{"question":"string","focus":"what panel checks","tip":"how to answer strongly"}],"tips":["tip 1","tip 2","tip 3"]}',
        "Generate 5 realistic, high-impact questions covering motivation, academic merit, leadership/impact, challenges, and future goals.",
      ].join("\n");

      const aiRes = await callGeminiJson<{
        questions: Array<{ question: string; focus: string; tip: string }>;
        tips: string[];
      }>(prompt, { temperature: 0.4, timeoutMs: 20000 });

      const prep = aiRes?.data?.questions
        ? aiRes.data
        : {
            questions: [
              {
                question: "Tell us about yourself and why you chose your field of study.",
                focus: "Clarity, authenticity & academic direction",
                tip: "Keep it to 90 seconds: background -> key academic interest -> goal.",
              },
              {
                question: `Why should ${sponsor || "this programme"} invest in you?`,
                focus: "Merit + alignment with mission",
                tip: "Connect 1 real project or achievement directly to the programme's values.",
              },
              {
                question: "Describe a challenge you overcame and what you learned.",
                focus: "Resilience & self-awareness",
                tip: "Use the STAR method: Situation, Task, Action, Result.",
              },
              {
                question: "How will you use this opportunity to create impact after graduating?",
                focus: "Long-term leadership & community value",
                tip: "Name a concrete 3–5 year goal grounded in Nigeria/Africa or your sector.",
              },
              {
                question: "What questions do you have for the panel?",
                focus: "Preparation & genuine curiosity",
                tip: "Ask about mentorship, alumni projects, or expected scholar milestones.",
              },
            ],
            tips: [
              "Test your internet, audio, and lighting 24 hours before virtual interviews.",
              "Keep a printed copy of your submitted SOP and CV nearby so answers stay consistent.",
            ],
          };

      if (body?.opportunityId) {
        await admin
          .from("scholarship_applications")
          .update({ interview_prep: prep, updated_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .eq("opportunity_id", body.opportunityId);
      }

      return NextResponse.json({ ok: true, interviewPrep: prep }, { headers: NO_STORE_HEADERS });
    }

    const raw = await request.json().catch(() => null);
    const parsed = applicationUpsertSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid application payload." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const checklist = v.checklistState && v.checklistState.length > 0
      ? v.checklistState
      : DEFAULT_CHECKLIST;
    const computedPct =
      typeof v.progressPct === "number"
        ? v.progressPct
        : v.status === "submitted" || v.status === "interview" || v.status === "awarded"
          ? 100
          : Math.round(
              (checklist.filter((c) => c.done).length / Math.max(1, checklist.length)) * 100
            );

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      v.opportunityId
    );
    const nowIso = new Date().toISOString();

    const { data, error } = await admin
      .from("scholarship_applications")
      .upsert(
        {
          user_id: user.id,
          opportunity_id: v.opportunityId,
          opportunity_db_id: v.opportunityDbId || (isUuid ? v.opportunityId : null),
          title: v.title,
          sponsor: v.sponsor,
          status: v.status,
          progress_pct: computedPct,
          checklist_state: checklist,
          interview_notes: v.interviewNotes ?? "",
          user_notes: v.userNotes ?? "",
          source_url: v.sourceUrl || null,
          deadline: v.deadline,
          deadline_at: v.deadlineAt || null,
          submitted_at: v.status === "submitted" ? nowIso : null,
          updated_at: nowIso,
        },
        { onConflict: "user_id,opportunity_id" }
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    // Keep saved_scholarships synced automatically
    await admin.from("saved_scholarships").upsert(
      {
        user_id: user.id,
        opportunity_id: v.opportunityId,
        opportunity_db_id: v.opportunityDbId || (isUuid ? v.opportunityId : null),
        title: v.title,
        sponsor: v.sponsor,
        deadline: v.deadline,
        deadline_at: v.deadlineAt || null,
        source_url: v.sourceUrl || null,
      },
      { onConflict: "user_id,opportunity_id" }
    );

    return NextResponse.json({ ok: true, application: data }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to update application." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
    }
    const oppId = request.nextUrl.searchParams.get("opportunityId") || "";
    const kind = request.nextUrl.searchParams.get("kind") || "application";
    if (!oppId) {
      return NextResponse.json({ error: "Missing opportunityId" }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const admin = createAdminClient();
    if (kind === "saved") {
      await admin
        .from("saved_scholarships")
        .delete()
        .eq("user_id", user.id)
        .eq("opportunity_id", oppId);
    } else {
      await admin
        .from("scholarship_applications")
        .delete()
        .eq("user_id", user.id)
        .eq("opportunity_id", oppId);
    }

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
