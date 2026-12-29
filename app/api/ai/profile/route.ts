import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { studentProfileSchema } from "@/lib/opportunities/validators";
import {
  calculateProfileCompletion,
  EMPTY_FULL_STUDENT_PROFILE,
  mapDbRowToFullProfile,
} from "@/lib/opportunities/student-profile";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { authenticated: false, profile: EMPTY_FULL_STUDENT_PROFILE },
        { headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("student_profiles")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    if (!data) {
      return NextResponse.json(
        { authenticated: true, profile: EMPTY_FULL_STUDENT_PROFILE },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { authenticated: true, profile: mapDbRowToFullProfile(data) },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to load profile." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to save your student profile." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const raw = await request.json().catch(() => null);
    const parsed = studentProfileSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Please check your student profile fields.",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const v = parsed.data;
    const completionPct = calculateProfileCompletion(v);
    const nowIso = new Date().toISOString();

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("student_profiles")
      .upsert(
        {
          user_id: user.id,
          full_name: v.fullName,
          country: v.country,
          nationality: v.nationality,
          institution: v.institution,
          course: v.course,
          academic_level: v.academicLevel,
          cgpa: v.cgpa,
          cgpa_scale: v.cgpaScale,
          graduation_year: v.graduationYear,
          academic_achievements: v.academicAchievements,
          skills_extracurriculars: v.skillsExtracurriculars,
          career_interests: v.careerInterests,
          preferred_destinations: v.preferredDestinations,
          preferred_funding: v.preferredFunding,
          preferred_degree_level: v.preferredDegreeLevel,
          student_stage: v.studentStage,
          secondary_school: v.secondarySchool,
          ss3_graduation_year: v.ss3GraduationYear,
          olevel_exam_type: v.olevelExamType,
          olevel_results: v.olevelResults,
          utme_score: v.utmeScore,
          state_of_origin: v.stateOfOrigin,
          english_test_type: v.englishTestType,
          english_test_score: v.englishTestScore,
          english_test_date: v.englishTestDate,
          completion_pct: completionPct,
          updated_at: nowIso,
        },
        { onConflict: "user_id" }
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    // Keep legacy student_ai_profiles in sync so existing auto-hunt cron stays seamless
    void admin
      .from("student_ai_profiles")
      .upsert(
        {
          user_id: user.id,
          country: v.country || v.nationality || "Nigeria",
          institution: v.institution,
          academic_level: v.academicLevel || "300 level",
          course: v.course,
          cgpa: v.cgpa,
          cgpa_scale: v.cgpaScale === "4.00" ? "4.00" : "5.00",
          interests: [v.careerInterests, v.skillsExtracurriculars]
            .filter(Boolean)
            .join(", ")
            .slice(0, 320),
          preferred_funding:
            v.preferredFunding || "Fully funded scholarships and grants",
          updated_at: nowIso,
        },
        { onConflict: "user_id" }
      )
      .then(() => {});

    return NextResponse.json(
      { ok: true, profile: mapDbRowToFullProfile(data) },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to save profile." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
