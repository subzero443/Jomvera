import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { stickers: [], unauthenticated: true },
        { status: 200, headers: PRIVATE_HEADERS }
      );
    }

    const { data, error } = await supabase
      .from("user_stickers")
      .select("id, url, label, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to load stickers." },
        { status: 500, headers: PRIVATE_HEADERS }
      );
    }

    return NextResponse.json(
      { stickers: data || [] },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Unable to load stickers.",
      },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to save stickers to your Jomvera pack." },
        { status: 401, headers: PRIVATE_HEADERS }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      url?: string;
      label?: string;
    } | null;

    const url = String(body?.url || "").trim();
    const label = String(body?.label || "").trim().slice(0, 60);

    if (!url || !/^https?:\/\//i.test(url)) {
      return NextResponse.json(
        { error: "Valid sticker image URL is required." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const { data, error } = await supabase
      .from("user_stickers")
      .insert([
        {
          user_id: user.id,
          url,
          label: label || null,
        },
      ])
      .select("id, url, label, created_at")
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to save sticker." },
        { status: 500, headers: PRIVATE_HEADERS }
      );
    }

    return NextResponse.json(
      { success: true, sticker: data },
      { status: 201, headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Unable to save sticker.",
      },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_HEADERS }
      );
    }

    const id = request.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { error: "Sticker id is required." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const { error } = await supabase
      .from("user_stickers")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: error.message || "Unable to remove sticker." },
        { status: 500, headers: PRIVATE_HEADERS }
      );
    }

    return NextResponse.json({ success: true }, { headers: PRIVATE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Unable to remove sticker.",
      },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
