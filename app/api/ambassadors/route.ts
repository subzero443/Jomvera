import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

function cleanHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      full_name?: string;
      username?: string;
      email?: string;
      phone?: string;
      campus?: string;
      social_link?: string;
      motivation?: string;
    } | null;

    if (!body) {
      return NextResponse.json(
        { error: "Invalid application payload." },
        { status: 400 }
      );
    }

    const fullName = String(body.full_name || "").trim();
    const username = cleanHandle(String(body.username || ""));
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const campus = String(body.campus || "").trim();
    const socialLink = String(body.social_link || "").trim();
    const motivation = String(body.motivation || "").trim();

    if (fullName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your full name." },
        { status: 400 }
      );
    }
    if (username.length < 2 || !/^[a-z0-9_.-]+$/.test(username)) {
      return NextResponse.json(
        { error: "Please enter a valid Jomvera username (letters, numbers, _)." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }
    if (phone.length < 7 || phone.length > 24 || !/^[+()\d\s-]+$/.test(phone)) {
      return NextResponse.json(
        { error: "Please enter a valid WhatsApp phone number." },
        { status: 400 }
      );
    }
    if (campus.length < 2) {
      return NextResponse.json(
        { error: "Please enter your campus or university." },
        { status: 400 }
      );
    }
    if (motivation.length < 15) {
      return NextResponse.json(
        { error: "Please tell us briefly why you want to be a Jomvera Ambassador." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("ambassador_applications")
      .insert([
        {
          full_name: fullName,
          username,
          email,
          phone,
          campus,
          social_link: socialLink || null,
          motivation,
          status: "pending",
        },
      ])
      .select("id, full_name, username, status, created_at")
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to submit application right now." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Application submitted! 🎉",
        application: data,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to submit ambassador application.",
      },
      { status: 500 }
    );
  }
}
