import { NextResponse } from "next/server";
import { createClient, REMEMBER_ME_COOKIE_NAME } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseKey) {
      try {
        const supabase = await createClient();
        await supabase.auth.signOut();
      } catch (err) {
        console.error("Supabase server signOut warning:", err);
      }
    }

    const response = NextResponse.json(
      { success: true, message: "Logged out successfully", redirectTo: "/login" },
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
    console.error("Logout route error:", err);
    const response = NextResponse.json(
      { success: true, message: "Session cleared", redirectTo: "/login" },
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
  }
}
