import { NextRequest, NextResponse } from "next/server";
import {
  createClient,
  REMEMBER_ME_COOKIE_NAME,
  REMEMBER_ME_MAX_AGE_SECONDS,
} from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const token = typeof body?.token === "string" ? body.token.trim() : "";

    if (!/^\+[1-9]\d{7,14}$/.test(phone) || !/^\d{6,8}$/.test(token)) {
      return NextResponse.json(
        { error: "Enter a valid international phone number and verification code." },
        { status: 400 }
      );
    }

    const rememberMe = body?.rememberMe !== false;
    const supabase = await createClient({ rememberMe });
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: "sms",
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Phone verification failed." },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("handle, status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: "Phone verified, but your profile could not be loaded." },
        { status: 500 }
      );
    }

    if (profile?.status === "suspended") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    const handle =
      profile?.handle ||
      (typeof data.user.user_metadata?.handle === "string"
        ? data.user.user_metadata.handle
        : "");

    const response = NextResponse.json({
      success: true,
      rememberMe,
      redirectPath: handle
        ? `/${encodeURIComponent(handle)}/opportunities`
        : "/opportunities",
    });

    response.cookies.set(REMEMBER_ME_COOKIE_NAME, rememberMe ? "1" : "0", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      ...(rememberMe
        ? {
            maxAge: REMEMBER_ME_MAX_AGE_SECONDS,
            expires: new Date(Date.now() + REMEMBER_ME_MAX_AGE_SECONDS * 1000),
          }
        : {}),
    });

    return response;
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Phone verification failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
