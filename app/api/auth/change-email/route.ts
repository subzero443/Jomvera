import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { resolveAuthSiteUrl } from "@/lib/supabase/site-url";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to change your email address." },
        { status: 401, headers: PRIVATE_HEADERS }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
    } | null;

    const normalizedEmail =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Enter a valid new email address." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const currentEmail = (user.email || "").trim().toLowerCase();
    if (normalizedEmail === currentEmail) {
      return NextResponse.json(
        { error: "That is already your current email address." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const redirectTo = `${resolveAuthSiteUrl(request)}/auth/callback`;
    const { data, error } = await supabase.auth.updateUser(
      { email: normalizedEmail },
      { emailRedirectTo: redirectTo }
    );

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to start email update." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        success: true,
        pendingEmail: data.user?.new_email || normalizedEmail,
        message: `Confirmation link sent to ${normalizedEmail}. Check your inbox (and spam folder) to complete the switch.`,
      },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to update email address.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
