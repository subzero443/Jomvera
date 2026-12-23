import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";

async function verifySuperAdmin() {
  const supabase = await createAdminSessionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return { ok: false as const, email: "" };

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role, status, email")
    .eq("id", user.id)
    .maybeSingle();

  const resolvedEmail = (profile?.email || user.email || "")
    .trim()
    .toLowerCase();
  const role = String(profile?.role || "").toLowerCase();
  const status = String(profile?.status || "active").toLowerCase();
  const allowed =
    status === "active" &&
    (role === "super_admin" || role === "superadmin" || role === "admin");

  return allowed
    ? { ok: true as const, email: resolvedEmail }
    : { ok: false as const, email: "" };
}

export async function GET() {
  const auth = await verifySuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("partner_inquiries")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(300);

    if (error) {
      return NextResponse.json(
        {
          inquiries: [],
          missingTable:
            /does not exist|schema cache/i.test(error.message || ""),
          error: error.message || "Failed to load partner inquiries.",
        },
        { status: /does not exist|schema cache/i.test(error.message || "") ? 200 : 500 }
      );
    }

    return NextResponse.json({
      success: true,
      inquiries: data || [],
      missingTable: false,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load partner inquiries.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verifySuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = (await request.json().catch(() => null)) as {
      id?: string;
      status?: string;
    } | null;

    const id = (body?.id || "").trim();
    const status = (body?.status || "").trim();
    if (!id || !["new", "contacted", "closed"].includes(status)) {
      return NextResponse.json(
        { error: "Provide a valid inquiry id and status." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("partner_inquiries")
      .update({
        status,
        reviewed_by: auth.email,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Failed to update inquiry." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, inquiry: data });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update inquiry.",
      },
      { status: 500 }
    );
  }
}
