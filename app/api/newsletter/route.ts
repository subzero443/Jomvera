import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const body = await request.json();
    const { email } = body;

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .insert([{ email }])
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        // Unique violation - already subscribed
        return NextResponse.json({
          success: true,
          message: "You are already subscribed to Jomvera insights!",
        });
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Successfully subscribed to Jomvera exclusive insights!",
      subscriber: data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
