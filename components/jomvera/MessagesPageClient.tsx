"use client";

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import UserAvatar from "@/components/jomvera/UserAvatar";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import CommentStickerPicker, {
  parseCommentStickers,
} from "@/components/jomvera/CommentStickerPicker";
import { socialStore } from "@/lib/jomvera-store";
import {
  decryptChatMessage,
  encryptChatMessage,
  importConversationAesKey,
} from "@/lib/crypto/e2ee-chat";
import {
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCheck,
  ChevronLeft,
  Clock,
  Film,
  Flame,
  GraduationCap,
  ImagePlus,
  Loader2,
  Lock,
  MessageCircle,
  RefreshCw,
  Reply,
  Search,
  ShieldCheck,
  Sparkles,
  Sticker,
  Store,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";

const OFFICIAL_JOMVERA_CHAT_ID = "__jomvera_official__";

const REPLY_PREFIX_REGEX = /^\[\[reply:([^:\]]+):([^\]]*)\]\]\n?/;

function parseChatReply(rawText: string): {
  replySender: string | null;
  replyPreview: string | null;
  body: string;
} {
  const match = (rawText || "").match(REPLY_PREFIX_REGEX);
  if (!match) {
    return { replySender: null, replyPreview: null, body: rawText || "" };
  }
  return {
    replySender: match[1] || null,
    replyPreview: match[2] || "",
    body: (rawText || "").slice(match[0].length),
  };
}

interface ConversationItem {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  campus?: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  lastMessage: string;
  lastMessageRaw?: string;
  lastMessageIsEncrypted?: boolean;
  lastMessageAt: string;
  fromMe: boolean;
  lastMessageIsRead?: boolean;
  lastActiveAt?: string | null;
  unreadCount: number;
  iFollowPeer?: boolean;
  peerFollowsMe?: boolean;
  isMutualFollow?: boolean;
}

interface FollowState {
  iFollowPeer: boolean;
  peerFollowsMe: boolean;
  isMutualFollow: boolean;
}

interface ChatMessageItem {
  id: string;
  fromMe: boolean;
  isRead?: boolean;
  content: string;
  decryptedContent?: string;
  mediaUrl?: string | null;
  mediaType?: "image" | "video" | null;
  isEncrypted?: boolean;
  createdAt: string;
}

interface PeerInfo {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  campus?: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  lastActiveAt?: string | null;
}

const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

function isPeerOnline(lastActiveAt?: string | null): boolean {
  if (!lastActiveAt) return false;
  const ts = new Date(lastActiveAt).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= ONLINE_THRESHOLD_MS;
}

function formatPresenceLabel(lastActiveAt?: string | null): string {
  if (!lastActiveAt) return "Offline";
  const ts = new Date(lastActiveAt).getTime();
  if (Number.isNaN(ts)) return "Offline";
  const diffMs = Math.max(0, Date.now() - ts);
  if (diffMs <= ONLINE_THRESHOLD_MS) return "Online";

  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `Active ${mins} min ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Active ${hours} hr ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return "Active yesterday";
  if (days < 7) return `Active ${days}d ago`;
  return `Active ${new Date(ts).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
  })}`;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-NG", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function getDateKey(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDateDivider(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isToday) return "Today";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function MessagesContent() {
  const searchParams = useSearchParams();
  const withParam = (searchParams.get("with") || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();

  const [settings] = useState(() => socialStore.getSettings());
  const [viewerHandle, setViewerHandle] = useState(
    () => settings.currentUsername
  );
  const [unauthenticated, setUnauthenticated] = useState(false);

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatInput, setNewChatInput] = useState("");

  // Selected chat: defaults to official Jomvera welcome chat unless ?with=username is provided
  const [selectedChat, setSelectedChat] = useState<string>(
    () => withParam || OFFICIAL_JOMVERA_CHAT_ID
  );
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(() =>
    Boolean(withParam)
  );

  const [activePeer, setActivePeer] = useState<PeerInfo | null>(null);
  const [followState, setFollowState] = useState<FollowState>({
    iFollowPeer: false,
    peerFollowsMe: false,
    isMutualFollow: false,
  });
  const [e2eeFingerprint, setE2eeFingerprint] = useState<string | null>(null);
  const conversationKeyRef = useRef<CryptoKey | null>(null);

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState("");

  // iPhone-style Photo / Video attachment state
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const [pendingStickerUrl, setPendingStickerUrl] = useState<string | null>(
    null
  );
  const [replyingTo, setReplyingTo] = useState<{
    id: string;
    senderLabel: string;
    previewText: string;
  } | null>(null);
  const [swipingMsgId, setSwipingMsgId] = useState<string | null>(null);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const swipeStartRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const [pendingMedia, setPendingMedia] = useState<{
    url: string;
    type: "image" | "video";
    name: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Sync authenticated viewer handle
  useEffect(() => {
    let active = true;
    const loadMe = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.status === 401) {
          if (active) setUnauthenticated(true);
          return;
        }
        if (!res.ok) return;
        const json: { profile?: { handle?: string } } = await res.json();
        const handle = json.profile?.handle?.trim().toLowerCase();
        if (active && handle) {
          setViewerHandle(handle);
        }
      } catch {
        // Ignore offline fallback
      }
    };
    void loadMe();
    return () => {
      active = false;
    };
  }, []);

  const decryptInboxPreviews = useCallback(
    async (items: ConversationItem[]): Promise<ConversationItem[]> => {
      return Promise.all(
        items.map(async (conv) => {
          if (
            !conv.isMutualFollow ||
            !conv.lastMessageRaw ||
            !conv.lastMessageRaw.startsWith("enc:v1:")
          ) {
            return conv;
          }
          try {
            const keyRes = await fetch(
              `/api/messages/key?with=${encodeURIComponent(conv.username)}`,
              { cache: "no-store" }
            );
            if (!keyRes.ok) return conv;
            const keyJson: { keyBase64?: string } = await keyRes.json();
            if (!keyJson.keyBase64) return conv;
            const aesKey = await importConversationAesKey(keyJson.keyBase64);
            const plain = await decryptChatMessage(conv.lastMessageRaw, aesKey);
            if (plain && !plain.startsWith("enc:v1:")) {
              return { ...conv, lastMessage: plain };
            }
            return conv;
          } catch {
            return conv;
          }
        })
      );
    },
    []
  );

  const refreshInbox = useCallback(async () => {
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (res.status === 401) {
        setUnauthenticated(true);
        setConversations([]);
        return;
      }
      if (!res.ok) return;
      const data: { conversations?: ConversationItem[] } = await res.json();
      const rawList = Array.isArray(data.conversations)
        ? data.conversations
        : [];
      setConversations(rawList);
      const decrypted = await decryptInboxPreviews(rawList);
      setConversations(decrypted);
    } catch {
      // Keep current list on transient failure
    }
  }, [decryptInboxPreviews]);

  useEffect(() => {
    let active = true;
    const initInbox = async () => {
      try {
        const res = await fetch("/api/messages", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401) {
          setUnauthenticated(true);
          setConversations([]);
          return;
        }
        if (!res.ok) return;
        const data: { conversations?: ConversationItem[] } = await res.json();
        const rawList = Array.isArray(data.conversations)
          ? data.conversations
          : [];
        if (active) {
          setConversations(rawList);
          const decrypted = await decryptInboxPreviews(rawList);
          if (active) setConversations(decrypted);
        }
      } catch {
        // Keep empty list gracefully
      } finally {
        if (active) setInboxLoading(false);
      }
    };
    void initInbox();
    return () => {
      active = false;
    };
  }, [decryptInboxPreviews]);

  const decryptThreadRows = useCallback(
    async (
      rawRows: ChatMessageItem[],
      aesKey: CryptoKey | null
    ): Promise<ChatMessageItem[]> => {
      return Promise.all(
        rawRows.map(async (item) => ({
          ...item,
          decryptedContent: await decryptChatMessage(item.content, aesKey),
        }))
      );
    },
    []
  );

  const loadPeerThreadAndKey = useCallback(
    async (username: string) => {
      const threadRes = await fetch(
        `/api/messages?with=${encodeURIComponent(username)}`,
        { cache: "no-store" }
      );
      if (threadRes.status === 401) {
        return { unauthenticated: true as const };
      }

      const data: {
        peer?: PeerInfo | null;
        messages?: ChatMessageItem[];
        followState?: FollowState;
        locked?: boolean;
        notFound?: boolean;
        error?: string;
      } = await threadRes.json();

      if (!threadRes.ok) {
        throw new Error(data.error || "Unable to load messages.");
      }

      if (data.notFound || !data.peer) {
        return { notFound: true as const };
      }

      const nextFollowState: FollowState = data.followState || {
        iFollowPeer: false,
        peerFollowsMe: false,
        isMutualFollow: false,
      };

      let aesKey: CryptoKey | null = null;
      let fingerprint: string | null = null;

      if (nextFollowState.isMutualFollow) {
        try {
          const keyRes = await fetch(
            `/api/messages/key?with=${encodeURIComponent(username)}`,
            { cache: "no-store" }
          );
          if (keyRes.ok) {
            const keyJson: { key?: string; fingerprint?: string } =
              await keyRes.json();
            if (keyJson.key) {
              aesKey = await importConversationAesKey(keyJson.key);
              fingerprint = keyJson.fingerprint || null;
            }
          }
        } catch {
          aesKey = null;
        }
      }

      const decrypted = nextFollowState.isMutualFollow
        ? await decryptThreadRows(
            Array.isArray(data.messages) ? data.messages : [],
            aesKey
          )
        : [];

      return {
        peer: data.peer,
        followState: nextFollowState,
        aesKey,
        fingerprint,
        messages: decrypted,
      };
    },
    [decryptThreadRows]
  );

  const refreshThread = useCallback(
    async (username: string) => {
      if (!username || username === OFFICIAL_JOMVERA_CHAT_ID) return;
      try {
        const res = await loadPeerThreadAndKey(username);
        if ("unauthenticated" in res && res.unauthenticated) {
          setUnauthenticated(true);
          return;
        }
        if ("notFound" in res && res.notFound) return;

        conversationKeyRef.current = res.aesKey;
        setE2eeFingerprint(res.fingerprint);
        setActivePeer(res.peer);
        setFollowState(res.followState);
        setMessages(res.messages);
        setConversations((prev) =>
          prev.map((c) =>
            c.username.toLowerCase() === username.toLowerCase()
              ? {
                  ...c,
                  unreadCount: 0,
                  iFollowPeer: res.followState.iFollowPeer,
                  peerFollowsMe: res.followState.peerFollowsMe,
                  isMutualFollow: res.followState.isMutualFollow,
                }
              : c
          )
        );
      } catch {
        // Keep current thread quietly during background poll
      }
    },
    [loadPeerThreadAndKey]
  );

  // Initial load whenever selectedChat changes
  useEffect(() => {
    if (!selectedChat || selectedChat === OFFICIAL_JOMVERA_CHAT_ID) {
      conversationKeyRef.current = null;
      return;
    }

    let active = true;
    const fetchSelected = async () => {
      try {
        const res = await loadPeerThreadAndKey(selectedChat);
        if (!active) return;

        if ("unauthenticated" in res && res.unauthenticated) {
          setUnauthenticated(true);
          setMessages([]);
          return;
        }
        if ("notFound" in res && res.notFound) {
          setActivePeer({
            username: selectedChat,
            displayName: `@${selectedChat}`,
            avatarUrl: null,
            isVerified: false,
            isBusinessVerified: false,
          });
          setFollowState({
            iFollowPeer: false,
            peerFollowsMe: false,
            isMutualFollow: false,
          });
          setMessages([]);
          setErrorMsg(
            `No active Jomvera user found with username @${selectedChat}.`
          );
          return;
        }

        conversationKeyRef.current = res.aesKey;
        setE2eeFingerprint(res.fingerprint);
        setActivePeer(res.peer);
        setFollowState(res.followState);
        setMessages(res.messages);
        setConversations((prev) =>
          prev.map((c) =>
            c.username.toLowerCase() === selectedChat.toLowerCase()
              ? {
                  ...c,
                  unreadCount: 0,
                  iFollowPeer: res.followState.iFollowPeer,
                  peerFollowsMe: res.followState.peerFollowsMe,
                  isMutualFollow: res.followState.isMutualFollow,
                }
              : c
          )
        );
      } catch (err: unknown) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "Unable to load messages."
          );
        }
      } finally {
        if (active) setThreadLoading(false);
      }
    };

    void fetchSelected();
    return () => {
      active = false;
    };
  }, [selectedChat, loadPeerThreadAndKey]);

  // Live Inbox list sync (works even on Jomvera official chat or inbox list) + instant tab-focus sync
  useEffect(() => {
    if (unauthenticated) return;

    const syncAll = () => {
      if (document.hidden) return;
      void refreshInbox();
      if (selectedChat && selectedChat !== OFFICIAL_JOMVERA_CHAT_ID) {
        void refreshThread(selectedChat);
      }
    };

    const threadInterval =
      selectedChat && selectedChat !== OFFICIAL_JOMVERA_CHAT_ID
        ? window.setInterval(() => {
            if (!document.hidden) {
              void refreshThread(selectedChat);
            }
          }, 3500)
        : null;

    const inboxInterval = window.setInterval(() => {
      if (!document.hidden) {
        void refreshInbox();
      }
    }, 8000);

    const handleVisibility = () => {
      if (!document.hidden) syncAll();
    };

    window.addEventListener("focus", syncAll);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (threadInterval) window.clearInterval(threadInterval);
      window.clearInterval(inboxInterval);
      window.removeEventListener("focus", syncAll);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [selectedChat, unauthenticated, refreshThread, refreshInbox]);

  // Smooth scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedChat, followState.isMutualFollow]);

  const handleOpenChat = (target: string) => {
    setSelectedChat(target);
    setMobileShowThread(true);
    setErrorMsg("");
    setPendingMedia(null);
    if (target !== OFFICIAL_JOMVERA_CHAT_ID) {
      setThreadLoading(true);
    }
  };

  const handleStartNewChat = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChatInput.trim().replace(/^@/, "").toLowerCase();
    if (!cleaned) return;
    if (cleaned === viewerHandle) {
      setErrorMsg("Enter another user's @username to start chatting.");
      return;
    }
    if (!/^[a-z0-9_]{3,24}$/.test(cleaned)) {
      setErrorMsg(
        "Usernames are 3–24 characters using letters, numbers, and underscores."
      );
      return;
    }
    setNewChatInput("");
    setShowNewChat(false);
    handleOpenChat(cleaned);
  };

  const handleFollowInChat = async () => {
    if (!selectedChat || selectedChat === OFFICIAL_JOMVERA_CHAT_ID || followBusy)
      return;
    setFollowBusy(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/follows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: selectedChat, enabled: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to follow user.");
      }

      // Immediately refresh thread & inbox (unlocks E2EE chat if mutual!)
      await refreshThread(selectedChat);
      await refreshInbox();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to follow user."
      );
    } finally {
      setFollowBusy(false);
    }
  };

  const handleChatMediaSelect = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !selectedChat || selectedChat === OFFICIAL_JOMVERA_CHAT_ID) {
      return;
    }

    setErrorMsg("");
    setUploadingMedia(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("toUsername", selectedChat);

      const res = await fetch("/api/messages/media", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.mediaUrl) {
        throw new Error(data.error || "Unable to upload photo or video.");
      }

      setPendingMedia({
        url: data.mediaUrl,
        type: data.mediaType === "video" ? "video" : "image",
        name: file.name,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to upload chat media."
      );
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (deletingMessageId) return;
    setDeletingMessageId(messageId);
    setErrorMsg("");
    try {
      const res = await fetch(
        `/api/messages?id=${encodeURIComponent(messageId)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Unable to delete message.");
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      void refreshInbox();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to delete message."
      );
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (
      !selectedChat ||
      selectedChat === OFFICIAL_JOMVERA_CHAT_ID ||
      !followState.isMutualFollow ||
      sending ||
      uploadingMedia
    ) {
      return;
    }

    const trimmedDraft = draft.trim();
    const stickerPart = pendingStickerUrl
      ? `[sticker:${pendingStickerUrl}]`
      : "";
    const contentCore = [trimmedDraft, stickerPart].filter(Boolean).join("\n");
    const safeReplySender = replyingTo?.senderLabel.replace(/[:\]]/g, "") || "";
    const safeReplyPreview =
      replyingTo?.previewText.replace(/[\]\r\n]/g, " ").slice(0, 90) || "";
    const replyHeader = replyingTo
      ? `[[reply:${safeReplySender}:${safeReplyPreview}]]\n`
      : "";
    const plainText = contentCore ? `${replyHeader}${contentCore}` : "";
    if (!plainText && !pendingMedia) return;

    const attachment = pendingMedia;
    const attachedSticker = pendingStickerUrl;
    const attachedReply = replyingTo;
    setSending(true);
    setErrorMsg("");
    setDraft("");
    setPendingMedia(null);
    setPendingStickerUrl(null);
    setStickerPickerOpen(false);
    setReplyingTo(null);

    try {
      const encrypted = plainText
        ? await encryptChatMessage(plainText, conversationKeyRef.current)
        : { content: "", isEncrypted: Boolean(conversationKeyRef.current) };

      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toUsername: selectedChat,
          content: encrypted.content,
          isEncrypted: encrypted.isEncrypted,
          mediaUrl: attachment?.url || null,
          mediaType: attachment?.type || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.message) {
        setDraft(trimmedDraft);
        if (attachedSticker) setPendingStickerUrl(attachedSticker);
        if (attachedReply) setReplyingTo(attachedReply);
        if (attachment) setPendingMedia(attachment);
        throw new Error(data.error || "Unable to send message.");
      }

      const savedMsg: ChatMessageItem = {
        ...data.message,
        decryptedContent:
          plainText ||
          (attachment?.type === "video" ? "🎥 Video" : "📷 Photo"),
      };

      setMessages((prev) => [...prev, savedMsg]);
      void refreshInbox();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  };

  const userScopedHref = (section: string) =>
    viewerHandle && viewerHandle !== "member"
      ? `/${encodeURIComponent(viewerHandle)}/${section}`
      : `/${section}`;

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.lastMessage.toLowerCase().includes(q)
    );
  }, [conversations, searchQuery]);

  const isOfficialSelected = selectedChat === OFFICIAL_JOMVERA_CHAT_ID;
  const canSend =
    followState.isMutualFollow &&
    (draft.trim().length > 0 ||
      Boolean(pendingMedia) ||
      Boolean(pendingStickerUrl)) &&
    !sending &&
    !uploadingMedia &&
    !unauthenticated;

  return (
    <AppShell currentUsername={viewerHandle || settings.currentUsername}>
      <div className="mx-auto max-w-6xl px-0 py-0 sm:px-4 sm:py-5">
        <div className="flex h-[calc(100dvh-7.5rem)] min-h-[540px] overflow-hidden border-neutral-200 bg-white sm:h-[calc(100dvh-3.5rem)] sm:rounded-[2rem] sm:border sm:shadow-sm lg:h-[calc(100vh-2.5rem)]">
          {/* ===================== LEFT: IPHONE-STYLE INBOX ===================== */}
          <aside
            className={`w-full flex-col border-r border-neutral-200/80 bg-white md:flex md:w-80 lg:w-[23rem] ${
              mobileShowThread ? "hidden" : "flex"
            }`}
          >
            {/* iOS Large Header */}
            <div className="border-b border-neutral-200/70 bg-white/95 px-4 pb-3 pt-4 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="text-2xl font-black tracking-[-0.03em] text-neutral-950">
                    Inbox
                  </h1>
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-neutral-500">
                    <Lock className="h-3 w-3 text-[#E5A00D]" />
                    <span>End-to-end encrypted chats</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewChat((prev) => !prev)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>New</span>
                </button>
              </div>

              {showNewChat && (
                <form
                  onSubmit={handleStartNewChat}
                  className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/75 p-2"
                >
                  <input
                    type="text"
                    value={newChatInput}
                    onChange={(e) => setNewChatInput(e.target.value)}
                    placeholder="Enter @username..."
                    className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-[#FCBC0C] px-3 py-1.5 text-xs font-black text-neutral-950 hover:bg-[#eab008] cursor-pointer"
                  >
                    Open
                  </button>
                </form>
              )}

              {/* iPhone Rounded Search Pill */}
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search"
                  className="w-full rounded-xl bg-neutral-100 py-2 pl-9 pr-3 text-[13px] font-medium text-neutral-950 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-[#FCBC0C]/60"
                />
              </div>
            </div>

            {/* Conversation List */}
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100">
              {/* PINNED #1: OFFICIAL JOMVERA WELCOME CHAT */}
              <button
                type="button"
                onClick={() => handleOpenChat(OFFICIAL_JOMVERA_CHAT_ID)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition cursor-pointer ${
                  isOfficialSelected ? "bg-amber-50/85" : "hover:bg-neutral-50"
                }`}
              >
                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-200 bg-neutral-950 p-1.5 shadow-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/icon.svg"
                    alt="Jomvera"
                    className="h-full w-full object-contain"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="flex min-w-0 items-center gap-1 truncate text-[14px] font-bold tracking-[-0.015em] text-neutral-950">
                      <span className="truncate">Jomvera</span>
                      <VerifiedTick
                        variant="creator"
                        className="h-3.5 w-3.5 shrink-0"
                      />
                    </span>
                    <span className="shrink-0 rounded-full bg-[#FCBC0C]/25 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#A36D00]">
                      Official
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-neutral-500">
                    Verified Scholarships. Live-Tracked. Tap to see how it works.
                  </p>
                </div>
              </button>

              {/* AUTH PROMPT IF LOGGED OUT */}
              {unauthenticated && (
                <div className="m-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center">
                  <p className="text-xs font-extrabold text-amber-950">
                    Sign in to view your encrypted Inbox
                  </p>
                  <p className="mt-1 text-[11px] text-amber-900">
                    Your encrypted conversations stay saved across logins.
                  </p>
                  <Link
                    href="/login?next=/messages"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-[11px] font-extrabold text-[#FCBC0C]"
                  >
                    <span>Sign in</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}

              {/* LOADING SKELETON */}
              {inboxLoading && !unauthenticated && (
                <div className="space-y-3 p-4">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="flex animate-pulse items-center gap-3"
                    >
                      <div className="h-12 w-12 rounded-full bg-neutral-100" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-28 rounded bg-neutral-100" />
                        <div className="h-2.5 w-44 rounded bg-neutral-100" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* DIRECT USER CONVERSATIONS + FOLLOW-BACK WAITING LIST */}
              {!inboxLoading &&
                !unauthenticated &&
                filteredConversations.map((conv) => {
                  const active =
                    selectedChat.toLowerCase() === conv.username.toLowerCase();
                  const waitingForMe =
                    Boolean(conv.peerFollowsMe) && !conv.iFollowPeer;
                  const waitingForThem =
                    Boolean(conv.iFollowPeer) && !conv.peerFollowsMe;

                  return (
                    <button
                      key={conv.username}
                      type="button"
                      onClick={() => handleOpenChat(conv.username)}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition cursor-pointer ${
                        active ? "bg-amber-50/75" : "hover:bg-neutral-50"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <UserAvatar
                          src={conv.avatarUrl}
                          name={conv.displayName}
                          handle={conv.username}
                          shape={
                            conv.isBusinessVerified ? "business" : "circle"
                          }
                          className="h-12 w-12"
                        />
                        {conv.unreadCount > 0 && (
                          <span className="absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-[#FCBC0C] ring-2 ring-white" />
                        )}
                        {/* Active Online / Away status dot */}
                        <span
                          title={formatPresenceLabel(conv.lastActiveAt)}
                          className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full ring-2 ring-white ${
                            isPeerOnline(conv.lastActiveAt)
                              ? "bg-emerald-500"
                              : "bg-neutral-300"
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1 truncate text-[14px] font-bold tracking-[-0.015em] text-neutral-950">
                            <span className="truncate">{conv.displayName}</span>
                            {conv.isVerified && (
                              <VerifiedTick
                                variant={
                                  conv.isBusinessVerified
                                    ? "business"
                                    : "creator"
                                }
                                className="h-3.5 w-3.5 shrink-0"
                              />
                            )}
                          </span>
                          <span
                            className={`shrink-0 text-[10.5px] font-semibold ${
                              isPeerOnline(conv.lastActiveAt)
                                ? "text-emerald-600"
                                : "text-neutral-400"
                            }`}
                          >
                            {isPeerOnline(conv.lastActiveAt)
                              ? "Online"
                              : formatPresenceLabel(conv.lastActiveAt).replace(
                                  "Active ",
                                  ""
                                )}
                          </span>
                        </div>

                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p
                            className={`flex min-w-0 items-center gap-1 truncate text-[12px] ${
                              conv.unreadCount > 0 || waitingForMe
                                ? "font-bold text-neutral-900"
                                : "text-neutral-500"
                            }`}
                          >
                            {conv.isMutualFollow && conv.fromMe && (
                              <span className="shrink-0">
                                {conv.lastMessageIsRead ||
                                isPeerOnline(conv.lastActiveAt) ? (
                                  <CheckCheck className="h-3.5 w-3.5 text-[#E5A00D]" />
                                ) : (
                                  <Check className="h-3.5 w-3.5 text-neutral-400" />
                                )}
                              </span>
                            )}
                            <span className="truncate">
                              {(() => {
                                const afterReply = parseChatReply(
                                  conv.lastMessage || ""
                                ).body;
                                const parsed = parseCommentStickers(afterReply);
                                if (parsed.stickerUrls.length === 0) {
                                  return afterReply || conv.lastMessage;
                                }
                                return parsed.text
                                  ? `${parsed.text} · Sticker`
                                  : "Sticker";
                              })()}
                            </span>
                          </p>
                          {waitingForMe ? (
                            <span className="shrink-0 rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[9px] font-black uppercase text-neutral-950">
                              Follow Back
                            </span>
                          ) : waitingForThem ? (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-neutral-100 px-2 py-0.5 text-[9px] font-bold text-neutral-600">
                              <Clock className="h-2.5 w-2.5" />
                              Waiting
                            </span>
                          ) : conv.unreadCount > 0 ? (
                            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] px-1.5 text-[10px] font-black text-neutral-950">
                              {conv.unreadCount}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  );
                })}

              {!inboxLoading &&
                !unauthenticated &&
                filteredConversations.length === 0 && (
                  <div className="px-5 py-8 text-center">
                    <MessageCircle className="mx-auto h-7 w-7 text-neutral-300" />
                    <p className="mt-2 text-xs font-bold text-neutral-700">
                      No direct chats yet
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Follow someone and wait for them to follow back to unlock
                      end-to-end encrypted messaging.
                    </p>
                  </div>
                )}
            </div>
          </aside>

          {/* ===================== RIGHT: IPHONE CHAT THREAD ===================== */}
          <section
            className={`min-w-0 flex-1 flex-col bg-[#F5F5F7] md:flex ${
              mobileShowThread ? "flex" : "hidden"
            }`}
          >
            {isOfficialSelected ? (
              /* ---------- OFFICIAL JOMVERA WELCOME & BENEFITS CHAT ---------- */
              <>
                <header className="flex items-center justify-between gap-3 border-b border-neutral-200/80 bg-white/90 px-4 py-3 backdrop-blur-xl sm:px-5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Back to inbox"
                      className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-1 text-xs font-bold text-[#C68400] hover:bg-neutral-100 md:hidden cursor-pointer"
                    >
                      <ChevronLeft className="h-5 w-5" />
                      <span>Inbox</span>
                    </button>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-200 bg-neutral-950 p-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/icon.svg"
                        alt="Jomvera"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h2 className="truncate text-sm font-black text-neutral-950">
                          Jomvera
                        </h2>
                        <VerifiedTick variant="creator" className="h-4 w-4" />
                      </div>
                      <p className="text-[11px] font-semibold text-emerald-600">
                        Official Platform Guide · Always here
                      </p>
                    </div>
                  </div>
                  <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-extrabold text-[#A36D00] sm:inline-flex">
                    Pinned Welcome Chat
                  </span>
                </header>

                <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
                  <div className="mx-auto w-fit rounded-full bg-white px-3.5 py-1 text-[10px] font-bold text-neutral-500 shadow-2xs">
                    Welcome to Jomvera
                  </div>

                  <div className="max-w-xl rounded-[22px] rounded-tl-md bg-white p-4 shadow-xs sm:p-5">
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#C68400]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Welcome to Jomvera!</span>
                    </p>
                    <h3 className="mt-1.5 text-lg font-black tracking-tight text-neutral-950">
                      Verified Scholarships. Live-Tracked.
                    </h3>
                    <p className="mt-2 text-[14px] font-normal leading-[1.55] tracking-[-0.01em] text-neutral-800">
                      Africa&apos;s AI opportunity pipeline —{" "}
                      <strong className="font-semibold text-neutral-950">
                        zero fake links, zero radio silence.
                      </strong>{" "}
                      Free for students — funded by scholarship bodies, tech
                      companies &amp; employers reaching verified talent.
                    </p>
                    <p className="mt-2 text-[13.5px] font-normal leading-[1.55] tracking-[-0.01em] text-neutral-700">
                      Match with verified Nigerian and global scholarships by
                      CGPA, WAEC &amp; IELTS/Duolingo, grade your A4 SOP with
                      Jomvera AI, and track real provider updates (Submitted →
                      Shortlisted → Awarded).
                    </p>
                  </div>

                  <div className="max-w-2xl rounded-[22px] rounded-tl-md bg-white p-4 shadow-xs sm:p-5">
                    <p className="text-xs font-black uppercase tracking-wider text-neutral-500">
                      Everything You Can Do on Jomvera
                    </p>
                    <div className="mt-3 space-y-3">
                      {[
                        {
                          icon: GraduationCap,
                          title: "Verified Scholarships & Live Tracker",
                          desc: "Match with verified Nigerian and global scholarships by CGPA, WAEC & IELTS/Duolingo, and track real provider updates (Submitted → Shortlisted → Awarded).",
                          href: userScopedHref("opportunities"),
                          cta: "Open Opportunities",
                        },
                        {
                          icon: Flame,
                          title: "Jomvera AI & A4 SOP Grader",
                          desc: "Grade your A4 SOP, draft CVs & essays from your real profile, check scam links, and share wins or study tips in Community.",
                          href: userScopedHref("home"),
                          cta: "Open Community",
                        },
                        {
                          icon: Store,
                          title: "Partner Offers, Events & Trusted Brands",
                          desc: "Free for students — funded by scholarship bodies, tech companies & employers reaching verified talent through partner campaigns and sponsored ads.",
                          href: userScopedHref("discover"),
                          cta: "Discover",
                        },
                        {
                          icon: BadgeCheck,
                          title: "Optional Jomvera Profile Premium (Yellow Badge)",
                          desc: "Subscribe to Jomvera Profile Premium (₦1,500/month) to unlock your Yellow Verified badge and full Studio analytics.",
                          href: "/subscriptions",
                          cta: "Get Verified",
                        },
                        {
                          icon: ShieldCheck,
                          title: "Mutual-Follow End-to-End Encrypted Inbox",
                          desc: "Follow someone and once they follow you back, your private encrypted chat unlocks with photo & video sharing.",
                          href: null,
                          cta: null,
                        },
                      ].map((benefit) => {
                        const Icon = benefit.icon;
                        return (
                          <div
                            key={benefit.title}
                            className="flex items-start gap-3 rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-3"
                          >
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#FCBC0C]">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13.5px] font-bold tracking-[-0.015em] text-neutral-950">
                                {benefit.title}
                              </p>
                              <p className="mt-1 text-[13px] font-medium leading-[1.55] tracking-[-0.008em] text-neutral-700">
                                {benefit.desc}
                              </p>
                              {benefit.href && benefit.cta && (
                                <Link
                                  href={benefit.href}
                                  className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#FCBC0C] px-3 py-1 text-[10px] font-black text-neutral-950 transition hover:bg-[#eab008]"
                                >
                                  <span>{benefit.cta}</span>
                                  <ArrowUpRight className="h-3 w-3" />
                                </Link>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-200/80 bg-white/95 px-4 py-3 text-center text-[11px] font-semibold text-neutral-500">
                  Official Jomvera Welcome Channel · Select a mutual connection
                  to start an encrypted chat
                </div>
              </>
            ) : selectedChat ? (
              /* ---------- IPHONE-STYLE E2EE DIRECT CHAT THREAD ---------- */
              <>
                {/* iOS Frosted Top Bar */}
                <header className="flex items-center justify-between gap-2 border-b border-neutral-200/80 bg-white/90 px-3 py-2.5 backdrop-blur-xl sm:px-5">
                  <div className="flex min-w-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Back to inbox"
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1 py-1 text-xs font-bold text-[#C68400] hover:bg-neutral-100 md:hidden cursor-pointer"
                    >
                      <ChevronLeft className="h-5 w-5" />
                      <span>Inbox</span>
                    </button>

                    <Link
                      href={`/${encodeURIComponent(selectedChat)}/profile`}
                      className="flex min-w-0 items-center gap-2.5"
                    >
                      <div className="relative shrink-0">
                        <UserAvatar
                          src={activePeer?.avatarUrl}
                          name={activePeer?.displayName || selectedChat}
                          handle={selectedChat}
                          shape={
                            activePeer?.isBusinessVerified ? "business" : "circle"
                          }
                          className="h-10 w-10"
                        />
                        <span
                          className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-white ${
                            isPeerOnline(activePeer?.lastActiveAt)
                              ? "bg-emerald-500"
                              : "bg-neutral-300"
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <h2 className="truncate text-[14px] font-bold tracking-[-0.015em] text-neutral-950">
                            {activePeer?.displayName || `@${selectedChat}`}
                          </h2>
                          {activePeer?.isVerified && (
                            <VerifiedTick
                              variant={
                                activePeer.isBusinessVerified
                                  ? "business"
                                  : "creator"
                              }
                              className="h-3.5 w-3.5 shrink-0"
                            />
                          )}
                        </div>
                        <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-neutral-500">
                          {followState.isMutualFollow ? (
                            isPeerOnline(activePeer?.lastActiveAt) ? (
                              <>
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                <span className="text-emerald-600">Online</span>
                              </>
                            ) : (
                              <span>
                                {formatPresenceLabel(activePeer?.lastActiveAt)}
                              </span>
                            )
                          ) : followState.peerFollowsMe ? (
                            <>
                              <Clock className="h-3 w-3 text-[#E5A00D]" />
                              <span className="text-[#A36D00]">
                                Waiting for you to follow back
                              </span>
                            </>
                          ) : followState.iFollowPeer ? (
                            <>
                              <Clock className="h-3 w-3 text-[#E5A00D]" />
                              <span>Waiting for follow back</span>
                            </>
                          ) : (
                            <span>@{selectedChat}</span>
                          )}
                        </p>
                      </div>
                    </Link>
                  </div>

                  <Link
                    href={`/${encodeURIComponent(selectedChat)}/profile`}
                    className="shrink-0 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-bold text-neutral-800 transition hover:border-neutral-950"
                  >
                    Profile
                  </Link>
                </header>

                {/* Chat Body */}
                <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#F6F6F2] px-3 py-4 sm:px-5">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800"
                    >
                      {errorMsg}
                    </div>
                  )}

                  {threadLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 text-xs font-semibold text-neutral-500">
                      <Loader2 className="h-5 w-5 animate-spin text-[#E5A00D]" />
                      <span className="mt-2">
                        Securing encrypted connection...
                      </span>
                    </div>
                  ) : !followState.isMutualFollow ? (
                    /* ---------- MUTUAL FOLLOW LOCK SCREEN ---------- */
                    <div className="mx-auto mt-6 max-w-md rounded-[28px] border border-neutral-200 bg-white p-6 text-center shadow-sm sm:p-7">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C] shadow-md">
                        <Lock className="h-6 w-6" />
                      </div>

                      <div className="mt-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#A36D00]">
                          <ShieldCheck className="h-3 w-3" />
                          <span>End-to-End Encrypted Privacy</span>
                        </span>
                      </div>

                      {followState.peerFollowsMe && !followState.iFollowPeer ? (
                        <>
                          <h3 className="mt-3 text-base font-black tracking-tight text-neutral-950">
                            {activePeer?.displayName || `@${selectedChat}`}{" "}
                            followed you and is waiting for you to follow back
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                            Messages remain private and hidden until both of you
                            follow each other. Tap{" "}
                            <strong>Follow Back</strong> to unlock end-to-end
                            encrypted chat and read messages.
                          </p>
                          <button
                            type="button"
                            disabled={followBusy || unauthenticated}
                            onClick={() => void handleFollowInChat()}
                            className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-5 py-3 text-xs font-black text-neutral-950 shadow-sm transition hover:bg-[#eab00a] disabled:opacity-60"
                          >
                            {followBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <UserCheck className="h-4 w-4" />
                            )}
                            <span>
                              {followBusy
                                ? "Following Back..."
                                : `Follow @${selectedChat} Back & Unlock Chat`}
                            </span>
                          </button>
                        </>
                      ) : followState.iFollowPeer &&
                        !followState.peerFollowsMe ? (
                        <>
                          <h3 className="mt-3 text-base font-black tracking-tight text-neutral-950">
                            Waiting for @{selectedChat} to follow you back
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                            You&apos;re following @{selectedChat}. Both of you
                            have been notified in <strong>Activity</strong>.
                            Once @{selectedChat} follows you back, end-to-end
                            encrypted messaging and photo/video sharing will
                            unlock automatically.
                          </p>
                          <button
                            type="button"
                            onClick={() => void refreshThread(selectedChat)}
                            className="mt-5 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-300 bg-[#FAFAF8] px-5 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:border-neutral-950"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Check Follow Status</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <h3 className="mt-3 text-base font-black tracking-tight text-neutral-950">
                            Follow each other to start encrypted chat
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                            You can only exchange and view messages with @
                            {selectedChat} once you follow them and they follow
                            you back.
                          </p>
                          <button
                            type="button"
                            disabled={followBusy || unauthenticated}
                            onClick={() => void handleFollowInChat()}
                            className="mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-5 py-3 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60"
                          >
                            {followBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <UserPlus className="h-4 w-4" />
                            )}
                            <span>
                              {followBusy
                                ? "Following..."
                                : `Follow @${selectedChat}`}
                            </span>
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    /* ---------- UNLOCKED E2EE IPHONE MESSAGE STREAM ---------- */
                    <>
                      {messages.length === 0 ? (
                        <div className="mx-auto mt-4 max-w-sm rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-2xs">
                          <UserAvatar
                            src={activePeer?.avatarUrl}
                            name={activePeer?.displayName || selectedChat}
                            handle={selectedChat}
                            className="mx-auto h-14 w-14"
                          />
                          <p className="mt-3 text-sm font-black text-neutral-950">
                            Say hi to{" "}
                            {activePeer?.displayName || `@${selectedChat}`}
                          </p>
                          <p className="mt-1 text-xs text-neutral-500">
                            You both follow each other. Send an encrypted text,
                            photo, or video below.
                          </p>
                        </div>
                      ) : (
                        messages.map((msg, idx) => {
                          const displayBody =
                            msg.decryptedContent ?? msg.content;
                          const {
                            replySender,
                            replyPreview,
                            body: rawAfterReply,
                          } = parseChatReply(displayBody || "");
                          const { text: bodyText, stickerUrls } =
                            parseCommentStickers(rawAfterReply);
                          const hideAutoLabel =
                            Boolean(msg.mediaUrl) &&
                            (bodyText === "📷 Photo" ||
                              bodyText === "🎥 Video");

                          const replySenderLabel = msg.fromMe
                            ? "You"
                            : activePeer?.displayName || `@${selectedChat}`;
                          const replySnippet =
                            bodyText ||
                            (stickerUrls.length > 0
                              ? "Sticker"
                              : msg.mediaType === "video"
                                ? "Video"
                                : msg.mediaUrl
                                  ? "Photo"
                                  : "Message");
                          const isSwipingThis = swipingMsgId === msg.id;

                          const currentDateKey = getDateKey(msg.createdAt);
                          const prevDateKey =
                            idx > 0 ? getDateKey(messages[idx - 1].createdAt) : "";
                          const showDateDivider =
                            Boolean(currentDateKey) &&
                            currentDateKey !== prevDateKey;
                          const isSeenOrOnline =
                            Boolean(msg.isRead) ||
                            isPeerOnline(activePeer?.lastActiveAt);

                          return (
                            <React.Fragment key={msg.id}>
                              {showDateDivider && (
                                <div className="flex justify-center py-2">
                                  <span className="rounded-full border border-neutral-200/80 bg-white/95 px-3 py-1 text-[10.5px] font-bold tracking-wide text-neutral-600 shadow-2xs">
                                    {formatDateDivider(msg.createdAt)}
                                  </span>
                                </div>
                              )}
                              <div
                                onTouchStart={(e) => {
                                  const t = e.touches[0];
                                  if (!t) return;
                                  swipeStartRef.current = {
                                    id: msg.id,
                                    x: t.clientX,
                                    y: t.clientY,
                                  };
                                }}
                                onTouchMove={(e) => {
                                  const start = swipeStartRef.current;
                                  const t = e.touches[0];
                                  if (!start || start.id !== msg.id || !t) return;
                                  const dx = t.clientX - start.x;
                                  const dy = Math.abs(t.clientY - start.y);
                                  if (dx > 8 && dy < 32) {
                                    setSwipingMsgId(msg.id);
                                    setSwipeOffsetX(Math.min(72, dx));
                                  }
                                }}
                                onTouchEnd={() => {
                                  if (
                                    swipingMsgId === msg.id &&
                                    swipeOffsetX >= 48
                                  ) {
                                    setReplyingTo({
                                      id: msg.id,
                                      senderLabel: replySenderLabel,
                                      previewText: replySnippet,
                                    });
                                  }
                                  swipeStartRef.current = null;
                                  setSwipingMsgId(null);
                                  setSwipeOffsetX(0);
                                }}
                                className={`group flex items-center gap-1.5 ${
                                  msg.fromMe ? "justify-end" : "justify-start"
                                }`}
                              >
                                {isSwipingThis && swipeOffsetX > 16 && (
                                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C]/25 text-neutral-900">
                                    <Reply className="h-3.5 w-3.5" />
                                  </span>
                                )}
                                {msg.fromMe && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReplyingTo({
                                        id: msg.id,
                                        senderLabel: replySenderLabel,
                                        previewText: replySnippet,
                                      })
                                    }
                                    aria-label="Reply to message"
                                    title="Reply"
                                    className="hidden h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-200/70 hover:text-neutral-900 group-hover:inline-flex"
                                  >
                                    <Reply className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                <div
                                  style={
                                    isSwipingThis
                                      ? {
                                          transform: `translateX(${swipeOffsetX}px)`,
                                          transition: "none",
                                        }
                                      : { transition: "transform 160ms ease" }
                                  }
                                  className={`max-w-[82%] overflow-hidden rounded-[22px] shadow-[0_2px_10px_rgba(10,10,13,0.06)] sm:max-w-[68%] ${
                                    msg.fromMe
                                      ? "rounded-br-[6px] bg-neutral-950 text-white"
                                      : "rounded-bl-[6px] border border-neutral-200/70 bg-white text-neutral-950"
                                  }`}
                                >
                                  {replySender && (
                                    <div
                                      className={`mx-2.5 mt-2 rounded-xl border-l-2 border-[#FCBC0C] px-2.5 py-1.5 text-[11px] ${
                                        msg.fromMe
                                          ? "bg-white/10 text-neutral-200"
                                          : "bg-neutral-100 text-neutral-700"
                                      }`}
                                    >
                                      <p className="font-extrabold text-[#FCBC0C]">
                                        {replySender}
                                      </p>
                                      <p className="truncate opacity-85">
                                        {replyPreview || "Message"}
                                      </p>
                                    </div>
                                  )}
                                  {msg.mediaUrl && msg.mediaType === "image" && (
                                    <a
                                      href={msg.mediaUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="block"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={msg.mediaUrl}
                                        alt="Shared chat photo"
                                        className="max-h-72 w-full object-cover"
                                      />
                                    </a>
                                  )}

                                  {msg.mediaUrl && msg.mediaType === "video" && (
                                    <div className="bg-black">
                                      <video
                                        src={msg.mediaUrl}
                                        controls
                                        playsInline
                                        className="max-h-72 w-full object-contain"
                                      />
                                    </div>
                                  )}

                                  <div className="px-3.5 py-2.5">
                                    {stickerUrls.length > 0 && (
                                      <div
                                        className={`flex flex-wrap gap-2 ${
                                          !hideAutoLabel && bodyText
                                            ? "mb-1.5"
                                            : ""
                                        }`}
                                      >
                                        {stickerUrls.map((stickerUrl) => (
                                          <a
                                            key={stickerUrl}
                                            href={stickerUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="block"
                                          >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                              src={stickerUrl}
                                              alt="Chat sticker"
                                              className="max-h-36 max-w-36 rounded-xl object-contain"
                                            />
                                          </a>
                                        ))}
                                      </div>
                                    )}
                                    {!hideAutoLabel && bodyText && (
                                      <p className="whitespace-pre-wrap break-words text-[14px] leading-[1.45] tracking-[-0.01em]">
                                        {bodyText}
                                      </p>
                                    )}
                                      <div className="mt-1 flex items-center justify-end gap-1 text-[10px] font-semibold text-neutral-400">
                                        <span>
                                          {formatMessageTime(msg.createdAt)}
                                        </span>
                                        {msg.fromMe &&
                                          (isSeenOrOnline ? (
                                            <CheckCheck
                                              aria-label="Seen or online"
                                              className="h-3.5 w-3.5 text-[#FCBC0C]"
                                            />
                                          ) : (
                                            <Check
                                              aria-label="Sent"
                                              className="h-3.5 w-3.5 text-neutral-400"
                                            />
                                          ))}
                                      </div>
                                    </div>
                                  </div>
                                  {!msg.fromMe && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setReplyingTo({
                                          id: msg.id,
                                          senderLabel: replySenderLabel,
                                          previewText: replySnippet,
                                        })
                                      }
                                      aria-label="Reply to message"
                                      title="Reply"
                                      className="hidden h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-neutral-200/70 hover:text-neutral-900 group-hover:inline-flex"
                                    >
                                      <Reply className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                            </React.Fragment>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </>
                  )}
                </div>

                {/* iPhone-Style Message Composer (Photo/Video Upload + Pill Input + Inside Enter/Send Arrow) */}
                {followState.isMutualFollow && (
                  <div className="border-t border-neutral-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-xl sm:px-4">
                    {/* Inline Pending Photo/Video Preview */}
                    {pendingMedia && (
                      <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          {pendingMedia.type === "image" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={pendingMedia.url}
                              alt="Attachment preview"
                              className="h-11 w-11 shrink-0 rounded-xl object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#FCBC0C]">
                              <Film className="h-5 w-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-neutral-950">
                              {pendingMedia.name}
                            </p>
                            <p className="text-[10px] font-semibold text-neutral-500">
                              Ready to send ({pendingMedia.type})
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPendingMedia(null)}
                          aria-label="Remove attachment"
                          className="cursor-pointer rounded-full bg-white p-1.5 text-neutral-600 hover:text-rose-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Replying-To Banner (triggered by swiping a chat message right) */}
                    {replyingTo && (
                      <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-300/80 bg-amber-50/85 px-3 py-2">
                        <div className="min-w-0 border-l-2 border-[#FCBC0C] pl-2.5">
                          <p className="text-[10.5px] font-black text-[#A36D00]">
                            Replying to {replyingTo.senderLabel}
                          </p>
                          <p className="truncate text-xs font-medium text-neutral-700">
                            {replyingTo.previewText}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(null)}
                          aria-label="Cancel reply"
                          className="inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-neutral-500 hover:text-neutral-900"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <CommentStickerPicker
                      compact
                      isOpen={stickerPickerOpen}
                      onClose={() => setStickerPickerOpen(false)}
                      onStickerUploaded={(url) => {
                        setPendingStickerUrl(url);
                      }}
                    />

                    {pendingStickerUrl && (
                      <div className="mb-2 inline-flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50/90 px-2.5 py-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pendingStickerUrl}
                          alt="Sticker preview"
                          className="h-10 w-10 rounded-lg object-contain"
                        />
                        <span className="text-[11px] font-extrabold text-neutral-900">
                          Sticker attached
                        </span>
                        <button
                          type="button"
                          onClick={() => setPendingStickerUrl(null)}
                          aria-label="Remove attached sticker"
                          className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-white text-neutral-500 transition hover:bg-neutral-200 hover:text-neutral-900"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    <input
                      ref={mediaInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
                      onChange={(e) => void handleChatMediaSelect(e)}
                      className="hidden"
                    />

                    <form
                      onSubmit={(e) => void handleSendMessage(e)}
                      className="flex items-center gap-2"
                    >
                      {/* Photo / Video Upload Button */}
                      <button
                        type="button"
                        disabled={uploadingMedia || sending || unauthenticated}
                        onClick={() => mediaInputRef.current?.click()}
                        aria-label="Upload photo or video"
                        title="Send photo or video"
                        className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#FACC15] bg-[#FEF08A] text-neutral-950 transition hover:bg-[#FDE047] active:scale-95 disabled:opacity-50"
                      >
                        {uploadingMedia ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <ImagePlus className="h-4 w-4" />
                        )}
                      </button>

                      {/* Gold Yellow Stickers Upload Button */}
                      <button
                        type="button"
                        disabled={sending || unauthenticated}
                        onClick={() => setStickerPickerOpen((prev) => !prev)}
                        aria-label="Upload sticker"
                        title="Send sticker (.WEBP / PNG / GIF)"
                        className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition active:scale-95 disabled:opacity-50 ${
                          stickerPickerOpen || pendingStickerUrl
                            ? "border-[#C98E00] bg-[#FCBC0C] text-neutral-950 ring-2 ring-[#FCBC0C]/40"
                            : "border-[#EAB308] bg-[#FCBC0C] text-neutral-950 hover:bg-[#e5aa06]"
                        }`}
                      >
                        <Sticker className="h-4 w-4" />
                      </button>

                      {/* iPhone Pill Input with Embedded Enter / Send Button Inside */}
                      <div className="relative flex min-w-0 flex-1 items-center rounded-full border border-neutral-300 bg-[#FAFAF8] py-1 pl-4 pr-1.5 transition focus-within:border-neutral-950 focus-within:bg-white">
                        <input
                          type="text"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleSendMessage();
                            }
                          }}
                          disabled={sending || unauthenticated}
                          placeholder="Write a message..."
                          maxLength={1000}
                          className="min-w-0 flex-1 bg-transparent py-1.5 pr-2 text-[14px] text-neutral-950 outline-none placeholder:text-neutral-400"
                        />
                        <button
                          type="submit"
                          disabled={!canSend}
                          aria-label="Send message"
                          title="Press Enter or tap to send"
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${
                            canSend
                              ? "cursor-pointer bg-[#FCBC0C] text-neutral-950 shadow-xs hover:bg-[#eab00a]"
                              : "cursor-not-allowed bg-neutral-200 text-neutral-400"
                          }`}
                        >
                          {sending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <ArrowUp className="h-4 w-4 stroke-[2.8]" />
                          )}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </>
            ) : null}
          </section>
        </div>
      </div>
    </AppShell>
  );
}

export default function MessagesPageClient() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="flex min-h-[60vh] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#E5A00D]" />
          </div>
        </AppShell>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
