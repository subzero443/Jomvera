import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "@/lib/notifications/web-push-sender";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };

async function getMutualFollowState(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  peerId: string
) {
  const [myFollowRes, peerFollowRes] = await Promise.all([
    admin
      .from("follows")
      .select("status")
      .eq("follower_id", userId)
      .eq("following_id", peerId)
      .eq("status", "accepted")
      .maybeSingle(),
    admin
      .from("follows")
      .select("status")
      .eq("follower_id", peerId)
      .eq("following_id", userId)
      .eq("status", "accepted")
      .maybeSingle(),
  ]);

  const iFollowPeer = Boolean(myFollowRes.data);
  const peerFollowsMe = Boolean(peerFollowRes.data);
  return {
    iFollowPeer,
    peerFollowsMe,
    isMutualFollow: iFollowPeer && peerFollowsMe,
  };
}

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

    const admin = createAdminClient();
    const nowIso = new Date().toISOString();

    // Keep current user's active timestamp fresh for Online / Away presence
    void admin
      .from("profiles")
      .update({ updated_at: nowIso })
      .eq("id", user.id);

    const countOnly = request.nextUrl.searchParams.get("count") === "1";
    if (countOnly) {
      const { count } = await admin
        .from("direct_messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", user.id)
        .eq("is_read", false);
      return NextResponse.json(
        { unreadCount: count ?? 0 },
        { headers: NO_STORE_HEADERS }
      );
    }

    const withUsername = (request.nextUrl.searchParams.get("with") || "")
      .trim()
      .toLowerCase();

    // Inbox mode: return grouped mutual conversations + follow-back waiting threads
    if (!withUsername) {
      const [messagesRes, iFollowRes, followsMeRes] = await Promise.all([
        admin
          .from("direct_messages")
          .select(
            "id, sender_id, recipient_id, content, media_url, media_type, is_encrypted, is_read, created_at"
          )
          .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
          .order("created_at", { ascending: false })
          .limit(250),
        admin
          .from("follows")
          .select("following_id, created_at")
          .eq("follower_id", user.id)
          .eq("status", "accepted")
          .order("created_at", { ascending: false })
          .limit(100),
        admin
          .from("follows")
          .select("follower_id, created_at")
          .eq("following_id", user.id)
          .eq("status", "accepted")
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      const iFollowMap = new Map<string, string>();
      for (const row of iFollowRes.data || []) {
        iFollowMap.set(row.following_id, row.created_at);
      }

      const followsMeMap = new Map<string, string>();
      for (const row of followsMeRes.data || []) {
        followsMeMap.set(row.follower_id, row.created_at);
      }

      const conversationMap = new Map<
        string,
        {
          peerId: string;
          lastMessage: string;
          lastMessageRaw: string;
          lastMessageAt: string;
          fromMe: boolean;
          lastMessageIsRead: boolean;
          unreadCount: number;
          isEncrypted: boolean;
          hasMedia: boolean;
          mediaType: "image" | "video" | null;
        }
      >();

      for (const row of messagesRes.data || []) {
        const peerId =
          row.sender_id === user.id ? row.recipient_id : row.sender_id;
        const isMutual = iFollowMap.has(peerId) && followsMeMap.has(peerId);
        const isIncomingUnread =
          isMutual && row.recipient_id === user.id && !row.is_read;

        const existing = conversationMap.get(peerId);
        if (!existing) {
          const isEncrypted =
            Boolean(row.is_encrypted) ||
            (typeof row.content === "string" &&
              row.content.startsWith("enc:v1:"));
          const mediaType =
            row.media_type === "image" || row.media_type === "video"
              ? row.media_type
              : null;

          let previewText = "";
          if (!isMutual) {
            previewText = followsMeMap.has(peerId)
              ? "Waiting for you to follow back to unlock chat"
              : iFollowMap.has(peerId)
                ? "Waiting for them to follow back"
                : "Follow each other to chat";
          } else if (mediaType === "image") {
            previewText = "📷 Photo";
          } else if (mediaType === "video") {
            previewText = "🎥 Video";
          } else if (isEncrypted) {
            previewText = "New message";
          } else {
            previewText = row.content;
          }

          conversationMap.set(peerId, {
            peerId,
            lastMessage: previewText,
            lastMessageRaw: isMutual && !mediaType ? row.content : "",
            lastMessageAt: row.created_at,
            fromMe: row.sender_id === user.id,
            lastMessageIsRead: Boolean(row.is_read),
            unreadCount: isIncomingUnread ? 1 : 0,
            isEncrypted,
            hasMedia: Boolean(row.media_url),
            mediaType,
          });
        } else if (isIncomingUnread) {
          existing.unreadCount += 1;
        }
      }

      // Also surface mutual & one-way follow connections so users see waiting follow-backs
      const allFollowPeerIds = new Set<string>([
        ...iFollowMap.keys(),
        ...followsMeMap.keys(),
      ]);

      for (const peerId of allFollowPeerIds) {
        if (peerId === user.id || conversationMap.has(peerId)) continue;
        const iFollow = iFollowMap.has(peerId);
        const followsMe = followsMeMap.has(peerId);
        const isMutual = iFollow && followsMe;
        const latestFollowAt =
          followsMeMap.get(peerId) ||
          iFollowMap.get(peerId) ||
          new Date().toISOString();

        conversationMap.set(peerId, {
          peerId,
          lastMessage: isMutual
            ? "Tap to start chatting"
            : followsMe
              ? "Waiting for you to follow back to chat"
              : "Waiting for them to follow back",
          lastMessageRaw: "",
          lastMessageAt: latestFollowAt,
          fromMe: iFollow && !followsMe,
          lastMessageIsRead: false,
          unreadCount: 0,
          isEncrypted: isMutual,
          hasMedia: false,
          mediaType: null,
        });
      }

      const peerIds = Array.from(conversationMap.keys());
      if (peerIds.length === 0) {
        return NextResponse.json(
          { conversations: [], unreadTotal: 0 },
          { headers: NO_STORE_HEADERS }
        );
      }

      const { data: profiles } = await admin
        .from("profiles")
        .select(
          "id, handle, full_name, avatar_url, campus, is_verified, subscription_tier, role, updated_at"
        )
        .in("id", peerIds)
        .is("deleted_at", null);

      const profileById = new Map((profiles || []).map((p) => [p.id, p]));

      const conversations = Array.from(conversationMap.values())
        .map((conv) => {
          const peer = profileById.get(conv.peerId);
          if (!peer || !peer.handle) return null;
          const iFollowPeer = iFollowMap.has(conv.peerId);
          const peerFollowsMe = followsMeMap.has(conv.peerId);
          return {
            username: peer.handle,
            displayName: peer.full_name || `@${peer.handle}`,
            avatarUrl: peer.avatar_url || null,
            campus: peer.campus || "",
            isVerified: Boolean(peer.is_verified),
            isBusinessVerified:
              Boolean(peer.is_verified) &&
              (peer.subscription_tier === "BUSINESS" ||
                peer.role === "business"),
            lastMessage: conv.lastMessage,
            lastMessageRaw: conv.lastMessageRaw,
            lastMessageIsEncrypted: conv.isEncrypted,
            lastMessageAt: conv.lastMessageAt,
            fromMe: conv.fromMe,
            lastMessageIsRead: conv.lastMessageIsRead,
            lastActiveAt: peer.updated_at || conv.lastMessageAt,
            unreadCount: conv.unreadCount,
            iFollowPeer,
            peerFollowsMe,
            isMutualFollow: iFollowPeer && peerFollowsMe,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() -
            new Date(a.lastMessageAt).getTime()
        );

      const unreadTotal = conversations.reduce(
        (sum, conv) => sum + (conv.unreadCount || 0),
        0
      );
      return NextResponse.json(
        { conversations, unreadTotal },
        { headers: NO_STORE_HEADERS }
      );
    }

    if (!/^[a-z0-9_]{3,24}$/.test(withUsername)) {
      return NextResponse.json(
        { error: "A valid username is required." },
        { status: 400 }
      );
    }

    const { data: peer } = await admin
      .from("profiles")
      .select(
        "id, handle, full_name, avatar_url, campus, is_verified, subscription_tier, role, updated_at"
      )
      .eq("handle", withUsername)
      .is("deleted_at", null)
      .maybeSingle();

    if (!peer) {
      return NextResponse.json(
        {
          messages: [],
          peer: null,
          notFound: true,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const followState = await getMutualFollowState(admin, user.id, peer.id);

    const peerPayload = {
      username: peer.handle,
      displayName: peer.full_name || `@${peer.handle}`,
      avatarUrl: peer.avatar_url || null,
      campus: peer.campus || "",
      isVerified: Boolean(peer.is_verified),
      isBusinessVerified:
        Boolean(peer.is_verified) &&
        (peer.subscription_tier === "BUSINESS" || peer.role === "business"),
      lastActiveAt: peer.updated_at || null,
    };

    // Privacy & E2EE gate: never expose messages unless both users follow each other
    if (!followState.isMutualFollow) {
      return NextResponse.json(
        {
          peer: peerPayload,
          followState,
          locked: true,
          messages: [],
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const { data: rows, error } = await admin
      .from("direct_messages")
      .select(
        "id, sender_id, recipient_id, content, media_url, media_type, is_encrypted, is_read, created_at"
      )
      .or(
        `and(sender_id.eq.${user.id},recipient_id.eq.${peer.id}),and(sender_id.eq.${peer.id},recipient_id.eq.${user.id})`
      )
      .order("created_at", { ascending: true })
      .limit(250);

    if (error) {
      return NextResponse.json({
        messages: [],
        peer: peerPayload,
        followState,
        schemaPending: true,
      });
    }

    // Mark incoming messages from this peer as read
    await admin
      .from("direct_messages")
      .update({ is_read: true })
      .eq("sender_id", peer.id)
      .eq("recipient_id", user.id)
      .eq("is_read", false);

    return NextResponse.json(
      {
        peer: peerPayload,
        followState,
        locked: false,
        messages: (rows || []).map((row) => ({
          id: row.id,
          fromMe: row.sender_id === user.id,
          isRead: Boolean(row.is_read),
          content: row.content,
          mediaUrl: row.media_url || null,
          mediaType:
            row.media_type === "image" || row.media_type === "video"
              ? row.media_type
              : null,
          isEncrypted:
            Boolean(row.is_encrypted) ||
            (typeof row.content === "string" &&
              row.content.startsWith("enc:v1:")),
          createdAt: row.created_at,
        })),
      },
      { headers: NO_STORE_HEADERS }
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
    const mediaUrl =
      typeof body.mediaUrl === "string" && /^https?:\/\//i.test(body.mediaUrl.trim())
        ? body.mediaUrl.trim()
        : null;
    const mediaType =
      body.mediaType === "image" || body.mediaType === "video"
        ? body.mediaType
        : null;
    const isEncrypted =
      Boolean(body.isEncrypted) || content.startsWith("enc:v1:");

    if (!/^[a-z0-9_]{3,24}$/.test(toUsername)) {
      return NextResponse.json(
        { error: "Invalid recipient username." },
        { status: 400 }
      );
    }
    if (!content && !mediaUrl) {
      return NextResponse.json(
        { error: "Enter a message or attach a photo/video." },
        { status: 400 }
      );
    }
    if (content.length > 4000) {
      return NextResponse.json(
        { error: "Message is too long." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: recipient } = await admin
      .from("profiles")
      .select("id, handle")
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

    const followState = await getMutualFollowState(admin, user.id, recipient.id);
    if (!followState.isMutualFollow) {
      return NextResponse.json(
        {
          locked: true,
          followState,
          error: followState.iFollowPeer
            ? `Waiting for @${recipient.handle} to follow you back before encrypted chat unlocks.`
            : followState.peerFollowsMe
              ? `Follow @${recipient.handle} back to unlock end-to-end encrypted chat.`
              : `Follow @${recipient.handle} and wait for them to follow back to chat.`,
        },
        { status: 403 }
      );
    }

    const { data, error } = await admin
      .from("direct_messages")
      .insert([
        {
          sender_id: user.id,
          recipient_id: recipient.id,
          content: content || (mediaType === "video" ? "🎥 Video" : "📷 Photo"),
          media_url: mediaUrl,
          media_type: mediaUrl ? mediaType : null,
          is_encrypted: isEncrypted,
        },
      ])
      .select("id, content, media_url, media_type, is_encrypted, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    const { data: senderProfile } = await admin
      .from("profiles")
      .select("handle, full_name")
      .eq("id", user.id)
      .maybeSingle();
    const senderLabel = senderProfile?.handle
      ? `@${senderProfile.handle}`
      : senderProfile?.full_name || "Someone";

    void sendPushToUser(recipient.id, {
      title: "New Inbox Message on Jomvera",
      body: `${senderLabel} sent you a new encrypted message.`,
      url: "/messages",
      tag: `dm-${data.id}`,
      topic: "activity",
    });

    return NextResponse.json(
      {
        success: true,
        message: {
          id: data.id,
          fromMe: true,
          content: data.content,
          mediaUrl: data.media_url || null,
          mediaType:
            data.media_type === "image" || data.media_type === "video"
              ? data.media_type
              : null,
          isEncrypted: Boolean(data.is_encrypted),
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
