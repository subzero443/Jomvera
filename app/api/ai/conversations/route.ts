import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { authenticated: false, conversations: [] },
        { headers: NO_STORE_HEADERS }
      );
    }

    const admin = createAdminClient();
    const convId = request.nextUrl.searchParams.get("id");

    if (convId) {
      const { data: msgs, error } = await admin
        .from("ai_messages")
        .select("id, role, content, intent, tool_calls, sources, draft_payload, attachment_label, created_at")
        .eq("conversation_id", convId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(80);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
      }
      return NextResponse.json({ authenticated: true, messages: msgs || [] }, { headers: NO_STORE_HEADERS });
    }

    const { data, error } = await admin
      .from("ai_conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(25);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500, headers: NO_STORE_HEADERS });
    }

    return NextResponse.json(
      { authenticated: true, conversations: data || [] },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to load conversations." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in to save conversations." }, { status: 401, headers: NO_STORE_HEADERS });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const admin = createAdminClient();
    let conversationId = typeof body.conversationId === "string" && /^[0-9a-f-]{36}$/i.test(body.conversationId)
      ? body.conversationId
      : "";
    const title = typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 80)
      : "New conversation";

    if (!conversationId) {
      const { data: created, error: cErr } = await admin
        .from("ai_conversations")
        .insert({ user_id: user.id, title })
        .select("id")
        .single();
      if (cErr) {
        return NextResponse.json({ error: cErr.message }, { status: 500, headers: NO_STORE_HEADERS });
      }
      conversationId = String(created.id);
    } else {
      await admin
        .from("ai_conversations")
        .update({ title, updated_at: new Date().toISOString() })
        .eq("id", conversationId)
        .eq("user_id", user.id);
    }

    if (Array.isArray(body.messages) && body.messages.length > 0) {
      const rows = body.messages
        .slice(0, 10)
        .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === "object")
        .map((m) => ({
          conversation_id: conversationId,
          user_id: user.id,
          role: m.role === "assistant" ? "assistant" : m.role === "tool" ? "tool" : "user",
          content: String(m.content || "").slice(0, 8000),
          intent: String(m.intent || "general").slice(0, 40),
          tool_calls: Array.isArray(m.toolCalls) ? m.toolCalls : [],
          sources: Array.isArray(m.sources) ? m.sources : [],
          draft_payload: m.draftPayload && typeof m.draftPayload === "object" ? m.draftPayload : null,
          attachment_label: m.attachmentLabel ? String(m.attachmentLabel).slice(0, 160) : null,
        }));
      if (rows.length > 0) {
        await admin.from("ai_messages").insert(rows);
      }
    }

    return NextResponse.json(
      { ok: true, conversationId },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to save conversation." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
    }

    const convId = request.nextUrl.searchParams.get("id");
    const admin = createAdminClient();
    if (convId && /^[0-9a-f-]{36}$/i.test(convId)) {
      await admin
        .from("ai_conversations")
        .delete()
        .eq("id", convId)
        .eq("user_id", user.id);
    } else if (request.nextUrl.searchParams.get("all") === "1") {
      await admin.from("ai_conversations").delete().eq("user_id", user.id);
    }

    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to delete conversation." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
