import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const countOnly = request.nextUrl.searchParams.get("count") === "1";
    if (countOnly) {
      const { count } = await supabase
        .from("direct_messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", user.id)
        .eq("is_read", false);
      return NextResponse.json(
        { unreadCount: count ?? 0 },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const withUsername = (request.nextUrl.searchParams.get("with") || "")
      .trim()
      .toLowerCase();

    // Inbox mode: return grouped conversations for the signed-in user
    if (!withUsername) {
      const { data: rows, error } = await supabase
        .from("direct_messages")
        .select("id, sender_id, recipient_id, content, is_read, created_at")
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
        .order("created_at", { ascending: false })
        .limit(200);

      if (error || !rows || rows.length === 0) {
        return NextResponse.json({ conversations: [] });
      }

      const conversationMap = new Map<
        string,
        {
          peerId: string;
          lastMessage: string;
          lastMessageAt: string;
          fromMe: boolean;
          unreadCount: number;
        }
      >();

      for (const row of rows) {
        const peerId =
          row.sender_id === user.id ? row.recipient_id : row.sender_id;
        const isIncomingUnread =
          row.recipient_id === user.id && !row.is_read;

        const existing = conversationMap.get(peerId);
        if (!existing) {
          conversationMap.set(peerId, {
            peerId,
            lastMessage: row.content,
            lastMessageAt: row.created_at,
            fromMe: row.sender_id === user.id,
            unreadCount: isIncomingUnread ? 1 : 0,
          });
        } else if (isIncomingUnread) {
          existing.unreadCount += 1;
        }
      }

      const peerIds = Array.from(conversationMap.keys());
      const { data: profiles } = await supabase
        .from("profiles")
        .select(
          "id, handle, full_name, avatar_url, is_verified, subscription_tier, role"
        )
        .in("id", peerIds)
        .is("deleted_at", null);

      const profileById = new Map(
        (profiles || []).map((p) => [p.id, p])
      );

      const conversations = Array.from(conversationMap.values())
        .map((conv) => {
          const peer = profileById.get(conv.peerId);
          if (!peer || !peer.handle) return null;
          return {
            username: peer.handle,
            displayName: peer.full_name || `@${peer.handle}`,
            avatarUrl: peer.avatar_url || null,
            isVerified: Boolean(peer.is_verified),
            isBusinessVerified:
              Boolean(peer.is_verified) &&
              (peer.subscription_tier === "BUSINESS" ||
                peer.role === "business"),
            lastMessage: conv.lastMessage,
            lastMessageAt: conv.lastMessageAt,
            fromMe: conv.fromMe,
            unreadCount: conv.unreadCount,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      const unreadTotal = conversations.reduce(
        (sum, conv) => sum + (conv.unreadCount || 0),
        0
      );
      return NextResponse.json(
        { conversations, unreadTotal },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!/^[a-z0-9_]{3,24}$/.test(withUsername)) {
      return NextResponse.json(
        { error: "A valid username is required." },
        { status: 400 }
      );
    }

    const { data: peer } = await supabase
      .from("profiles")
      .select(
        "id, handle, full_name, avatar_url, campus, is_verified, subscription_tier, role"
      )
      .eq("handle", withUsername)
      .is("deleted_at", null)
      .maybeSingle();

    if (!peer) {
      return NextResponse.json({
        messages: [],
        peer: null,
        notFound: true,
      });
    }

    const { data: rows, error } = await supabase
      .from("direct_messages")
      .select("id, sender_id, recipient_id, content, created_at")
      .or(
        `and(sender_id.eq.${user.id},recipient_id.eq.${peer.id}),and(sender_id.eq.${peer.id},recipient_id.eq.${user.id})`
      )
      .order("created_at", { ascending: true })
      .limit(200);

    if (error) {
      return NextResponse.json({ messages: [], peer: null, schemaPending: true });
    }

    // Mark incoming messages from this peer as read
    await supabase
      .from("direct_messages")
      .update({ is_read: true })
      .eq("sender_id", peer.id)
      .eq("recipient_id", user.id)
      .eq("is_read", false);

    return NextResponse.json(
      {
        peer: {
          username: peer.handle,
          displayName: peer.full_name || `@${peer.handle}`,
          avatarUrl: peer.avatar_url || null,
          campus: peer.campus || "",
          isVerified: Boolean(peer.is_verified),
          isBusinessVerified:
            Boolean(peer.is_verified) &&
            (peer.subscription_tier === "BUSINESS" || peer.role === "business"),
        },
        messages: (rows || []).map((row) => ({
          id: row.id,
          fromMe: row.sender_id === user.id,
          content: row.content,
          createdAt: row.created_at,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ messages: [], conversations: [] });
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
        { error: "Sign in to send a direct message." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const toUsername = String(body.toUsername || "").trim().toLowerCase();
    const content = String(body.content || "").trim();

    if (!/^[a-z0-9_]{3,24}$/.test(toUsername)) {
      return NextResponse.json(
        { error: "Invalid recipient username." },
        { status: 400 }
      );
    }
    if (!content || content.length > 1000) {
      return NextResponse.json(
        { error: "Message must be between 1 and 1000 characters." },
        { status: 400 }
      );
    }

    const { data: recipient } = await supabase
      .from("profiles")
      .select("id")
      .eq("handle", toUsername)
      .is("deleted_at", null)
      .maybeSingle();

    if (!recipient) {
      return NextResponse.json(
        { error: "Recipient profile not found." },
        { status: 404 }
      );
    }
    if (recipient.id === user.id) {
      return NextResponse.json(
        { error: "You cannot message your own profile." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("direct_messages")
      .insert([
        {
          sender_id: user.id,
          recipient_id: recipient.id,
          content,
        },
      ])
      .select("id, content, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        success: true,
        message: {
          id: data.id,
          fromMe: true,
          content: data.content,
          createdAt: data.created_at,
        },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to send message.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const messageId = (request.nextUrl.searchParams.get("id") || "").trim();
    if (!messageId) {
      return NextResponse.json(
        { error: "Message id is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const admin = createAdminClient();
    const { data: msg } = await admin
      .from("direct_messages")
      .select("id, sender_id, recipient_id")
      .eq("id", messageId)
      .maybeSingle();

    if (!msg) {
      return NextResponse.json(
        { error: "Message not found." },
        { status: 404 }
      );
    }

    if (msg.sender_id !== user.id && msg.recipient_id !== user.id) {
      return NextResponse.json(
        { error: "You can only delete messages in your own conversations." },
        { status: 403 }
      );
    }

    const { error: deleteError } = await admin
      .from("direct_messages")
      .delete()
      .eq("id", messageId);

    if (deleteError) {
      return NextResponse.json(
        { error: deleteError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      id: messageId,
      message: "Message deleted.",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to delete message.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
