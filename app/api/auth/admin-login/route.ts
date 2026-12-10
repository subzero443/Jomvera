import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  const credentials = body as Record<string, unknown>;
  if (
    typeof credentials.email !== "string" ||
    typeof credentials.password !== "string" ||
    !credentials.email.trim() ||
    !credentials.password
  ) {
    return NextResponse.json(
      { error: "Email and password are required." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  const supabase = await createAdminSessionClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email.trim(),
    password: credentials.password,
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: "Invalid admin email or password." },
      { status: 401, headers: PRIVATE_HEADERS }
    );
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "Unable to verify superadmin access." },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }

  if (profile?.role !== "super_admin" || profile.status !== "active") {
    await supabase.auth.signOut();
    return NextResponse.json(
      { error: "Active superadmin access is required." },
      { status: 403, headers: PRIVATE_HEADERS }
    );
  }

  return NextResponse.json(
    { success: true, redirectPath: "/auth/admin-room" },
    { headers: PRIVATE_HEADERS }
  );
}
