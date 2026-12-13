import { NextResponse } from "next/server";
import { createClient, REMEMBER_ME_COOKIE_NAME } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      return NextResponse.json(
        { error: "Unable to sign out." },
        { status: 500, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const response = NextResponse.json(
      { success: true, message: "Logged out successfully" },
      { headers: { "Cache-Control": "private, no-store" } }
    );
    response.cookies.set(REMEMBER_ME_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
