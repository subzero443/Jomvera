import { NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

export async function POST() {
  const supabase = await createAdminSessionClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return NextResponse.json(
      { error: "Unable to sign out of the admin session." },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }

  return NextResponse.json({ success: true }, { headers: PRIVATE_HEADERS });
}
