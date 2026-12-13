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
import { socialStore } from "@/lib/jomvera-store";
import {
  ArrowLeft,
  BadgeCheck,
  GraduationCap,
  Loader2,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Store,
  UserPlus,
  Flame,
  ShieldCheck,
  ArrowUpRight,
  Trash2,
} from "lucide-react";

const OFFICIAL_JOMVERA_CHAT_ID = "__jomvera_official__";

interface ConversationItem {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  campus?: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
  lastMessage: string;
  lastMessageAt: string;
  fromMe: boolean;
  unreadCount: number;
}

interface ActivePeerInfo {
  username: string;
  displayName: string;
  avatarUrl: string | null;
  campus?: string;
  isVerified: boolean;
  isBusinessVerified: boolean;
}

interface DirectMessage {
  id: string;
  fromMe: boolean;
  content: string;
  createdAt: string;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatInboxTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Now";
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function JomveraBrandAvatar({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-2xl border-2 border-[#FCBC0C] bg-[#FCBC0C] shadow-xs select-none ${
        size === "sm" ? "h-10 w-10" : "h-11 w-11"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icon.svg"
        alt="Jomvera logo"
        className="h-full w-full object-cover"
      />
    </div>
  );
}

function MessagesWorkspace() {
  const searchParams = useSearchParams();
  const initialWithParam = (searchParams.get("with") || "")
    .trim()
    .replace(/^@/, "")
    .toLowerCase();

  const [settings] = useState(() => socialStore.getSettings());
  const [viewerHandle, setViewerHandle] = useState(
    () => settings.currentUsername?.toLowerCase() || ""
  );
  const [viewerName, setViewerName] = useState(
    () => settings.displayName || "there"
  );

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [newChatInput, setNewChatInput] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);

  // Selected chat: "__jomvera_official__" | username | null (mobile inbox list)
  const [selectedChat, setSelectedChat] = useState<string | null>(() =>
    initialWithParam ? initialWithParam : OFFICIAL_JOMVERA_CHAT_ID
  );
  // On mobile, when arriving without `?with=`, show inbox list first so user sees Jomvera pinned #1
  const [mobileShowThread, setMobileShowThread] = useState(() =>
    Boolean(initialWithParam)
  );

  const [activePeer, setActivePeer] = useState<ActivePeerInfo | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState<string | null>(
    null
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [unauthenticated, setUnauthenticated] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const userScopedHref = useCallback(
    (section: string) =>
      viewerHandle && viewerHandle !== "member"
        ? `/${encodeURIComponent(viewerHandle)}/${section}`
        : `/${section}`,
    [viewerHandle]
  );

  // Refresh persistent inbox conversations from Supabase (used by background polling)
  const refreshInbox = useCallback(async () => {
    try {
      const inboxRes = await fetch("/api/messages", { cache: "no-store" });
      if (inboxRes.status === 401) {
        setUnauthenticated(true);
        return;
      }
      if (inboxRes.ok) {
        setUnauthenticated(false);
        const inboxJson: { conversations?: ConversationItem[] } =
          await inboxRes.json();
        if (Array.isArray(inboxJson.conversations)) {
          setConversations(inboxJson.conversations);
        }
      }
    } catch {
      // Keep current state quietly
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitialInbox = async () => {
      try {
        const [meRes, inboxRes] = await Promise.all([
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/messages", { cache: "no-store" }),
        ]);

        if (!active) return;

        if (meRes.ok) {
          const meJson: {
            profile?: { handle?: string; full_name?: string };
          } = await meRes.json();
          if (active && meJson.profile?.handle) {
            setViewerHandle(meJson.profile.handle.toLowerCase());
          }
          if (active && meJson.profile?.full_name) {
            setViewerName(meJson.profile.full_name);
          }
        }

        if (inboxRes.status === 401) {
          if (active) setUnauthenticated(true);
          return;
        }

        if (inboxRes.ok) {
          if (active) setUnauthenticated(false);
          const inboxJson: { conversations?: ConversationItem[] } =
            await inboxRes.json();
          if (active && Array.isArray(inboxJson.conversations)) {
            setConversations(inboxJson.conversations);
          }
        }
      } catch {
        // Keep current state quietly
      } finally {
        if (active) setInboxLoading(false);
      }
    };
    void loadInitialInbox();
    return () => {
      active = false;
    };
  }, []);

  // Load a specific user-to-user conversation thread from Supabase
  const refreshThread = useCallback(async (username: string) => {
    if (!username || username === OFFICIAL_JOMVERA_CHAT_ID) return;
    try {
      const res = await fetch(
        `/api/messages?with=${encodeURIComponent(username)}`,
        { cache: "no-store" }
      );
      if (res.status === 401) {
        setUnauthenticated(true);
        setErrorMsg("Sign in to view and send persistent direct messages.");
        return;
      }
      const data: {
        peer?: ActivePeerInfo | null;
        messages?: DirectMessage[];
        notFound?: boolean;
        error?: string;
      } = await res.json();

      if (!res.ok) return;

      if (data.notFound || !data.peer) {
        setActivePeer({
          username,
          displayName: `@${username}`,
          avatarUrl: null,
          isVerified: false,
          isBusinessVerified: false,
        });
        setMessages([]);
        setErrorMsg(`No active Jomvera user found with username @${username}.`);
        return;
      }

      setActivePeer(data.peer);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setConversations((prev) =>
        prev.map((c) =>
          c.username.toLowerCase() === username.toLowerCase()
            ? { ...c, unreadCount: 0 }
            : c
        )
      );
    } catch {
      // Ignore silent polling errors
    }
  }, []);

  // Load thread whenever selectedChat changes to a user
  useEffect(() => {
    if (!selectedChat || selectedChat === OFFICIAL_JOMVERA_CHAT_ID) return;
    let active = true;
    const fetchSelectedThread = async () => {
      try {
        const res = await fetch(
          `/api/messages?with=${encodeURIComponent(selectedChat)}`,
          { cache: "no-store" }
        );
        if (!active) return;
        if (res.status === 401) {
          setUnauthenticated(true);
          setErrorMsg("Sign in to view and send persistent direct messages.");
          return;
        }
        const data: {
          peer?: ActivePeerInfo | null;
          messages?: DirectMessage[];
          notFound?: boolean;
          error?: string;
        } = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Unable to load conversation.");
        }

        if (!active) return;

        if (data.notFound || !data.peer) {
          setActivePeer({
            username: selectedChat,
            displayName: `@${selectedChat}`,
            avatarUrl: null,
            isVerified: false,
            isBusinessVerified: false,
          });
          setMessages([]);
          setErrorMsg(
            `No active Jomvera user found with username @${selectedChat}.`
          );
          return;
        }

        setActivePeer(data.peer);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
        setConversations((prev) =>
          prev.map((c) =>
            c.username.toLowerCase() === selectedChat.toLowerCase()
              ? { ...c, unreadCount: 0 }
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
    void fetchSelectedThread();
    return () => {
      active = false;
    };
  }, [selectedChat]);

  // Auto-refresh active user conversation every 8s for near-realtime delivery
  useEffect(() => {
    if (!selectedChat || selectedChat === OFFICIAL_JOMVERA_CHAT_ID) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        void refreshThread(selectedChat);
        void refreshInbox();
      }
    }, 8000);
    return () => window.clearInterval(interval);
  }, [selectedChat, refreshThread, refreshInbox]);

  // Smooth scroll to latest message when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedChat]);

  const handleOpenChat = (target: string) => {
    setSelectedChat(target);
    setMobileShowThread(true);
    setErrorMsg("");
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

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !selectedChat ||
      selectedChat === OFFICIAL_JOMVERA_CHAT_ID ||
      !draft.trim() ||
      sending
    ) {
      return;
    }

    const content = draft.trim();
    setSending(true);
    setErrorMsg("");
    setDraft("");

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toUsername: selectedChat,
          content,
        }),
      });
      const data: { message?: DirectMessage; error?: string } =
        await res.json();

      if (!res.ok || !data.message) {
        setDraft(content);
        throw new Error(data.error || "Unable to send message.");
      }

      const savedMsg = data.message;
      setMessages((prev) => [...prev, savedMsg]);

      // Upsert this conversation at the top of the user chats list immediately
      setConversations((prev) => {
        const existing = prev.find(
          (c) => c.username.toLowerCase() === selectedChat.toLowerCase()
        );
        const updatedItem: ConversationItem = {
          username: activePeer?.username || selectedChat,
          displayName:
            activePeer?.displayName || existing?.displayName || `@${selectedChat}`,
          avatarUrl: activePeer?.avatarUrl ?? existing?.avatarUrl ?? null,
          campus: activePeer?.campus || existing?.campus,
          isVerified: activePeer?.isVerified ?? existing?.isVerified ?? false,
          isBusinessVerified:
            activePeer?.isBusinessVerified ??
            existing?.isBusinessVerified ??
            false,
          lastMessage: savedMsg.content,
          lastMessageAt: savedMsg.createdAt,
          fromMe: true,
          unreadCount: 0,
        };
        return [
          updatedItem,
          ...prev.filter(
            (c) => c.username.toLowerCase() !== selectedChat.toLowerCase()
          ),
        ];
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to send message."
      );
    } finally {
      setSending(false);
    }
  };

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

  return (
    <AppShell currentUsername={viewerHandle || settings.currentUsername}>
      <div className="mx-auto max-w-6xl px-0 py-0 sm:px-4 sm:py-5">
        <div className="flex h-[calc(100dvh-7.5rem)] min-h-[540px] overflow-hidden border-neutral-200 bg-white sm:h-[calc(100dvh-3.5rem)] sm:rounded-3xl sm:border sm:shadow-sm lg:h-[calc(100vh-2.5rem)]">
          {/* ===================== LEFT: CONVERSATIONS INBOX ===================== */}
          <aside
            className={`w-full flex-col border-r border-neutral-200 bg-white md:flex md:w-80 lg:w-96 ${
              mobileShowThread ? "hidden" : "flex"
            }`}
          >
            {/* Inbox Header */}
            <div className="border-b border-neutral-200 px-4 py-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h1 className="text-lg font-black tracking-tight text-neutral-950">
                    Inbox
                  </h1>
                  <p className="text-[11px] font-semibold text-neutral-500">
                    Saved securely across every login
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewChat((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>New Chat</span>
                </button>
              </div>

              {showNewChat && (
                <form
                  onSubmit={handleStartNewChat}
                  className="mt-3 flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-2"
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
                    Chat
                  </button>
                </form>
              )}

              {/* Search Inbox */}
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search inbox..."
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2 pl-9 pr-3 text-xs outline-none focus:border-neutral-950 focus:bg-white"
                />
              </div>
            </div>

            {/* Conversation Rows */}
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100">
              {/* PINNED FIRST CHAT: OFFICIAL JOMVERA WELCOME CHAT */}
              <button
                type="button"
                onClick={() => handleOpenChat(OFFICIAL_JOMVERA_CHAT_ID)}
                className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition cursor-pointer ${
                  isOfficialSelected
                    ? "bg-amber-50/90 border-l-4 border-l-[#FCBC0C]"
                    : "hover:bg-neutral-50"
                }`}
              >
                <JomveraBrandAvatar />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate text-sm font-black text-neutral-950">
                      <span>Jomvera</span>
                      <VerifiedTick className="h-4 w-4 shrink-0" />
                    </span>
                    <span className="shrink-0 rounded-full bg-neutral-950 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#FCBC0C]">
                      Official
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs font-semibold text-neutral-600">
                    Welcome to Jomvera! Explore all your benefits ✨
                  </p>
                </div>
              </button>

              {/* User-to-User Persistent Conversations */}
              {inboxLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs font-semibold text-neutral-400">
                  <Loader2 className="h-4 w-4 animate-spin text-[#E5A00D]" />
                  <span>Loading your chats...</span>
                </div>
              ) : unauthenticated ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-bold text-neutral-800">
                    Sign in to access your persistent chats
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Every conversation stays saved in your Jomvera account.
                  </p>
                  <Link
                    href="/login"
                    className="mt-3 inline-flex rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C]"
                  >
                    Sign In
                  </Link>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="px-5 py-8 text-center">
                  <MessageCircle className="mx-auto h-7 w-7 text-neutral-300" />
                  <p className="mt-2 text-xs font-extrabold text-neutral-700">
                    {searchQuery.trim()
                      ? "No matching chats"
                      : "Start chatting with campus friends"}
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Visit any user profile and tap Message, or click New Chat
                    above.
                  </p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const active =
                    selectedChat?.toLowerCase() === conv.username.toLowerCase();
                  return (
                    <button
                      key={conv.username}
                      type="button"
                      onClick={() => handleOpenChat(conv.username)}
                      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition cursor-pointer ${
                        active
                          ? "bg-amber-50/70 border-l-4 border-l-neutral-950"
                          : "hover:bg-neutral-50"
                      }`}
                    >
                      <UserAvatar
                        src={conv.avatarUrl}
                        name={conv.displayName}
                        handle={conv.username}
                        shape={conv.isBusinessVerified ? "business" : "circle"}
                        className="h-11 w-11 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1 truncate text-xs font-extrabold text-neutral-950 sm:text-sm">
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
                          <span className="shrink-0 text-[10px] font-semibold text-neutral-400">
                            {formatInboxTime(conv.lastMessageAt)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2">
                          <p className="truncate text-xs text-neutral-500">
                            {conv.fromMe ? "You: " : ""}
                            {conv.lastMessage}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] px-1.5 text-[10px] font-black text-neutral-950">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* ===================== RIGHT: ACTIVE CHAT STAGE ===================== */}
          <section
            className={`flex-1 flex-col bg-[#FAFAF8] ${
              mobileShowThread ? "flex" : "hidden md:flex"
            }`}
          >
            {isOfficialSelected ? (
              /* ---------- OFFICIAL JOMVERA WELCOME & BENEFITS CHAT ---------- */
              <>
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-950 px-4 py-3.5 text-white sm:px-6">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Back to messages list"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 md:hidden"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <JomveraBrandAvatar size="sm" />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-sm font-black text-white">
                          Jomvera
                        </h2>
                        <VerifiedTick className="h-4 w-4" />
                        <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[9px] font-black uppercase text-neutral-950">
                          Official
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-neutral-400">
                        Welcome Guide &amp; Platform Benefits
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
                  {/* Welcome Bubble 1 */}
                  <div className="max-w-xl rounded-3xl rounded-tl-md border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#C68400]">
                      <Sparkles className="h-3.5 w-3.5 text-[#FCBC0C]" />
                      <span>Welcome to Jomvera</span>
                    </div>
                    <p className="mt-2 text-sm font-extrabold text-neutral-950 sm:text-base">
                      Hey {viewerName}! Glad to have you on Jomvera 👋
                    </p>
                    <p className="mt-1.5 text-[13.5px] font-medium leading-relaxed tracking-[-0.01em] text-neutral-800 sm:text-sm">
                      Jomvera is a new generation social platform connecting
                      students, content creators, campus communities, local
                      businesses, and life-changing opportunities — all in one
                      place.
                    </p>
                  </div>

                  {/* Benefits Showcase Bubble */}
                  <div className="max-w-xl rounded-3xl rounded-tl-md border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
                    <p className="text-xs font-black uppercase tracking-wider text-neutral-950">
                      Here&apos;s everything you can unlock on Jomvera:
                    </p>

                    <div className="mt-3.5 space-y-3">
                      {[
                        {
                          icon: Flame,
                          title: "Campus Feed, Memes & Short Videos",
                          desc: "Share text posts, photos, carousels, and short videos. Follow friends and creators across FUTA, UNILAG, FUOYE, and beyond.",
                          href: userScopedHref("home"),
                          cta: "Open Feed",
                        },
                        {
                          icon: GraduationCap,
                          title: "Scholarships, Internships & Grants",
                          desc: "Discover fully funded scholarships, paid remote internships, fellowships, startup funding, and campus events.",
                          href: userScopedHref("opportunities"),
                          cta: "Explore Opps",
                        },
                        {
                          icon: Store,
                          title: "Discover Campus Businesses & Offers",
                          desc: "Find food spots, fashion designers, barbers, gadgets, hostels, and student discounts — or list your own Campus Business Profile (Basic ₦8,000/month or Premium ₦12,000/month).",
                          href: userScopedHref("discover"),
                          cta: "Discover",
                        },
                        {
                          icon: BadgeCheck,
                          title: "Become a Verified Creator (Yellow Badge)",
                          desc: "Subscribe to Jomvera Creator Pro (₦3,500/month) to get verified with the Yellow badge, grow more followers, and track Creator Studio analytics.",
                          href: "/subscriptions",
                          cta: "Get Verified",
                        },
                        {
                          icon: ShieldCheck,
                          title: "Persistent Direct Messaging",
                          desc: "Message any student, creator, or founder right from their profile. Your entire chat history stays saved even when you log out and sign back in.",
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

                  {/* Tip Bubble */}
                  <div className="max-w-lg rounded-2xl rounded-tl-md border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
                    Tip: Tap <strong>New Chat</strong> in your inbox or visit
                    any user&apos;s profile and click <strong>Message</strong>{" "}
                    to start a private conversation.
                  </div>
                </div>

                {/* Read-only Official Footer Bar */}
                <div className="border-t border-neutral-200 bg-white px-4 py-3 text-center text-[11px] font-semibold text-neutral-500">
                  Official Jomvera Welcome Channel · Select or start a user chat
                  to send messages
                </div>
              </>
            ) : selectedChat ? (
              /* ---------- USER-TO-USER PERSISTENT CHAT THREAD ---------- */
              <>
                <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Back to messages list"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50 md:hidden"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <Link
                      href={`/${encodeURIComponent(selectedChat)}/profile`}
                      className="flex min-w-0 items-center gap-3 group"
                    >
                      <UserAvatar
                        src={activePeer?.avatarUrl}
                        name={activePeer?.displayName || selectedChat}
                        handle={selectedChat}
                        shape={
                          activePeer?.isBusinessVerified ? "business" : "circle"
                        }
                        className="h-10 w-10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <h2 className="truncate text-sm font-black text-neutral-950 group-hover:underline">
                            {activePeer?.displayName || `@${selectedChat}`}
                          </h2>
                          {activePeer?.isVerified && (
                            <VerifiedTick
                              variant={
                                activePeer.isBusinessVerified
                                  ? "business"
                                  : "creator"
                              }
                              className="h-4 w-4 shrink-0"
                            />
                          )}
                        </div>
                        <p className="truncate text-[11px] font-semibold text-neutral-500">
                          @{selectedChat}
                          {activePeer?.campus ? ` · ${activePeer.campus}` : ""}
                        </p>
                      </div>
                    </Link>
                  </div>

                  <Link
                    href={`/${encodeURIComponent(selectedChat)}/profile`}
                    className="shrink-0 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-800 transition hover:border-neutral-950"
                  >
                    View Profile
                  </Link>
                </div>

                {/* Messages Stream */}
                <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
                  {errorMsg && (
                    <p
                      role="alert"
                      className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                    >
                      {errorMsg}
                    </p>
                  )}

                  {threadLoading ? (
                    <div className="flex flex-col items-center justify-center py-16 text-xs font-semibold text-neutral-500">
                      <Loader2 className="h-5 w-5 animate-spin text-[#E5A00D]" />
                      <span className="mt-2">Loading chat history...</span>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="mx-auto max-w-sm rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-2xs">
                      <UserAvatar
                        src={activePeer?.avatarUrl}
                        name={activePeer?.displayName || selectedChat}
                        handle={selectedChat}
                        className="mx-auto h-14 w-14"
                      />
                      <p className="mt-3 text-sm font-black text-neutral-950">
                        Say hi to {activePeer?.displayName || `@${selectedChat}`}
                      </p>
                      <p className="mt-1 text-xs text-neutral-500">
                        Messages you send here stay saved in your account even
                        after you log out and sign back in.
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex ${
                          msg.fromMe ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`group max-w-[82%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-2xs sm:max-w-[70%] sm:text-sm ${
                            msg.fromMe
                              ? "rounded-br-md bg-neutral-950 text-white"
                              : "rounded-bl-md border border-neutral-200 bg-white text-neutral-900"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                          <div
                            className={`mt-1 flex items-center gap-2 text-[10px] font-semibold ${
                              msg.fromMe
                                ? "justify-end text-[#FCBC0C]"
                                : "justify-between text-neutral-400"
                            }`}
                          >
                            <span>{formatMessageTime(msg.createdAt)}</span>
                            <button
                              type="button"
                              disabled={deletingMessageId === msg.id}
                              onClick={() => void handleDeleteMessage(msg.id)}
                              aria-label="Delete message"
                              title="Delete message"
                              className={`inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 transition disabled:opacity-40 ${
                                msg.fromMe
                                  ? "text-neutral-400 hover:bg-white/10 hover:text-rose-400"
                                  : "text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                              }`}
                            >
                              {deletingMessageId === msg.id ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Trash2 className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message Composer */}
                <form
                  onSubmit={(e) => void handleSendMessage(e)}
                  className="flex items-center gap-2 border-t border-neutral-200 bg-white px-3 py-3 sm:px-5"
                >
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    disabled={sending || unauthenticated}
                    placeholder={`Message @${selectedChat}...`}
                    maxLength={1000}
                    className="min-w-0 flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-4 py-2.5 text-xs text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending || unauthenticated}
                    aria-label="Send message"
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 text-xs font-black text-neutral-950 shadow-xs transition hover:bg-[#eab008] disabled:opacity-50 cursor-pointer"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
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
        <div className="flex min-h-screen items-center justify-center bg-[#FAFAF8]">
          <Loader2 className="h-6 w-6 animate-spin text-[#E5A00D]" />
        </div>
      }
    >
      <MessagesWorkspace />
    </Suspense>
  );
}
