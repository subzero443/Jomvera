import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";

    if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
      return NextResponse.json(
        { error: "Enter a valid international phone number." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.resend({ type: "sms", phone });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "A new verification code has been sent.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to resend the code.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
