"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ACADEMIC_LEVEL_OPTIONS,
  EXAMPLE_STUDENT_AI_PROFILE,
  FUNDING_PREFERENCE_OPTIONS,
  INTEREST_SUGGESTIONS,
  PILLAR_ONE_CATEGORIES,
  matchKnownProviderDomain,
  resolveOfficialSiteUrl,
  resolveOpportunityVisual,
  type AiOpportunityMatch,
  type ApplicationTrackStatus,
  type OpportunityVisual,
  type StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";
import {
  OpportunityAnswerBanner,
  OpportunityLogoTile,
} from "@/components/jomvera/OpportunityBrandVisual";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import FormattedAiMessage from "@/components/jomvera/FormattedAiMessage";
import {
  ShareScholarshipModal,
} from "@/components/jomvera/AiToolsModals";
import {
  exportDraftDocx,
  exportDraftPdf,
  type DraftDocPayload,
} from "@/lib/opportunities/export-draft-docs";
import { ScholarshipCompareModal } from "@/components/jomvera/ScholarshipCompareModal";
import { exportOpportunityChecklistPdf } from "@/lib/opportunities/export-checklist-pdf";
import type { OpportunityItem } from "@/lib/jomvera-data";
import { socialStore } from "@/lib/jomvera-store";
import {
  Sparkles,
  ShieldCheck,
  Bookmark,
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Loader2,
  Wand2,
  RotateCcw,
  GraduationCap,
  MapPin,
  MessageSquareText,
  Bell,
  BellRing,
  Briefcase,
  FileText,
  Target,
  Copy,
  Check,
  Download,
  Mail,
  Share2,
  Scale,
  Globe,
  PenLine,
  Paperclip,
  Plus,
  Trash2,
  Mic,
  MicOff,
  Brain,
  PanelLeft,
  SquarePen,
  ArrowUp,
  X,
  Compass,
  ClipboardList,
  FolderLock,
  UserCircle2,
  Crown,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";

type PanelDashboardTab =
  | "chat"
  | "discover"
  | "tracker"
  | "documents"
  | "profile"
  | "pricing";

interface JomveraAiOpportunityPanelProps {
  savedOppIds: string[];
  oppStatuses: Record<string, ApplicationTrackStatus>;
  onToggleSave: (id: string) => void;
  onUpdateStatus: (id: string, status: ApplicationTrackStatus) => void;
  onSelectOpportunity: (opp: OpportunityItem) => void;
  defaultOpen?: boolean;
  activeSection?: PanelDashboardTab;
  onSelectSection?: (section: PanelDashboardTab) => void;
  onOpenMockInterview?: () => void;
  aiPlanLabel?: string;
}

const STATUS_OPTIONS: Array<{
  value: ApplicationTrackStatus;
  label: string;
}> = [
  { value: "not_applied", label: "Not Started" },
  { value: "saved", label: "Saved" },
  { value: "in_progress", label: "In Progress" },
  { value: "applied", label: "Applied" },
];

const EMPTY_PROFILE: StudentAiProfile = {
  country: "",
  institution: "",
  academicLevel: "",
  course: "",
  cgpa: "",
  cgpaScale: "5.00",
  interests: "",
  preferredFunding: "",
};

function getScoreBadgeClasses(score: number): string {
  if (score >= 82) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
  }
  if (score >= 68) {
    return "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:border-amber-500/30";
  }
  return "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700";
}

function getScoreBarColor(score: number): string {
  if (score >= 82) return "bg-emerald-500";
  if (score >= 68) return "bg-[#FCBC0C]";
  return "bg-neutral-400";
}

type AssistantAnswer = {
  question: string;
  reply?: string;
  heading: string;
  bullets: string[];
  tip: string;
  opportunityTitle?: string | null;
  opportunityVisual?: OpportunityVisual | null;
  opportunitySponsor?: string | null;
  opportunityReward?: string | null;
  poweredBy?: "gemini" | "builtin";
  grounded?: boolean;
  sources?: Array<{ title: string; url: string }>;
  mediaCards?: Array<{
    slug?: string | null;
    title: string;
    sponsor: string;
    reward: string;
    deadline: string;
    location: string;
    officialUrl: string | null;
    photoUrl: string;
  }>;
  images?: Array<{
    title: string;
    imageUrl: string;
    pageUrl: string;
  }>;
};

type ChatIntent =
  | "cv"
  | "sop"
  | "referee"
  | "deadlines"
  | "careers"
  | "eligibility"
  | "abroad"
  | "scholarships"
  | "general";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp?: string;
  answer?: AssistantAnswer;
  intent?: ChatIntent;
  showMatchForm?: boolean;
  scholarships?: AiOpportunityMatch[];
  draftDoc?: DraftDocPayload;
  attachmentLabel?: string;
};

type SavedChatThread = {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
  chatHistory: Array<{ role: "user" | "assistant"; content: string }>;
};

const MAX_SAVED_THREADS = 20;
const MAX_MESSAGES_PER_THREAD = 40;

function getAiThreadsStorageKey(): string {
  if (typeof window === "undefined") return "jomvera_ai_threads_v1:guest";
  try {
    const rawUser = (socialStore.getSettings().currentUsername || "guest")
      .trim()
      .toLowerCase();
    const safeUser = rawUser.replace(/^@/, "").replace(/[^a-z0-9._-]/g, "_") || "guest";
    return `jomvera_ai_threads_v1:${safeUser}`;
  } catch {
    return "jomvera_ai_threads_v1:guest";
  }
}

function loadSavedThreads(storageKey: string): SavedChatThread[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (t): t is SavedChatThread =>
          Boolean(t) &&
          typeof t === "object" &&
          typeof (t as SavedChatThread).id === "string" &&
          Array.isArray((t as SavedChatThread).messages)
      )
      .slice(0, MAX_SAVED_THREADS);
  } catch {
    return [];
  }
}

function persistSavedThreads(storageKey: string, threads: SavedChatThread[]) {
  if (typeof window === "undefined") return;
  const compact = threads.slice(0, MAX_SAVED_THREADS).map((t) => ({
    ...t,
    messages: t.messages.slice(-MAX_MESSAGES_PER_THREAD).map((m) => ({
      ...m,
      scholarships: m.scholarships ? m.scholarships.slice(0, 4) : undefined,
    })),
    chatHistory: t.chatHistory.slice(-12),
  }));
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(compact));
  } catch {
    // Quota exceeded — trim down to the 5 newest threads and retry once
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(compact.slice(0, 5)));
    } catch {
      // Ignore storage errors
    }
  }
}

function createThreadId(): string {
  return `chat-${Date.now()}`;
}

function buildThreadTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user" && m.text.trim());
  if (!firstUser) return "New conversation";
  const cleaned = firstUser.text.trim().replace(/\s+/g, " ");
  return cleaned.length > 48 ? `${cleaned.slice(0, 45).trim()}...` : cleaned;
}

function formatThreadTime(iso: string): string {
  if (!iso || iso === "Just now") return "Just now";
  try {
    const parsed = new Date(iso).getTime();
    if (Number.isNaN(parsed)) return iso;
    const diffMs = Date.now() - parsed;
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(parsed).toLocaleDateString([], {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

function detectInlineDraftRequest(
  question: string
): { kind: "sop" | "referee_email"; targetTitle: string } | null {
  const raw = question.trim();
  const q = raw.toLowerCase();

  // Exclude informational questions ("how do I write...", "what is an SOP?", "tips for...")
  if (
    /^(how\s+(do|to|can|should)|what\s+(is|are|should)|why\s+|when\s+|tips?\s+|give\s+me\s+tips|explain\b)/i.test(
      raw
    )
  ) {
    return null;
  }

  const hasActionVerb =
    /\b(draft|write|generate|create|compose|prepare|make|help me write)\b/i.test(q);
  if (!hasActionVerb) return null;

  const isReferee =
    /\b(referee|recommendation|reference)\s*(request\s*)?(email|mail|letter|message)\b/i.test(
      q
    );
  const isSop =
    /\b(sop|statement of purpose|personal statement|motivation letter)\b/i.test(q);

  if (!isReferee && !isSop) return null;

  const kind: "sop" | "referee_email" = isReferee ? "referee_email" : "sop";
  const forMatch = raw.match(
    /\bfor\s+(?:the\s+|a\s+|my\s+)?([A-Za-z0-9&'().,:/+\-\s]{3,80}?)(?:\s+(?:please|pls|now|today|for me|in pdf|in word|in docx|as a4))?[.!?]*$/i
  );
  const extracted = forMatch?.[1]?.trim() || "";
  const isGeneric =
    !extracted ||
    /^(a\s+)?(scholarship|grant|application|me|myself|my application|this)$/i.test(
      extracted
    );

  return {
    kind,
    targetTitle: isGeneric ? "Scholarship Application" : extracted,
  };
}

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Just now";
  }
}

type ChatIcon = React.ComponentType<{ className?: string }>;

// Guided starter prompts shown in the Jomvera AI chat welcome screen
const CHAT_PROMPTS: Array<{
  id: string;
  label: string;
  hint: string;
  prompt: string;
  icon: ChatIcon;
}> = [
  {
    id: "cv",
    label: "Help me with my CV",
    hint: "Structure, wording & a free review",
    prompt: "Help me with my CV",
    icon: FileText,
  },
  {
    id: "sop",
    label: "Write my personal statement",
    hint: "SOP structure & a winning opening",
    prompt: "Help me write my personal statement (SOP) for a scholarship",
    icon: PenLine,
  },
  {
    id: "funded",
    label: "Find fully funded scholarships",
    hint: "Matched to my course & level",
    prompt: "Find fully funded scholarships for my course and level",
    icon: GraduationCap,
  },
  {
    id: "abroad",
    label: "Study abroad options",
    hint: "Masters & undergrad abroad",
    prompt: "What are my best study abroad scholarship options?",
    icon: Globe,
  },
  {
    id: "careers",
    label: "Internships & careers",
    hint: "Paid & remote roles for my course",
    prompt: "Recommend internships and career paths for my course",
    icon: Briefcase,
  },
  {
    id: "qualify",
    label: "Do I qualify?",
    hint: "Check my eligibility & CGPA fit",
    prompt: "Do I qualify? Analyse my eligibility for scholarships",
    icon: CheckCircle2,
  },
  {
    id: "referee",
    label: "Referee request email",
    hint: "Ask a lecturer for a recommendation",
    prompt: "Help me write a referee request email to my lecturer",
    icon: Mail,
  },
  {
    id: "deadlines",
    label: "Upcoming deadlines",
    hint: "What should I apply for first?",
    prompt: "Which scholarship deadlines are coming up soon?",
    icon: Clock,
  },
];

const SHOWCASE_MTN_MATCH: AiOpportunityMatch = {
  opportunity: {
    id: "mtn-foundation-science-tech",
    emoji: "🎓",
    title: "MTN Foundation Science & Technology Scholarship",
    shortTitle: "MTN Foundation Scholarship",
    pillar: "education",
    aiCategory: "scholarships",
    categoryLabel: "Local Scholarship",
    reward: "₦300,000 / academic session",
    location: "All Public Universities, Nigeria",
    sponsor: "MTN Foundation Nigeria",
    deadline: "Closes Soon · Annual Cohort",
    summary:
      "Annual merit scholarship supporting high-performing 300-level Nigerian undergraduates in public universities across science, technology, engineering, and related disciplines.",
    highlights: [
      "₦300,000 renewable annual tuition & study grant",
      "Access to employability workshops & leadership bootcamps",
      "Open to Federal & State university students (FUTA, UNILAG, OAU, UI & more)",
    ],
    eligibility: [
      "Nigerian citizen in 300 level at a public university",
      "Minimum 3.5 / 5.00 CGPA (First Class or Second Class Upper)",
      "Science, Technology, Engineering, or Environmental/Planning courses",
    ],
    tags: ["Nigeria", "300 level", "Grant", "Technology", "Scholarship"],
    sourceName: "MTN Nigeria Foundation",
    sourceUrl: "https://www.mtn.ng/foundation/scholarships/",
    verifiedSource: true,
    featured: true,
    minCgpa5: 3.5,
  },
  matchScore: 94,
  sourceType: "verified",
  eligibilityExplanation:
    "Your 4.2 / 5.00 CGPA exceeds the 3.50 minimum and Engineering qualifies under MTN Foundation STEM disciplines.",
  criteria: [
    {
      id: "cgpa",
      label: "Minimum CGPA",
      status: "match",
      detail: "4.20 / 5.00 meets the 3.50 minimum cutoff.",
      score: 20,
      maxScore: 20,
    },
  ],
};

function isConceptualQuestion(question: string): boolean {
  const q = question.toLowerCase().trim();
  const asksToListOrFind =
    /\b(available|list|show me|find|give me|open|active|current|latest|match|qualify|eligible|recommend|suggest|deadline|closing|apply|save|bookmark)\b/.test(
      q
    );
  if (asksToListOrFind) return false;
  return /^(what\s+(is|are|'s|does)|define\b|meaning\s+of\b|explain\b|difference\s+between\b|how\s+does\s+(a|an|the)?\s*\w+\s+work|types?\s+of\b|why\s+(do|should|are|is)\b|tell\s+me\s+what\b|can\s+you\s+(define|explain)\b)/.test(
    q
  );
}

function detectChatIntent(question: string): ChatIntent {
  const q = question.toLowerCase().trim();
  if (isConceptualQuestion(q)) return "general";
  if (/\b(cv|resume|résumé)\b/.test(q)) return "cv";
  if (/(personal statement|statement of purpose|\bsop\b|motivation letter|essay)/.test(q)) return "sop";
  if (/(referee|recommendation letter|reference letter|recommendation)/.test(q)) return "referee";
  if (/(deadline|due date|closing date)/.test(q)) return "deadlines";
  if (/(internship|career|\bjobs?\b|graduate role)/.test(q)) return "careers";
  if (/(qualify|eligib)/.test(q)) return "eligibility";
  if (/(abroad|study in|overseas|masters)/.test(q)) return "abroad";
  if (/(scholarship|grant|fellowship|funded|bursary)/.test(q)) return "scholarships";
  return "general";
}

function asksSpecificallyForListings(question: string): boolean {
  const q = question.toLowerCase().trim();
  if (isConceptualQuestion(q)) return false;
  return /\b(find|show|list|give me|available|open|active|latest|current|recommend|suggest|match|qualify|eligible|options?|opportunities|deadlines?|closing|where can i apply|which\s+\w+\s+(are|can|do))\b/.test(
    q
  );
}

export default function JomveraAiOpportunityPanel({
  savedOppIds,
  oppStatuses,
  onToggleSave,
  onUpdateStatus,
  onSelectOpportunity,
  activeSection = "chat",
  onSelectSection,
  onOpenMockInterview,
  aiPlanLabel,
}: JomveraAiOpportunityPanelProps) {
  // Start every Jomvera AI chat fresh — never pre-load saved profile settings into chat
  const [profile, setProfile] = useState<StudentAiProfile>(EMPTY_PROFILE);
  const [sessionProfileSubmitted, setSessionProfileSubmitted] = useState(false);
  const [greetingName, setGreetingName] = useState<string>(() => {
    const s = socialStore.getSettings();
    const rawUser = (s.currentUsername || "").trim();
    if (rawUser && rawUser.toLowerCase() !== "member") {
      return rawUser.startsWith("@") ? rawUser.slice(1) : rawUser;
    }
    const first = (s.displayName || "").trim().split(/\s+/)[0];
    return first || "there";
  });

  // Ensure greeting always shows the signed-in user's real username even on fresh browsers
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const handle = String(
          data.profile?.handle || data.user?.user_metadata?.handle || ""
        )
          .trim()
          .replace(/^@/, "");
        if (handle && handle.toLowerCase() !== "member") {
          setGreetingName(handle);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [matches, setMatches] = useState<AiOpportunityMatch[] | null>(null);
  const [meta, setMeta] = useState<{
    verifiedCount: number;
    aiRecommendedCount: number;
    topAverageScore: number;
    generatedAt: string;
    poweredBy?: "gemini" | "builtin";
    aiNote?: string;
  } | null>(null);
  const [sourceFilter, setSourceFilter] = useState<
    "all" | "verified" | "ai_recommendation" | "tracked"
  >("all");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Deadline Tracking & Reminders (persisted locally for every student)
  const [reminders, setReminders] = useState<
    Array<{
      id: string;
      title: string;
      deadline: string;
      url?: string;
      deadlineAt?: string | null;
    }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem("jomvera_deadline_reminders_v1");
      return raw
        ? (JSON.parse(raw) as Array<{
            id: string;
            title: string;
            deadline: string;
            url?: string;
            deadlineAt?: string | null;
          }>)
        : [];
    } catch {
      return [];
    }
  });
  const [showRemindersDrawer, setShowRemindersDrawer] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [autoHuntEnabled, setAutoHuntEnabled] = useState(false);
  const [autoHuntSaving, setAutoHuntSaving] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);

  // Sync saved AI profile & deadline reminders with Supabase when logged in
  useEffect(() => {
    let active = true;
    const syncState = async () => {
      try {
        const res = await fetch("/api/opportunities/ai-state", {
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => null)) as {
          authenticated?: boolean;
          cloudReady?: boolean;
          profile?: StudentAiProfile | null;
          autoHuntEnabled?: boolean;
          reminders?: Array<{
            id: string;
            title: string;
            deadline: string;
            sourceUrl?: string | null;
            deadlineAt?: string | null;
          }>;
        } | null;
        if (!active || !data?.authenticated || !data?.cloudReady) return;
        setCloudSynced(true);
        if (typeof data.autoHuntEnabled === "boolean") {
          setAutoHuntEnabled(data.autoHuntEnabled);
        }
        // Do not inject saved student_ai_profiles into new chat sessions;
        // the AI adapts purely from what the user shares in the conversation.
        if (Array.isArray(data.reminders) && data.reminders.length > 0) {
          const mapped = data.reminders.map((r) => ({
            id: r.id,
            title: r.title,
            deadline: r.deadline,
            url: r.sourceUrl || undefined,
            deadlineAt: r.deadlineAt || null,
          }));
          setReminders(mapped);
          try {
            window.localStorage.setItem(
              "jomvera_deadline_reminders_v1",
              JSON.stringify(mapped)
            );
          } catch {
            // Ignore storage errors
          }
        }
      } catch {
        // Stay on localStorage silently
      }
    };
    void syncState();
    return () => {
      active = false;
    };
  }, []);

  const handleToggleAutoHunt = async () => {
    const next = !autoHuntEnabled;
    if (!cloudSynced) {
      setShareToast("Sign in to enable proactive Auto-Hunt push alerts.");
      setTimeout(() => setShareToast(""), 3200);
      return;
    }
    setAutoHuntEnabled(next);
    setAutoHuntSaving(true);
    try {
      const res = await fetch("/api/opportunities/ai-state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profile,
          autoHuntEnabled: next,
          autoHuntMinScore: 80,
        }),
      });
      if (!res.ok) throw new Error("Unable to update Auto-Hunt.");
      setShareToast(
        next
          ? "Auto-Hunt ON! We'll push new 80%+ verified matches directly to you."
          : "Auto-Hunt paused."
      );
      setTimeout(() => setShareToast(""), 3200);
    } catch {
      setAutoHuntEnabled(!next);
      setShareToast("Unable to update Auto-Hunt right now.");
      setTimeout(() => setShareToast(""), 3200);
    } finally {
      setAutoHuntSaving(false);
    }
  };

  const toggleCompareId = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) {
        setShareToast("Compare up to 3 scholarships side-by-side at a time.");
        setTimeout(() => setShareToast(""), 2600);
        return prev;
      }
      return [...prev, id];
    });
  };

  const compareMatches = useMemo(() => {
    if (!matches || compareIds.length === 0) return [];
    return compareIds
      .map((id) => matches.find((m) => m.opportunity.id === id))
      .filter((m): m is AiOpportunityMatch => Boolean(m));
  }, [matches, compareIds]);

  const toggleDeadlineReminder = (opp: {
    id: string;
    title: string;
    deadline: string;
    sourceUrl?: string;
    sponsor?: string;
    deadlineAt?: string | null;
  }) => {
    const exists = reminders.some((r) => r.id === opp.id);
    setReminders((prev) => {
      const next = exists
        ? prev.filter((r) => r.id !== opp.id)
        : [
            {
              id: opp.id,
              title: opp.title,
              deadline: opp.deadline,
              url: opp.sourceUrl,
              deadlineAt: opp.deadlineAt || null,
            },
            ...prev,
          ];
      try {
        window.localStorage.setItem(
          "jomvera_deadline_reminders_v1",
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    if (cloudSynced) {
      if (exists) {
        void fetch(
          `/api/opportunities/ai-state?opportunityId=${encodeURIComponent(opp.id)}`,
          { method: "DELETE" }
        ).catch(() => {});
      } else {
        void fetch("/api/opportunities/ai-state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: opp.id,
            title: opp.title,
            sponsor: opp.sponsor || "",
            deadline: opp.deadline,
            deadlineAt: opp.deadlineAt || null,
            sourceUrl: opp.sourceUrl || null,
          }),
        }).catch(() => {});
      }
    }
  };

  // Inline Document Review & Export States (zero popup modals!)
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const [exportingKey, setExportingKey] = useState<string>("");
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [sharedMessageId, setSharedMessageId] = useState<string | null>(null);
  const [messageReactions, setMessageReactions] = useState<
    Record<string, "like" | "dislike">
  >(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem("jomvera_ai_reactions_v1");
      return raw ? (JSON.parse(raw) as Record<string, "like" | "dislike">) : {};
    } catch {
      return {};
    }
  });
  const [shareModalMatch, setShareModalMatch] =
    useState<AiOpportunityMatch | null>(null);
  const [sharedOppIds, setSharedOppIds] = useState<Record<string, boolean>>({});
  const [shareToast, setShareToast] = useState<string>("");
  const [streamStep, setStreamStep] = useState<string>("");
  const [streamingText, setStreamingText] = useState<string>("");
  // Saved per-account chat threads (localStorage — zero profile settings stored inside threads)
  const [threadsStorageKey] = useState<string>(() => getAiThreadsStorageKey());
  const [savedThreads, setSavedThreads] = useState<SavedChatThread[]>(() =>
    loadSavedThreads(getAiThreadsStorageKey())
  );
  const [cloudConvId, setCloudConvId] = useState<string | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);

  // Sync cross-device saved conversations from Postgres when signed in
  useEffect(() => {
    let active = true;
    fetch("/api/ai/conversations", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.authenticated || !Array.isArray(data.conversations)) return;
        const cloudThreads: SavedChatThread[] = data.conversations.map(
          (c: { id: string; title: string; updated_at: string }) => ({
            id: String(c.id),
            title: String(c.title || "Conversation"),
            updatedAt: String(c.updated_at || new Date().toISOString()),
            messages: [],
            chatHistory: [],
          })
        );
        if (cloudThreads.length > 0) {
          setSavedThreads((prev) => {
            const byId = new Map<string, SavedChatThread>();
            for (const p of prev) byId.set(p.id, p);
            for (const c of cloudThreads) {
              if (!byId.has(c.id)) byId.set(c.id, c);
            }
            return Array.from(byId.values())
              .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
              .slice(0, MAX_SAVED_THREADS);
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const syncTurnToCloud = (params: {
    userText: string;
    assistantText: string;
    intent?: string;
    sources?: Array<{ title: string; url: string }>;
    title: string;
  }) => {
    void fetch("/api/ai/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        conversationId: cloudConvId,
        title: params.title,
        messages: [
          { role: "user", content: params.userText, intent: params.intent || "general" },
          {
            role: "assistant",
            content: params.assistantText,
            intent: params.intent || "general",
            sources: params.sources || [],
          },
        ],
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.conversationId) {
          setCloudConvId(String(d.conversationId));
        }
      })
      .catch(() => {});
  };

  const handleToggleVoice = () => {
    if (voiceListening && speechRecRef.current) {
      speechRecRef.current.stop();
      setVoiceListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setAssistantError("Voice input isn't supported in this browser — try Chrome or Safari.");
      return;
    }
    setAssistantError("");
    const rec = new SpeechRec();
    rec.lang = "en-NG";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (evt) => {
      const spoken = evt.results?.[0]?.[0]?.transcript || "";
      if (spoken.trim()) {
        setAssistantQuestion((prev) => (prev.trim() ? `${prev.trim()} ${spoken.trim()}` : spoken.trim()));
      }
    };
    rec.onerror = () => {
      setVoiceListening(false);
    };
    rec.onend = () => {
      setVoiceListening(false);
      speechRecRef.current = null;
    };
    speechRecRef.current = rec;
    setVoiceListening(true);
    try {
      rec.start();
    } catch {
      setVoiceListening(false);
    }
  };
  const [activeThreadId, setActiveThreadId] = useState<string>("chat-initial");
  const [menuOpen, setMenuOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [chatHistory, setChatHistory] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);

  // Interactive Ask Vera Assistant
  const [assistantQuestion, setAssistantQuestion] = useState("");
  const [assistantTargetOppId, setAssistantTargetOppId] = useState<string>("");
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chatThreadRef = useRef<HTMLDivElement | null>(null);

  // Auto-resize multi-line Claude-style composer textarea smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [assistantQuestion]);

  // Derive live thread list purely with useMemo; effect only persists to localStorage
  const displayThreads = useMemo<SavedChatThread[]>(() => {
    if (messages.length === 0) return savedThreads;
    const current: SavedChatThread = {
      id: activeThreadId,
      title: buildThreadTitle(messages),
      updatedAt:
        messages[messages.length - 1]?.timestamp &&
        savedThreads.find((t) => t.id === activeThreadId)?.messages.length ===
          messages.length
          ? savedThreads.find((t) => t.id === activeThreadId)!.updatedAt
          : "Just now",
      messages: messages.slice(-MAX_MESSAGES_PER_THREAD),
      chatHistory: chatHistory.slice(-12),
    };
    return [current, ...savedThreads.filter((t) => t.id !== activeThreadId)].slice(
      0,
      MAX_SAVED_THREADS
    );
  }, [messages, chatHistory, activeThreadId, savedThreads]);

  useEffect(() => {
    if (messages.length === 0) return;
    const nowIso = new Date().toISOString();
    const toPersist = displayThreads.map((t) =>
      t.id === activeThreadId ? { ...t, updatedAt: nowIso } : t
    );
    persistSavedThreads(threadsStorageKey, toPersist);
  }, [messages, chatHistory, activeThreadId, displayThreads, threadsStorageKey]);

  // Keep the newest chat message in view (scrolls the thread, not the page)
  useEffect(() => {
    const el = chatThreadRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: streamingText ? "auto" : "smooth" });
  }, [messages.length, assistantLoading, streamingText]);

  const toggleInterestChip = (interest: string) => {
    setProfile((prev) => {
      const current = prev.interests
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const exists = current.some(
        (item) => item.toLowerCase() === interest.toLowerCase()
      );
      const next = exists
        ? current.filter(
            (item) => item.toLowerCase() !== interest.toLowerCase()
          )
        : [...current, interest];
      return { ...prev, interests: next.join(", ") };
    });
  };

  const openInlineMatchForm = () => {
    setError("");
    setMessages((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}`,
        role: "assistant",
        text: "Share a few quick details below and I'll match verified scholarships, grants & fellowships tailored to you:",
        intent: "scholarships",
        showMatchForm: true,
      },
    ]);
    document
      .getElementById("jomvera-ai-assistant")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleLoadExample = () => {
    setProfile(EXAMPLE_STUDENT_AI_PROFILE);
    setError("");
    void runMatch(undefined, EXAMPLE_STUDENT_AI_PROFILE, true);
  };

  const handleReset = () => {
    setProfile(EMPTY_PROFILE);
    setSessionProfileSubmitted(false);
    setMatches(null);
    setMeta(null);
    setError("");
    socialStore.saveAiOppProfile(EMPTY_PROFILE);
  };

  const fetchMatchingOpportunities = async (
    activeProfile: StudentAiProfile
  ): Promise<{
    nextMatches: AiOpportunityMatch[];
    nextMeta: {
      verifiedCount: number;
      aiRecommendedCount: number;
      topAverageScore: number;
      generatedAt: string;
      poweredBy: "gemini" | "builtin";
      aiNote: string;
    };
  }> => {
    const safeProfile: StudentAiProfile = {
      ...activeProfile,
      country: activeProfile.country.trim() || "Nigeria",
    };
    const res = await fetch("/api/opportunities/ai-match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(safeProfile),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Unable to generate AI matches.");
    }
    const nextMatches = Array.isArray(data.matches)
      ? (data.matches as AiOpportunityMatch[])
      : [];
    const nextMeta = {
      verifiedCount: Number(data.verifiedCount || 0),
      aiRecommendedCount: Number(data.aiRecommendedCount || 0),
      topAverageScore: Number(data.topAverageScore || 0),
      generatedAt: data.generatedAt || new Date().toISOString(),
      poweredBy: (data.poweredBy === "gemini" ? "gemini" : "builtin") as
        | "gemini"
        | "builtin",
      aiNote: typeof data.aiNote === "string" ? data.aiNote : "",
    };
    setMatches(nextMatches);
    setMeta(nextMeta);
    if (nextMatches[0]?.opportunity?.id) {
      setExpandedIds({ [nextMatches[0].opportunity.id]: true });
    }
    setSourceFilter("all");
    return { nextMatches, nextMeta };
  };

  const runMatch = async (
    e?: React.FormEvent,
    override?: StudentAiProfile,
    postToChat = true
  ) => {
    if (e) e.preventDefault();
    const activeProfile = override || profile;
    if (!activeProfile.country.trim()) {
      setError("Please enter your country.");
      return;
    }

    setError("");
    setLoading(true);
    setSessionProfileSubmitted(true);
    socialStore.saveAiOppProfile(activeProfile);
    if (cloudSynced) {
      void fetch("/api/opportunities/ai-state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(activeProfile),
      }).catch(() => {});
    }

    if (postToChat) {
      const summaryParts = [
        activeProfile.course || "All courses",
        activeProfile.academicLevel,
        activeProfile.cgpa
          ? `${activeProfile.cgpa}/${activeProfile.cgpaScale}`
          : "",
        activeProfile.country,
      ].filter(Boolean);
      setMessages((prev) => [
        ...prev,
        {
          id: `u-m-${Date.now()}`,
          role: "user",
          text: `Find scholarships matching my profile: ${summaryParts.join(" · ")}`,
        },
      ]);
      document
        .getElementById("jomvera-ai-assistant")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    try {
      const { nextMatches, nextMeta } =
        await fetchMatchingOpportunities(activeProfile);
      if (postToChat) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-m-${Date.now()}`,
            role: "assistant",
            text:
              nextMatches.length > 0
                ? `Found ${nextMatches.length} matched opportunities (${nextMeta.verifiedCount} independently verified). Here are your top matches with logos, deadlines & eligibility:`
                : "I couldn't find exact matches for those details yet. Try broadening your course or interests below.",
            intent: "scholarships",
            scholarships: nextMatches.slice(0, 6),
            showMatchForm: nextMatches.length === 0,
          },
        ]);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to analyze your profile right now."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeAssistantMatch = useMemo(() => {
    if (!matches || matches.length === 0) return null;
    if (assistantTargetOppId) {
      return (
        matches.find((m) => m.opportunity.id === assistantTargetOppId) ||
        matches[0]
      );
    }
    return matches[0];
  }, [matches, assistantTargetOppId]);

  const askJomveraAi = async (
    questionOverride?: string,
    targetMatchOverride?: AiOpportunityMatch | null
  ) => {
    const q = (questionOverride ?? assistantQuestion).trim();
    if (!q) {
      setAssistantError(
        "Ask Jomvera AI anything — scholarships, coding, studying, CVs, SOPs, or ideas."
      );
      return;
    }

    // Free-text SOP / Referee Email requests trigger inline drafting with PDF & Word export directly in chat
    const inlineDraftReq = detectInlineDraftRequest(q);
    if (inlineDraftReq) {
      setAssistantQuestion("");
      const chosenOpp = targetMatchOverride?.opportunity;
      await handleDraftInlineInChat(
        {
          opportunity: {
            title: chosenOpp?.title || inlineDraftReq.targetTitle,
            sponsor: chosenOpp?.sponsor || inlineDraftReq.targetTitle,
            reward: chosenOpp?.reward || "Scholarship / Grant",
            deadline: chosenOpp?.deadline || "",
          },
        },
        inlineDraftReq.kind,
        q
      );
      return;
    }

    const target = targetMatchOverride ?? activeAssistantMatch;
    if (targetMatchOverride) setAssistantTargetOppId(targetMatchOverride.opportunity.id);

    if (activeThreadId === "chat-initial") {
      setActiveThreadId(createThreadId());
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        text: q,
        timestamp: formatNowTime(),
      },
    ]);
    setAssistantQuestion("");
    setAssistantError("");
    setAssistantLoading(true);
    setStreamingText("");
    const intent = detectChatIntent(q);
    const wantsScholarshipCards =
      asksSpecificallyForListings(q) &&
      (intent === "scholarships" ||
        intent === "eligibility" ||
        intent === "abroad" ||
        intent === "deadlines" ||
        intent === "careers");
    setStreamStep(
      wantsScholarshipCards
        ? "Checking verified scholarships..."
        : "Jomvera AI is typing..."
    );
    const activeSessionProfile = sessionProfileSubmitted ? profile : null;
    const profileIncomplete =
      !activeSessionProfile?.course.trim() ||
      !activeSessionProfile?.cgpa.trim();
    const matchPromise = wantsScholarshipCards
      ? fetchMatchingOpportunities(activeSessionProfile || EMPTY_PROFILE).catch(
          () => null
        )
      : Promise.resolve(null);
    const explicitOpportunity = targetMatchOverride || null;
    try {
      const res = await fetch("/api/opportunities/ai-assistant?stream=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          profile: activeSessionProfile,
          history: chatHistory.slice(-12),
          opportunity: explicitOpportunity
            ? {
                title: explicitOpportunity.opportunity.title,
                sponsor: explicitOpportunity.opportunity.sponsor,
                reward: explicitOpportunity.opportunity.reward,
                location: explicitOpportunity.opportunity.location,
                deadline: explicitOpportunity.opportunity.deadline,
                eligibility: explicitOpportunity.opportunity.eligibility,
                highlights: explicitOpportunity.opportunity.highlights,
                verifiedSource: explicitOpportunity.sourceType === "verified",
                matchScore: explicitOpportunity.matchScore,
                sourceUrl: explicitOpportunity.opportunity.sourceUrl,
              }
            : null,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.error || "Unable to get a response from Jomvera AI."
        );
      }

      let data: Record<string, unknown> | null = null;
      const ctype = res.headers.get("content-type") || "";
      if (ctype.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split(/\r?\n\r?\n/);
          buffer = parts.pop() || "";
          for (const part of parts) {
            for (const line of part.split(/\r?\n/)) {
              if (!line.startsWith("data:")) continue;
              try {
                const evt = JSON.parse(line.slice(5).trim()) as {
                  type?: string;
                  text?: string;
                  chunks?: number;
                  payload?: Record<string, unknown>;
                  error?: string;
                };
                if (evt.type === "delta" && typeof evt.text === "string") {
                  setStreamingText((prev) => prev + evt.text);
                } else if (evt.type === "progress") {
                  setStreamStep(
                    `Drafting tailored answer (${evt.chunks || 1} chunks)...`
                  );
                } else if (evt.type === "final" && evt.payload) {
                  data = evt.payload;
                } else if (evt.type === "error") {
                  throw new Error(evt.error || "Streaming error.");
                }
              } catch (parseErr) {
                if (
                  parseErr instanceof Error &&
                  parseErr.message !== "Streaming error." &&
                  /JSON/i.test(parseErr.message)
                ) {
                  continue;
                }
                throw parseErr;
              }
            }
          }
        }
      } else {
        data = (await res.json()) as Record<string, unknown>;
      }

      if (!data) {
        throw new Error("Unable to get a response from Jomvera AI.");
      }

      const replyStr =
        typeof data.reply === "string" ? data.reply.trim() : "";
      const headingStr =
        typeof data.heading === "string" ? data.heading.trim() : "";
      const bulletsArr = Array.isArray(data.bullets)
        ? (data.bullets as string[])
        : [];
      const tipStr = typeof data.tip === "string" ? data.tip : "";
      const sources = Array.isArray(data.sources)
        ? (data.sources as Array<{ title: string; url: string }>)
        : [];
      const mediaCards = Array.isArray(data.mediaCards)
        ? (data.mediaCards as NonNullable<AssistantAnswer["mediaCards"]>)
        : [];
      const images = Array.isArray(data.images)
        ? (data.images as NonNullable<AssistantAnswer["images"]>)
        : [];
      const isOpportunityTopic =
        intent === "scholarships" ||
        intent === "eligibility" ||
        intent === "abroad" ||
        intent === "deadlines" ||
        intent === "careers" ||
        intent === "sop" ||
        intent === "referee";
      const askedProviderDomain = isOpportunityTopic
        ? matchKnownProviderDomain(q, headingStr)
        : null;
      const targetProviderDomain =
        isOpportunityTopic && target
          ? matchKnownProviderDomain(
              target.opportunity.sponsor,
              target.opportunity.title,
              target.opportunity.sourceUrl
            )
          : null;
      const askedDifferentProvider = Boolean(
        askedProviderDomain && askedProviderDomain !== targetProviderDomain
      );

      const resolvedVisual = !isOpportunityTopic
        ? null
        : target && !askedDifferentProvider
          ? resolveOpportunityVisual({
              mediaImage: target.opportunity.mediaImage,
              aiCategory: target.opportunity.aiCategory,
              title: target.opportunity.title,
              sponsor: target.opportunity.sponsor,
              sourceUrl: target.opportunity.sourceUrl,
              question: q,
              sources,
            })
          : askedProviderDomain || sources.length > 0
            ? resolveOpportunityVisual({
                title: headingStr || q,
                sourceUrl: askedProviderDomain
                  ? `https://${askedProviderDomain}`
                  : undefined,
                question: q,
                sources,
                aiCategory: "scholarships",
              })
            : null;

      const answer: AssistantAnswer = {
        question: typeof data.question === "string" ? data.question : q,
        reply: replyStr || undefined,
        heading: headingStr,
        bullets: bulletsArr,
        tip: tipStr,
        opportunityTitle: askedDifferentProvider
          ? headingStr || q
          : (typeof data.opportunityTitle === "string"
              ? data.opportunityTitle
              : null) ||
            target?.opportunity.title ||
            null,
        opportunityVisual: resolvedVisual,
        opportunitySponsor: askedDifferentProvider
          ? null
          : target?.opportunity.sponsor || null,
        opportunityReward: askedDifferentProvider
          ? null
          : target?.opportunity.reward || null,
        poweredBy: data.poweredBy === "gemini" ? "gemini" : "builtin",
        grounded: Boolean(data.grounded),
        sources,
        mediaCards,
        images,
      };
      const matchResult = await matchPromise;
      const attachedScholarships =
        matchResult && matchResult.nextMatches.length > 0
          ? matchResult.nextMatches.slice(0, 4)
          : undefined;
      const shouldShowForm =
        wantsScholarshipCards &&
        (intent === "eligibility" ||
          profileIncomplete ||
          /\b(match|profile|check my|for me|form)\b/i.test(q));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: replyStr || headingStr || "Hi! How can I help you today?",
          timestamp: formatNowTime(),
          answer,
          intent,
          scholarships: attachedScholarships,
          showMatchForm: shouldShowForm,
        },
      ]);

      setChatHistory((prev) =>
        [
          ...prev,
          { role: "user" as const, content: q },
          {
            role: "assistant" as const,
            content:
              replyStr ||
              `${headingStr}: ${bulletsArr.slice(0, 3).join(" | ")}`,
          },
        ].slice(-12)
      );

      syncTurnToCloud({
        userText: q,
        assistantText:
          replyStr ||
          [headingStr, ...bulletsArr.map((b) => `- ${b}`), tipStr]
            .filter(Boolean)
            .join("\n"),
        intent,
        sources,
        title: q.slice(0, 56),
      });
    } catch (err: unknown) {
      setAssistantError(
        err instanceof Error
          ? err.message
          : "Unable to get a response from Jomvera AI."
      );
    } finally {
      setAssistantLoading(false);
      setStreamingText("");
      setStreamStep("");
    }
  };

  const buildAssistantPlainText = (msg: ChatMessage): string => {
    if (!msg.answer) return msg.text || "";
    return [
      msg.answer.reply || "",
      msg.answer.heading,
      ...msg.answer.bullets.map((b) => `• ${b}`),
      msg.answer.tip ? `Tip: ${msg.answer.tip}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  };

  const handleCopyAssistantAnswer = async (msg: ChatMessage) => {
    if (!msg.answer) return;
    const text = buildAssistantPlainText(msg);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(msg.id);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleReactToMessage = (msgId: string, reaction: "like" | "dislike") => {
    setMessageReactions((prev) => {
      const current = prev[msgId];
      const next = { ...prev };
      if (current === reaction) {
        delete next[msgId];
      } else {
        next[msgId] = reaction;
      }
      try {
        window.localStorage.setItem("jomvera_ai_reactions_v1", JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    const isRemoving = messageReactions[msgId] === reaction;
    if (!isRemoving) {
      setShareToast(
        reaction === "like"
          ? "Thanks for the feedback!"
          : "Got it — we'll keep improving Jomvera AI."
      );
      setTimeout(() => setShareToast(""), 2200);
    }
  };

  const handleShareAssistantAnswer = async (msg: ChatMessage) => {
    const text = buildAssistantPlainText(msg);
    if (!text.trim()) return;
    const sharePayload = {
      title: "Jomvera AI",
      text: `${text}\n\n— Shared from Jomvera AI (https://jomvera.vercel.app)`,
    };
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share(sharePayload);
        setSharedMessageId(msg.id);
        setTimeout(() => setSharedMessageId(null), 1800);
        return;
      }
      await navigator.clipboard.writeText(sharePayload.text);
      setSharedMessageId(msg.id);
      setShareToast("Reply copied — ready to share!");
      setTimeout(() => {
        setSharedMessageId(null);
        setShareToast("");
      }, 2200);
    } catch (err) {
      // User cancelled native share sheet or clipboard denied
      if (err instanceof Error && err.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(sharePayload.text);
        setShareToast("Reply copied — ready to share!");
        setTimeout(() => setShareToast(""), 2200);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  const renderReplyActionBar = (msg: ChatMessage) => {
    const reaction = messageReactions[msg.id];
    const isCopied = copiedMessageId === msg.id;
    const isShared = sharedMessageId === msg.id;
    return (
      <div className="mt-2.5 flex flex-wrap items-center gap-1">
        <button
          type="button"
          aria-label="Copy reply"
          title="Copy"
          onClick={() => void handleCopyAssistantAnswer(msg)}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[11.5px] font-semibold ring-1 transition-all duration-150 active:scale-[0.94] ${
            isCopied
              ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
              : "bg-white/80 text-neutral-600 ring-neutral-950/[0.06] hover:bg-white hover:text-neutral-950 dark:bg-white/[0.05] dark:text-neutral-300 dark:ring-white/[0.09] dark:hover:bg-white/[0.12] dark:hover:text-white"
          }`}
        >
          {isCopied ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>Copy</span>
            </>
          )}
        </button>

        <button
          type="button"
          aria-label="Like reply"
          aria-pressed={reaction === "like"}
          title="Like"
          onClick={() => handleReactToMessage(msg.id, "like")}
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl ring-1 transition-all duration-150 active:scale-[0.92] ${
            reaction === "like"
              ? "bg-emerald-50 text-emerald-700 ring-emerald-300 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/40"
              : "bg-white/80 text-neutral-600 ring-neutral-950/[0.06] hover:bg-emerald-50/70 hover:text-emerald-700 dark:bg-white/[0.05] dark:text-neutral-300 dark:ring-white/[0.09] dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300"
          }`}
        >
          <ThumbsUp
            className={`h-3.5 w-3.5 ${reaction === "like" ? "fill-current" : ""}`}
            strokeWidth={1.85}
          />
        </button>

        <button
          type="button"
          aria-label="Dislike reply"
          aria-pressed={reaction === "dislike"}
          title="Unlike"
          onClick={() => handleReactToMessage(msg.id, "dislike")}
          className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl ring-1 transition-all duration-150 active:scale-[0.92] ${
            reaction === "dislike"
              ? "bg-rose-50 text-rose-700 ring-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:ring-rose-500/40"
              : "bg-white/80 text-neutral-600 ring-neutral-950/[0.06] hover:bg-rose-50/70 hover:text-rose-700 dark:bg-white/[0.05] dark:text-neutral-300 dark:ring-white/[0.09] dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
          }`}
        >
          <ThumbsDown
            className={`h-3.5 w-3.5 ${reaction === "dislike" ? "fill-current" : ""}`}
            strokeWidth={1.85}
          />
        </button>

        <button
          type="button"
          aria-label="Share reply"
          title="Share"
          onClick={() => void handleShareAssistantAnswer(msg)}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-[11.5px] font-semibold ring-1 transition-all duration-150 active:scale-[0.94] ${
            isShared
              ? "bg-amber-50 text-amber-800 ring-amber-300 dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:ring-amber-500/35"
              : "bg-white/80 text-neutral-600 ring-neutral-950/[0.06] hover:bg-neutral-950 hover:text-[#FCBC0C] hover:ring-neutral-950 dark:bg-white/[0.05] dark:text-neutral-300 dark:ring-white/[0.09] dark:hover:bg-[#FCBC0C] dark:hover:text-neutral-950"
          }`}
        >
          {isShared ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
              <span>Shared</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" strokeWidth={1.85} />
              <span>Share</span>
            </>
          )}
        </button>
      </div>
    );
  };

  const flushCurrentThread = () => {
    if (messages.length === 0) return savedThreads;
    const nowIso = new Date().toISOString();
    const flushed: SavedChatThread = {
      id: activeThreadId,
      title: buildThreadTitle(messages),
      updatedAt: nowIso,
      messages: messages.slice(-MAX_MESSAGES_PER_THREAD),
      chatHistory: chatHistory.slice(-12),
    };
    const next = [
      flushed,
      ...savedThreads.filter((t) => t.id !== activeThreadId),
    ].slice(0, MAX_SAVED_THREADS);
    setSavedThreads(next);
    persistSavedThreads(threadsStorageKey, next);
    return next;
  };

  const handleNewChat = () => {
    flushCurrentThread();
    setCloudConvId(null);
    setActiveThreadId(createThreadId());
    setMessages([]);
    setChatHistory([]);
    setAssistantError("");
    setAssistantQuestion("");
    setAssistantTargetOppId("");
    setProfile(EMPTY_PROFILE);
    setSessionProfileSubmitted(false);
    setMenuOpen(false);
  };

  const handleLoadThread = (thread: SavedChatThread) => {
    if (thread.id !== activeThreadId) {
      flushCurrentThread();
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(thread.id);
    setCloudConvId(isUuid ? thread.id : null);
    setActiveThreadId(thread.id);
    setAssistantError("");
    setAssistantQuestion("");
    setAssistantTargetOppId("");
    setProfile(EMPTY_PROFILE);
    setSessionProfileSubmitted(false);
    setMenuOpen(false);

    if (thread.messages.length > 0) {
      setMessages(thread.messages);
      setChatHistory(thread.chatHistory);
    } else if (isUuid) {
      // Hydrate cloud conversation messages from PostgreSQL across devices
      void fetch(`/api/ai/conversations?id=${encodeURIComponent(thread.id)}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!d || !Array.isArray(d.messages)) return;
          const hydrated: ChatMessage[] = d.messages.map(
            (m: {
              id: string;
              role: "user" | "assistant";
              content: string;
              intent?: ChatIntent;
              sources?: Array<{ title: string; url: string }>;
            }) => ({
              id: String(m.id),
              role: m.role === "assistant" ? "assistant" : "user",
              text: String(m.content || ""),
              intent: m.intent || "general",
              answer:
                m.role === "assistant"
                  ? {
                      question: "",
                      reply: String(m.content || ""),
                      heading: "",
                      bullets: [],
                      tip: "",
                      sources: Array.isArray(m.sources) ? m.sources : [],
                    }
                  : undefined,
            })
          );
          setMessages(hydrated);
          setChatHistory(
            hydrated
              .slice(-12)
              .map((m) => ({ role: m.role, content: m.text.slice(0, 1200) }))
          );
        })
        .catch(() => {});
    }
  };

  const handleDeleteThread = (threadId: string) => {
    setSavedThreads((prev) => {
      const next = prev.filter((t) => t.id !== threadId);
      persistSavedThreads(threadsStorageKey, next);
      return next;
    });
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(threadId)) {
      void fetch(`/api/ai/conversations?id=${encodeURIComponent(threadId)}`, {
        method: "DELETE",
      }).catch(() => {});
    }
    if (activeThreadId === threadId) {
      setCloudConvId(null);
      setActiveThreadId(createThreadId());
      setMessages([]);
      setChatHistory([]);
      setAssistantError("");
      setAssistantQuestion("");
      setAssistantTargetOppId("");
      setProfile(EMPTY_PROFILE);
      setSessionProfileSubmitted(false);
    }
  };

  const handleClearAllThreads = () => {
    setSavedThreads([]);
    persistSavedThreads(threadsStorageKey, []);
    setCloudConvId(null);
    void fetch("/api/ai/conversations?all=1", { method: "DELETE" }).catch(() => {});
    setActiveThreadId(createThreadId());
    setMessages([]);
    setChatHistory([]);
    setAssistantError("");
    setAssistantQuestion("");
    setAssistantTargetOppId("");
    setProfile(EMPTY_PROFILE);
    setSessionProfileSubmitted(false);
    setMenuOpen(false);
  };

  // One-tap follow-up tools shown under relevant Jomvera AI replies
  const getChatActions = (intent?: ChatIntent) => {
    const actions: Array<{
      id: string;
      label: string;
      icon: ChatIcon;
      onClick: () => void;
    }> = [];
    if (intent === "cv" || intent === "sop") {
      actions.push({
        id: "review",
        label: intent === "cv" ? "Upload CV (PDF or photo)" : "Upload draft (PDF or photo)",
        icon: Paperclip,
        onClick: () => handleOpenFilePicker(),
      });
      actions.push({
        id: "quiz",
        label: "Quiz me (5 Qs)",
        icon: Brain,
        onClick: () =>
          void askJomveraAi(
            "Give me 5 short, easy practice quiz questions based on what we just reviewed using checkbox choices (A–D) and wait for my answers before grading."
          ),
      });
    }
    if (intent === "sop" && activeAssistantMatch) {
      actions.push({
        id: "draft-sop",
        label: `Draft SOP for ${activeAssistantMatch.opportunity.shortTitle}`,
        icon: PenLine,
        onClick: () => void handleDraftInlineInChat(activeAssistantMatch, "sop"),
      });
    }
    if (intent === "referee" && activeAssistantMatch) {
      actions.push({
        id: "draft-referee",
        label: "Draft referee email",
        icon: Mail,
        onClick: () =>
          void handleDraftInlineInChat(activeAssistantMatch, "referee_email"),
      });
    }
    if (intent === "deadlines") {
      actions.push({
        id: "reminders",
        label: `My deadline reminders (${reminders.length})`,
        icon: Bell,
        onClick: () => {
          setShowRemindersDrawer(true);
          window.setTimeout(() => {
            document
              .getElementById("jomvera-ai-reminders")
              ?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 60);
        },
      });
    }
    if (
      intent === "scholarships" ||
      intent === "eligibility" ||
      intent === "abroad" ||
      intent === "deadlines"
    ) {
      actions.push({
        id: "match",
        label: matches ? "Update my profile matches" : "Match by my CGPA & course",
        icon: Target,
        onClick: () => openInlineMatchForm(),
      });
    }
    return actions;
  };

  const handleOpenFilePicker = () => {
    const el = document.getElementById(
      "jomvera-ai-file-input"
    ) as HTMLInputElement | null;
    el?.click();
  };

  const handleReviewUploadedFile = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setAssistantError("Please upload a PDF or image smaller than 4 MB.");
      return;
    }

    const isImage =
      file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(file.name);
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const attachmentLabel = `${file.name} (${sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`})`;

    setAssistantError("");
    setMessages((prev) => [
      ...prev,
      {
        id: `u-file-${Date.now()}`,
        role: "user",
        text: isImage
          ? `Please review this document photo: ${file.name}`
          : `Please review my uploaded document: ${file.name}`,
        attachmentLabel,
        timestamp: formatNowTime(),
      },
    ]);
    setAssistantLoading(true);
    setStreamingText("");
    setStreamStep(`Jomvera AI is reviewing ${file.name}...`);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append(
        "docType",
        /\b(sop|statement|essay|motivation)\b/i.test(file.name)
          ? "statement"
          : "cv"
      );
      formData.append(
        "profile",
        JSON.stringify(sessionProfileSubmitted ? profile : EMPTY_PROFILE)
      );
      // Do not silently inject an unrelated opportunity from state into uploaded document reviews

      const res = await fetch("/api/opportunities/ai-review-doc", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        docType?: string;
        review?: {
          overallScore: number;
          summary: string;
          strengths: string[];
          improvements: string[];
          keywordGaps: string[];
          rewrittenSample: string;
        };
      };
      if (!res.ok || !data.review) {
        throw new Error(data.error || "Unable to review that document right now.");
      }

      const r = data.review;
      const mdReply = [
        `### ${data.docType === "statement" ? "Statement Review" : "CV / Document Review"} — **${r.overallScore}/100**`,
        r.summary,
        r.strengths.length > 0
          ? `**What works well**\n${r.strengths.map((s) => `- ${s}`).join("\n")}`
          : "",
        r.improvements.length > 0
          ? `**How to make it stronger**\n${r.improvements.map((s) => `- ${s}`).join("\n")}`
          : "",
        r.keywordGaps.length > 0
          ? `**Keywords to add:** ${r.keywordGaps.map((k) => `\`${k}\``).join("  ")}`
          : "",
        r.rewrittenSample
          ? `**Upgraded sample rewrite**\n${r.rewrittenSample}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      setMessages((prev) => [
        ...prev,
        {
          id: `a-rev-${Date.now()}`,
          role: "assistant",
          text: mdReply,
          timestamp: formatNowTime(),
          intent: "cv",
          answer: {
            question: file.name,
            reply: mdReply,
            heading: "",
            bullets: [],
            tip: "",
          },
        },
      ]);
      setChatHistory((prev) =>
        [
          ...prev,
          { role: "user" as const, content: `Uploaded ${file.name} for review.` },
          { role: "assistant" as const, content: mdReply.slice(0, 1000) },
        ].slice(-12)
      );
    } catch (err: unknown) {
      setAssistantError(
        err instanceof Error ? err.message : "Unable to review that document."
      );
    } finally {
      setAssistantLoading(false);
      setStreamStep("");
      if (docInputRef.current) docInputRef.current.value = "";
    }
  };

  const handleDraftInlineInChat = async (
    match: {
      opportunity: {
        title: string;
        sponsor?: string;
        reward?: string;
        deadline?: string;
      };
    },
    kind: "sop" | "referee_email",
    userTextOverride?: string
  ) => {
    const opp = match.opportunity;
    const isSop = kind === "sop";
    setAssistantError("");
    setMessages((prev) => [
      ...prev,
      {
        id: `u-draft-${Date.now()}`,
        role: "user",
        text:
          userTextOverride?.trim() ||
          (isSop
            ? `Draft an A4 Statement of Purpose for ${opp.title}`
            : `Write a referee request email for ${opp.title}`),
        timestamp: formatNowTime(),
      },
    ]);
    setAssistantLoading(true);
    setStreamingText("");
    setStreamStep(
      isSop
        ? "Jomvera AI is drafting your A4 SOP..."
        : "Jomvera AI is drafting your referee email..."
    );

    try {
      const res = await fetch("/api/opportunities/ai-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          profile: sessionProfileSubmitted ? profile : EMPTY_PROFILE,
          opportunity: {
            title: opp.title,
            sponsor: opp.sponsor,
            reward: opp.reward,
            deadline: opp.deadline,
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        draft?: {
          subject?: string;
          body?: string;
          tips?: string[];
        };
      };
      if (!res.ok || !data.draft?.body) {
        throw new Error(data.error || "Unable to draft document right now.");
      }

      const subject =
        data.draft.subject ||
        `${isSop ? "Statement of Purpose" : "Recommendation Request"} — ${opp.title}`;
      const bodyText = data.draft.body.trim();
      const draftDoc: DraftDocPayload = {
        kind,
        subject,
        body: bodyText,
        opportunityTitle: opp.title,
        sponsor: opp.sponsor || "",
        deadline: opp.deadline || "",
      };
      const mdReply = [
        `### ${subject}`,
        bodyText,
        Array.isArray(data.draft.tips) && data.draft.tips.length > 0
          ? `**Quick polish tips**\n${data.draft.tips.map((t) => `- ${t}`).join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      setMessages((prev) => [
        ...prev,
        {
          id: `a-draft-${Date.now()}`,
          role: "assistant",
          text: mdReply,
          timestamp: formatNowTime(),
          intent: isSop ? "sop" : "referee",
          draftDoc,
          answer: {
            question: subject,
            reply: mdReply,
            heading: "",
            bullets: [],
            tip: "",
          },
        },
      ]);
      setChatHistory((prev) =>
        [
          ...prev,
          { role: "user" as const, content: `Draft ${kind} for ${opp.title}` },
          { role: "assistant" as const, content: mdReply.slice(0, 1000) },
        ].slice(-12)
      );
    } catch (err: unknown) {
      setAssistantError(
        err instanceof Error ? err.message : "Unable to draft right now."
      );
    } finally {
      setAssistantLoading(false);
      setStreamStep("");
    }
  };

  const handleDownloadInlineDraft = async (
    msgId: string,
    draftDoc: DraftDocPayload,
    format: "pdf" | "docx"
  ) => {
    const key = `${msgId}-${format}`;
    setExportingKey(key);
    try {
      const exportProfile = sessionProfileSubmitted ? profile : EMPTY_PROFILE;
      if (format === "pdf") {
        await exportDraftPdf(draftDoc, exportProfile);
      } else {
        await exportDraftDocx(draftDoc, exportProfile);
      }
    } catch {
      setAssistantError(
        `Unable to export ${format.toUpperCase()} right now. Please try again.`
      );
    } finally {
      setExportingKey("");
    }
  };

  const handleOpenShareModal = (match: AiOpportunityMatch) => {
    setShareModalMatch(match);
  };

  const filteredMatches = useMemo(() => {
    if (!matches) return [];
    if (sourceFilter === "verified") {
      return matches.filter((m) => m.sourceType === "verified");
    }
    if (sourceFilter === "ai_recommendation") {
      return matches.filter((m) => m.sourceType === "ai_recommendation");
    }
    if (sourceFilter === "tracked") {
      return matches.filter((m) => {
        const id = m.opportunity.id;
        const status = oppStatuses[id];
        return savedOppIds.includes(id) || (status && status !== "not_applied");
      });
    }
    return matches;
  }, [matches, sourceFilter, oppStatuses, savedOppIds]);

  const categoryLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of PILLAR_ONE_CATEGORIES) {
      map.set(c.id, `${c.emoji} ${c.shortLabel}`);
    }
    return map;
  }, []);

  return (
    <section
      id="jomvera-ai"
      className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FAF9F5] text-neutral-950 dark:bg-[#141413] dark:text-[#ECEBE4]"
    >
      {/* Claude Mobile Style Single Top Bar */}
      <header
        id="jomvera-ai-assistant"
        className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 bg-[#FAF9F5]/90 px-3 backdrop-blur-xl sm:px-5 dark:bg-[#141413]/90"
      >
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open Jomvera AI menu and chats"
          className="relative inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/90 text-neutral-800 ring-1 ring-neutral-950/[0.07] shadow-[0_1px_3px_rgba(0,0,0,0.05)] backdrop-blur-md transition-all duration-150 hover:bg-white hover:shadow-[0_3px_10px_rgba(0,0,0,0.08)] active:scale-[0.94] dark:bg-white/[0.07] dark:text-neutral-100 dark:ring-white/[0.1] dark:hover:bg-white/[0.12]"
        >
          <PanelLeft className="h-[18px] w-[18px]" strokeWidth={1.85} />
          {reminders.length > 0 && (
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#FCBC0C] ring-2 ring-[#FAF9F5] dark:ring-[#141413]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className="inline-flex min-w-0 cursor-pointer items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-[14px] font-bold tracking-tight text-neutral-950 ring-1 ring-neutral-950/[0.06] shadow-[0_1px_3px_rgba(0,0,0,0.04)] backdrop-blur-md transition-all duration-150 hover:bg-white hover:shadow-[0_3px_10px_rgba(0,0,0,0.07)] active:scale-[0.97] dark:bg-white/[0.06] dark:text-[#F4F3EE] dark:ring-white/[0.1] dark:hover:bg-white/[0.11]"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-950 p-0.5 ring-1 ring-amber-400/30 dark:bg-[#FCBC0C]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icon.svg"
              alt="Jomvera AI"
              className="h-full w-full object-contain"
            />
          </span>
          <span className="truncate">Jomvera AI</span>
          <VerifiedTick variant="creator" className="h-3.5 w-3.5 shrink-0" />
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-neutral-400" strokeWidth={2.2} />
        </button>

        <button
          type="button"
          onClick={handleNewChat}
          aria-label="Start new chat"
          title="New chat"
          className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-white/90 text-neutral-800 ring-1 ring-neutral-950/[0.07] shadow-[0_1px_3px_rgba(0,0,0,0.05)] backdrop-blur-md transition-all duration-150 hover:bg-neutral-950 hover:text-[#FCBC0C] hover:ring-neutral-950 hover:shadow-[0_3px_10px_rgba(0,0,0,0.12)] active:scale-[0.94] dark:bg-white/[0.07] dark:text-neutral-100 dark:ring-white/[0.1] dark:hover:bg-[#FCBC0C] dark:hover:text-neutral-950"
        >
          <SquarePen className="h-[17px] w-[17px]" strokeWidth={1.85} />
        </button>
      </header>

      {/* Slide-Over Claude-Style Sidebar Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex" role="presentation">
          <div
            className="fixed inset-0 bg-neutral-950/35 backdrop-blur-[2px] transition-opacity"
            onClick={() => setMenuOpen(false)}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Jomvera AI navigation and chat history"
            className="relative z-10 flex h-full w-[292px] max-w-[84vw] flex-col border-r border-neutral-200/80 bg-[#FAF9F5] shadow-2xl dark:border-neutral-800 dark:bg-[#1A1A19]"
          >
            <div className="flex h-14 items-center justify-between border-b border-neutral-200/60 px-4 dark:border-neutral-800">
              <span className="inline-flex select-none items-baseline text-[21px] font-black leading-none tracking-tight">
                <span className="text-[#F5B800]">Jom</span>
                <span className="text-neutral-950 dark:text-white">vera AI</span>
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/85 text-neutral-700 ring-1 ring-neutral-950/[0.07] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all duration-150 hover:bg-neutral-950 hover:text-white active:scale-[0.94] dark:bg-white/[0.08] dark:text-neutral-200 dark:ring-white/[0.1] dark:hover:bg-white/20"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              <button
                type="button"
                onClick={() => {
                  handleNewChat();
                  onSelectSection?.("chat");
                  setMenuOpen(false);
                }}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl bg-neutral-950 px-3.5 py-2.5 text-sm font-bold text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
              >
                <SquarePen className="h-4 w-4" />
                <span>New chat</span>
              </button>

              {onSelectSection && (
                <div>
                  <p className="mb-1.5 px-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-neutral-400">
                    Workspace
                  </p>
                  <div className="space-y-0.5">
                    {[
                      { id: "chat" as const, label: "Ask Jomvera AI", icon: MessageSquareText },
                      { id: "discover" as const, label: "Verified Matches", icon: Compass },
                      { id: "tracker" as const, label: "Applications", icon: ClipboardList },
                      { id: "documents" as const, label: "Docs & Studio", icon: FolderLock },
                      { id: "profile" as const, label: "Student Profile", icon: UserCircle2 },
                    ].map((item) => {
                      const ItemIcon = item.icon;
                      const isActive = activeSection === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectSection(item.id);
                            setMenuOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-semibold transition ${
                            isActive
                              ? "bg-[#EFECE4] text-neutral-950 dark:bg-[#2A2925] dark:text-white"
                              : "text-neutral-700 hover:bg-neutral-950/5 dark:text-neutral-300 dark:hover:bg-white/5"
                          }`}
                        >
                          <ItemIcon className={`h-4 w-4 ${isActive ? "text-[#C68400] dark:text-[#FCBC0C]" : "text-neutral-500"}`} />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                    {onOpenMockInterview && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onOpenMockInterview();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-semibold text-neutral-700 transition hover:bg-neutral-950/5 dark:text-neutral-300 dark:hover:bg-white/5"
                      >
                        <Mic className="h-4 w-4 text-neutral-500" />
                        <span>Mock Interview</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSection("pricing");
                        setMenuOpen(false);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] font-semibold text-neutral-700 transition hover:bg-neutral-950/5 dark:text-neutral-300 dark:hover:bg-white/5"
                    >
                      <span className="flex items-center gap-2.5">
                        <Crown className="h-4 w-4 text-[#C68400] dark:text-[#FCBC0C]" />
                        <span>AI Plan</span>
                      </span>
                      {aiPlanLabel && (
                        <span className="truncate rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 dark:bg-amber-500/20 dark:text-[#FCBC0C]">
                          {aiPlanLabel}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <p className="mb-1.5 px-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-neutral-400">
                  Alerts
                </p>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleAutoHunt()}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-semibold text-neutral-700 transition hover:bg-neutral-950/5 dark:text-neutral-300 dark:hover:bg-white/5"
                  >
                    <span className="flex items-center gap-2.5">
                      <BellRing className={`h-4 w-4 ${autoHuntEnabled ? "text-emerald-600" : "text-neutral-500"}`} />
                      <span>{autoHuntSaving ? "Saving..." : "Auto-Hunt"}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        autoHuntEnabled
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-neutral-200/80 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                      }`}
                    >
                      {autoHuntEnabled ? "ON" : "OFF"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRemindersDrawer(true);
                      setMenuOpen(false);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-semibold text-neutral-700 transition hover:bg-neutral-950/5 dark:text-neutral-300 dark:hover:bg-white/5"
                  >
                    <span className="flex items-center gap-2.5">
                      <Bell className="h-4 w-4 text-[#E5A00D]" />
                      <span>Reminders</span>
                    </span>
                    <span className="rounded-full bg-neutral-200/80 px-2 py-0.5 text-[10px] font-extrabold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      {reminders.length}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between px-2.5">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-neutral-400">
                    Recents
                  </p>
                  {displayThreads.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllThreads}
                      className="cursor-pointer text-[10px] font-bold text-neutral-400 hover:text-rose-600"
                    >
                      Clear all
                    </button>
                  )}
                </div>
                {displayThreads.length === 0 ? (
                  <p className="px-2.5 py-1 text-xs text-neutral-400">
                    No conversations yet.
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {displayThreads.map((thread) => {
                      const isActive = thread.id === activeThreadId;
                      return (
                        <li
                          key={thread.id}
                          className={`group flex items-center justify-between gap-1 rounded-xl px-2.5 py-2 transition ${
                            isActive
                              ? "bg-[#EFECE4] dark:bg-[#2A2925]"
                              : "hover:bg-neutral-950/5 dark:hover:bg-white/5"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              handleLoadThread(thread);
                              setMenuOpen(false);
                            }}
                            className="min-w-0 flex-1 cursor-pointer text-left"
                          >
                            <p className="truncate text-[13px] font-medium text-neutral-900 dark:text-neutral-100">
                              {thread.title}
                            </p>
                            <p className="text-[10px] text-neutral-400">
                              {formatThreadTime(thread.updatedAt)}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteThread(thread.id)}
                            aria-label="Delete conversation"
                            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Optional inline Reminders Panel */}
      {showRemindersDrawer && (
        <div className="mx-auto w-full max-w-3xl shrink-0 px-3 sm:px-5">
          <div
            id="jomvera-ai-reminders"
            className="mb-2 rounded-2xl border border-amber-200/90 bg-white p-3.5 shadow-sm dark:border-amber-500/30 dark:bg-[#20201E]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-neutral-950 dark:text-white">
                <Bell className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Saved Deadline Reminders ({reminders.length})</span>
              </p>
              <button
                type="button"
                onClick={() => setShowRemindersDrawer(false)}
                className="cursor-pointer text-[11px] font-bold text-neutral-500 hover:text-neutral-950 dark:hover:text-white"
              >
                Close
              </button>
            </div>
            {reminders.length === 0 ? (
              <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                No deadline reminders set yet. Tap the bell on any matched scholarship to track it.
              </p>
            ) : (
              <ul className="mt-2.5 max-h-48 space-y-2 overflow-y-auto pr-1">
                {reminders.map((rem) => (
                  <li
                    key={rem.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#FAF9F5] px-3 py-2 text-[11px] dark:border-neutral-700 dark:bg-[#171716]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-neutral-950 dark:text-white">
                        {rem.title}
                      </p>
                      <p className="font-semibold text-[#A36D00] dark:text-[#FCBC0C]">
                        {rem.deadline}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {rem.url && (
                        <a
                          href={rem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-[#FCBC0C] bg-white px-2.5 py-1 text-[10px] font-extrabold text-neutral-900 dark:bg-neutral-900 dark:text-[#FCBC0C]"
                        >
                          Official Site
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          toggleDeadlineReminder({
                            id: rem.id,
                            title: rem.title,
                            deadline: rem.deadline,
                          })
                        }
                        className="cursor-pointer rounded-full bg-neutral-200 px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:bg-rose-100 hover:text-rose-700 dark:bg-neutral-800 dark:text-neutral-300"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Claude-Style Airy Scrollable Chat Canvas */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          ref={chatThreadRef}
          className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2 sm:px-6"
        >
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">
          {messages.length === 0 && !assistantLoading && !matches ? (
            <div className="my-auto flex flex-col items-center justify-center space-y-5 px-2 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-neutral-950 p-2.5 shadow-sm ring-1 ring-amber-400/25 dark:bg-[#23221E]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/icon.svg"
                  alt="Jomvera AI"
                  className="h-full w-full object-contain"
                />
              </div>

              <h1 className="max-w-lg text-[28px] font-semibold leading-[1.2] tracking-[-0.025em] text-neutral-900 sm:text-[36px] dark:text-[#F4F3EE]">
                Hello{" "}
                <span className="font-bold text-[#B87D00] dark:text-[#FCBC0C]">
                  {greetingName}
                </span>
                , What&apos;s up today?
              </h1>
            </div>
          ) : (
            <div className="space-y-6 py-4">
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex flex-col items-end">
                      <div className="max-w-[86%] rounded-[22px] rounded-br-md bg-[#EFECE4] px-4 py-2.5 text-[14.5px] font-medium leading-[1.55] text-neutral-950 sm:max-w-[76%] dark:bg-[#2A2925] dark:text-[#F4F3EE]">
                        {msg.attachmentLabel && (
                          <div className="mb-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full bg-neutral-950/8 px-2.5 py-1 text-[11px] font-semibold dark:bg-white/10">
                            <Paperclip className="h-3 w-3 shrink-0" />
                            <span className="truncate">{msg.attachmentLabel}</span>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      </div>
                    </div>
                  );
                }

                const answer = msg.answer;
                const actions = getChatActions(msg.intent);
                const hasHeading = Boolean(answer?.heading?.trim());
                const showDirectHeading =
                  hasHeading || (!answer?.reply && Boolean(msg.text));
                return (
                  <div key={msg.id} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-950 p-1">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/icon.svg"
                          alt="Jomvera AI"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <span className="text-[11.5px] font-bold text-neutral-600 dark:text-neutral-400">
                        Jomvera AI
                      </span>
                      {msg.timestamp && (
                        <span className="text-[10.5px] text-neutral-400">
                          {msg.timestamp}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="overflow-hidden rounded-2xl">
                      {answer?.opportunityVisual && (
                        <div className="mb-3 overflow-hidden rounded-2xl border border-neutral-200/80 dark:border-neutral-800">
                        <OpportunityAnswerBanner
                          visual={answer.opportunityVisual}
                          title={answer.opportunityTitle}
                          sponsor={answer.opportunitySponsor}
                          reward={answer.opportunityReward}
                          fallbackHeading={answer.heading}
                        />
                        </div>
                      )}
                      <div className="py-0.5 text-[15px] leading-[1.65] text-neutral-900 dark:text-[#ECEBE4]">
                        {answer?.reply && (
                          <div className="min-w-0">
                            <FormattedAiMessage
                              content={answer.reply}
                              disabled={assistantLoading}
                              onSubmitQuiz={(quizAnswers) =>
                                void askJomveraAi(quizAnswers)
                              }
                            />
                            {renderReplyActionBar(msg)}
                          </div>
                        )}
                        {showDirectHeading && (
                        <div className={`flex flex-col gap-1.5 ${answer?.reply ? "mt-2.5 border-t border-neutral-100 pt-2.5 dark:border-neutral-800" : ""}`}>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-extrabold text-neutral-950 sm:text-sm dark:text-white">
                              {answer?.heading || msg.text}
                            </p>
                          </div>
                          {answer && !answer.reply && renderReplyActionBar(msg)}
                        </div>
                        )}

                        {answer && answer.bullets.length > 0 && (
                          <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-neutral-700 dark:text-neutral-200">
                            {answer.bullets.map((bullet, idx) => (
                              <li
                                key={`${msg.id}-b-${idx}`}
                                className="flex items-start gap-2"
                              >
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                <span>{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        )}

                        {answer?.tip && (
                          <p className="mt-3 rounded-xl bg-amber-50/80 px-3 py-2 text-[11px] font-semibold text-amber-950 dark:bg-amber-500/10 dark:text-[#FCBC0C]">
                            {answer.tip}
                          </p>
                        )}

                        {msg.draftDoc && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                            <button
                              type="button"
                              disabled={exportingKey === `${msg.id}-pdf`}
                              onClick={() =>
                                void handleDownloadInlineDraft(
                                  msg.id,
                                  msg.draftDoc!,
                                  "pdf"
                                )
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60 dark:bg-[#FCBC0C] dark:text-neutral-950"
                            >
                              {exportingKey === `${msg.id}-pdf` ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Download className="h-3 w-3" />
                              )}
                              <span>Download PDF (A4)</span>
                            </button>
                            <button
                              type="button"
                              disabled={exportingKey === `${msg.id}-docx`}
                              onClick={() =>
                                void handleDownloadInlineDraft(
                                  msg.id,
                                  msg.draftDoc!,
                                  "docx"
                                )
                              }
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-900 transition hover:border-[#FCBC0C] disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                            >
                              {exportingKey === `${msg.id}-docx` ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <FileText className="h-3 w-3 text-[#A36D00] dark:text-[#FCBC0C]" />
                              )}
                              <span>Download .DOCX</span>
                            </button>
                          </div>
                        )}

                        {actions.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {actions.map((act) => {
                              const ActIcon = act.icon;
                              return (
                                <button
                                  key={act.id}
                                  type="button"
                                  onClick={act.onClick}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#FCBC0C] bg-amber-50 px-3 py-1.5 text-[11px] font-extrabold text-neutral-950 transition hover:bg-[#FCBC0C] dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:hover:bg-[#FCBC0C] dark:hover:text-neutral-950"
                                >
                                  <ActIcon className="h-3.5 w-3.5" />
                                  <span>{act.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Real Web Photographs when Vera fetches pictures of places, campuses, landmarks, or anything requested */}
                        {answer?.images && answer.images.length > 0 && (
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {answer.images.map((img) => (
                              <a
                                key={img.imageUrl}
                                href={img.pageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group block overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 shadow-2xs transition hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900"
                              >
                                <div className="relative h-40 w-full overflow-hidden">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={img.imageUrl}
                                    alt={img.title}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2.5 py-2">
                                    <p className="line-clamp-1 text-[10.5px] font-bold text-white drop-shadow-xs">
                                      {img.title}
                                    </p>
                                  </div>
                                </div>
                              </a>
                            ))}
                          </div>
                        )}

                        {/* Rich Visual Cards (real photo + sponsor logo + official link) when Vera cites verified scholarships */}
                        {answer?.mediaCards && answer.mediaCards.length > 0 && (
                          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            {answer.mediaCards.map((card) => {
                              const cardVisual = resolveOpportunityVisual({
                                mediaImage: card.photoUrl,
                                title: card.title,
                                sponsor: card.sponsor,
                                sourceUrl: card.officialUrl,
                              });
                              return (
                                <div
                                  key={card.title}
                                  className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xs dark:border-neutral-700 dark:bg-neutral-900"
                                >
                                  <div className="relative h-28 w-full overflow-hidden bg-neutral-100">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={card.photoUrl}
                                      alt={card.title}
                                      loading="lazy"
                                      decoding="async"
                                      onError={(e) => {
                                        const img = e.currentTarget;
                                        if (!img.src.endsWith("/images/students-reading-together.jpg")) {
                                          img.src = "/images/students-reading-together.jpg";
                                        }
                                      }}
                                      className="h-full w-full object-cover"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                                    <div className="absolute inset-x-2.5 bottom-2 flex items-center gap-2 text-white">
                                      <OpportunityLogoTile
                                        visual={cardVisual}
                                        alt={card.sponsor}
                                        size="sm"
                                        className="h-7 w-7 rounded-lg border-white/70 bg-white p-0.5"
                                      />
                                      <p className="line-clamp-1 text-[11px] font-black drop-shadow-xs">
                                        {card.title}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 px-3 py-2 text-[10.5px]">
                                    <div className="min-w-0">
                                      <p className="truncate font-bold text-neutral-900 dark:text-white">
                                        {card.reward || card.sponsor}
                                      </p>
                                      <p className="truncate text-[10px] text-neutral-500">
                                        {card.deadline}
                                      </p>
                                    </div>
                                    {card.officialUrl && (
                                      <a
                                        href={card.officialUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-extrabold text-[#FCBC0C] hover:bg-neutral-800"
                                      >
                                        <span>Open</span>
                                        <ExternalLink className="h-2.5 w-2.5" />
                                      </a>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {answer?.sources && answer.sources.length > 0 && (
                          <div className="mt-3 border-t border-neutral-100 pt-2.5 dark:border-neutral-800">
                            <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-neutral-500">
                              Live Web Sources
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {answer.sources.map((src) => (
                                <a
                                  key={src.url}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-1 text-[10px] font-bold text-neutral-800 transition hover:border-[#FCBC0C] hover:bg-amber-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                                >
                                  <span className="max-w-[180px] truncate">
                                    {src.title}
                                  </span>
                                  <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[#E5A00D]" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Rich Scholarship Cards right inside the chat */}
                        {msg.scholarships && msg.scholarships.length > 0 && (
                          <div className="mt-3.5 space-y-2.5 border-t border-neutral-100 pt-3.5 dark:border-neutral-800">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#A36D00] dark:text-[#FCBC0C]">
                              Available Scholarships &amp; Matches ({msg.scholarships.length})
                            </p>
                            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                              {msg.scholarships.map((match) => {
                                const opp = match.opportunity;
                                const visual = resolveOpportunityVisual({
                                  mediaImage: opp.mediaImage,
                                  aiCategory: opp.aiCategory,
                                  title: opp.title,
                                  sponsor: opp.sponsor,
                                  sourceUrl: opp.sourceUrl,
                                });
                                const officialSite = resolveOfficialSiteUrl({
                                  title: opp.title,
                                  sponsor: opp.sponsor,
                                  sourceUrl: opp.sourceUrl,
                                });
                                const officialUrl =
                                  officialSite?.url || opp.sourceUrl || "";
                                const isSaved = savedOppIds.includes(opp.id);
                                const isReminded = reminders.some(
                                  (r) => r.id === opp.id
                                );
                                return (
                                  <div
                                    key={`${msg.id}-${opp.id}`}
                                    className="flex flex-col justify-between rounded-2xl border border-neutral-200/90 bg-[#FAFAF8] p-3 transition hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-[#141418]"
                                  >
                                    <div>
                                      <div className="flex items-start gap-2.5">
                                        <OpportunityLogoTile
                                          visual={visual}
                                          alt={`${opp.sponsor} logo`}
                                          size="sm"
                                        />
                                        <div className="min-w-0 flex-1">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span
                                              className={`inline-flex rounded-full border px-2 py-0.5 text-[9.5px] font-black ${getScoreBadgeClasses(match.matchScore)}`}
                                            >
                                              {match.matchScore}% Match
                                            </span>
                                            {match.sourceType === "verified" && (
                                              <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                <ShieldCheck className="h-2.5 w-2.5" />
                                                Verified
                                              </span>
                                            )}
                                          </div>
                                          <h4 className="mt-1 text-xs font-extrabold leading-snug text-neutral-950 dark:text-white">
                                            {opp.title}
                                          </h4>
                                          <p className="text-[10.5px] font-semibold text-neutral-500">
                                            {opp.sponsor}
                                          </p>
                                        </div>
                                      </div>

                                      <div className="mt-2.5 space-y-1 text-[11px]">
                                        <p className="font-extrabold text-[#A36D00] dark:text-[#FCBC0C]">
                                          {opp.reward}
                                        </p>
                                        <p className="flex items-center gap-1.5 font-semibold text-neutral-700 dark:text-neutral-300">
                                          <Clock className="h-3 w-3 shrink-0 text-[#E5A00D]" />
                                          <span>Deadline: {opp.deadline}</span>
                                        </p>
                                        <p className="flex items-center gap-1.5 text-neutral-600 dark:text-neutral-400">
                                          <MapPin className="h-3 w-3 shrink-0 text-neutral-400" />
                                          <span className="truncate">
                                            {opp.location}
                                          </span>
                                        </p>
                                        <p className="line-clamp-3 pt-0.5 text-[10.5px] leading-relaxed text-neutral-600 dark:text-neutral-300">
                                          <strong className="font-extrabold text-neutral-800 dark:text-white">
                                            Eligibility:
                                          </strong>{" "}
                                          {opp.eligibility}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-neutral-200/70 pt-2.5 dark:border-neutral-800">
                                      {officialUrl && (
                                        <a
                                          href={officialUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-2.5 py-1 text-[10px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 dark:bg-[#FCBC0C] dark:text-neutral-950"
                                        >
                                          <span>Apply</span>
                                          <ExternalLink className="h-2.5 w-2.5" />
                                        </a>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleDraftInlineInChat(match, "sop")
                                        }
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-800 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                                      >
                                        <FileText className="h-2.5 w-2.5 text-[#E5A00D]" />
                                        <span>Draft SOP</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleDeadlineReminder({
                                            id: opp.id,
                                            title: opp.title,
                                            deadline: opp.deadline,
                                            sourceUrl: officialUrl || undefined,
                                            sponsor: opp.sponsor,
                                            deadlineAt: opp.deadlineAt,
                                          })
                                        }
                                        aria-label={
                                          isReminded
                                            ? "Remove deadline reminder"
                                            : "Set deadline reminder"
                                        }
                                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold transition ${
                                          isReminded
                                            ? "border-[#FCBC0C] bg-[#FCBC0C] text-neutral-950"
                                            : "border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                                        }`}
                                      >
                                        <Bell className="h-2.5 w-2.5" />
                                        <span>{isReminded ? "Set" : "Remind"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onToggleSave(opp.id)}
                                        aria-label={
                                          isSaved
                                            ? "Unsave scholarship"
                                            : "Save scholarship"
                                        }
                                        className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold transition ${
                                          isSaved
                                            ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C]"
                                            : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                                        }`}
                                      >
                                        <Bookmark className="h-2.5 w-2.5" />
                                        <span>{isSaved ? "Saved" : "Save"}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleOpenShareModal(match)
                                        }
                                        aria-label="Share scholarship"
                                        className="inline-flex cursor-pointer items-center rounded-full border border-neutral-200 bg-white p-1 text-neutral-700 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                                      >
                                        <Share2 className="h-2.5 w-2.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Inline Interactive Profile Matcher Form right inside the chat */}
                        {msg.showMatchForm && (
                          <form
                            onSubmit={(e) => void runMatch(e, undefined, true)}
                            className="mt-3.5 space-y-3 rounded-2xl border border-amber-200/90 bg-amber-50/40 p-3.5 dark:border-amber-500/30 dark:bg-[#141418]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11px] font-black text-neutral-950 dark:text-white">
                                Personalize your scholarship matches
                              </p>
                              <button
                                type="button"
                                onClick={handleLoadExample}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#A36D00] border border-amber-200 hover:bg-amber-50 dark:bg-neutral-900 dark:border-amber-500/40 dark:text-[#FCBC0C]"
                              >
                                <Wand2 className="h-2.5 w-2.5" />
                                <span>Example</span>
                              </button>
                            </div>

                            {error && (
                              <p
                                role="alert"
                                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-semibold text-rose-800"
                              >
                                {error}
                              </p>
                            )}

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                              <label className="block">
                                <span className="mb-0.5 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                  Country *
                                </span>
                                <input
                                  type="text"
                                  required
                                  value={profile.country}
                                  onChange={(e) =>
                                    setProfile((prev) => ({
                                      ...prev,
                                      country: e.target.value,
                                    }))
                                  }
                                  placeholder="e.g. Nigeria"
                                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                                />
                              </label>

                              <label className="block sm:col-span-1 lg:col-span-2">
                                <span className="mb-0.5 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                  Institution / University
                                </span>
                                <input
                                  type="text"
                                  value={profile.institution}
                                  onChange={(e) =>
                                    setProfile((prev) => ({
                                      ...prev,
                                      institution: e.target.value,
                                    }))
                                  }
                                  placeholder="e.g. FUTA, UNILAG, OAU"
                                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                                />
                              </label>

                              <label className="block">
                                <span className="mb-0.5 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                  Academic Level
                                </span>
                                <select
                                  value={profile.academicLevel}
                                  onChange={(e) =>
                                    setProfile((prev) => ({
                                      ...prev,
                                      academicLevel: e.target.value,
                                    }))
                                  }
                                  className="w-full rounded-xl border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                                >
                                  <option value="">Select level</option>
                                  {ACADEMIC_LEVEL_OPTIONS.map((lvl) => (
                                    <option key={lvl} value={lvl}>
                                      {lvl}
                                    </option>
                                  ))}
                                </select>
                              </label>

                              <label className="block">
                                <span className="mb-0.5 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                  Course of Study
                                </span>
                                <input
                                  type="text"
                                  value={profile.course}
                                  onChange={(e) =>
                                    setProfile((prev) => ({
                                      ...prev,
                                      course: e.target.value,
                                    }))
                                  }
                                  placeholder="e.g. Computer Science"
                                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                                />
                              </label>

                              <div className="block">
                                <span className="mb-0.5 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                  CGPA
                                </span>
                                <div className="flex gap-1.5">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={profile.cgpa}
                                    onChange={(e) =>
                                      setProfile((prev) => ({
                                        ...prev,
                                        cgpa: e.target.value,
                                      }))
                                    }
                                    placeholder="e.g. 4.5"
                                    className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                                  />
                                  <select
                                    aria-label="CGPA Scale"
                                    value={profile.cgpaScale}
                                    onChange={(e) =>
                                      setProfile((prev) => ({
                                        ...prev,
                                        cgpaScale:
                                          e.target.value === "4.00"
                                            ? "4.00"
                                            : "5.00",
                                      }))
                                    }
                                    className="w-20 shrink-0 rounded-xl border border-neutral-200 bg-white px-1.5 py-1.5 text-xs font-bold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                                  >
                                    <option value="5.00">/ 5.00</option>
                                    <option value="4.00">/ 4.00</option>
                                  </select>
                                </div>
                              </div>
                            </div>

                            <div>
                              <span className="mb-1 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                Interests
                              </span>
                              <div className="flex flex-wrap gap-1">
                                {INTEREST_SUGGESTIONS.slice(0, 6).map((chip) => {
                                  const selected = profile.interests
                                    .toLowerCase()
                                    .includes(chip.toLowerCase());
                                  return (
                                    <button
                                      key={chip}
                                      type="button"
                                      onClick={() => toggleInterestChip(chip)}
                                      className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                                        selected
                                          ? "bg-[#FCBC0C] text-neutral-950"
                                          : "border border-neutral-200 bg-white text-neutral-600 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
                                      }`}
                                    >
                                      {chip}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <label className="block">
                              <span className="mb-0.5 block text-[10.5px] font-bold text-neutral-700 dark:text-neutral-300">
                                Preferred Funding
                              </span>
                              <select
                                value={profile.preferredFunding}
                                onChange={(e) =>
                                  setProfile((prev) => ({
                                    ...prev,
                                    preferredFunding: e.target.value,
                                  }))
                                }
                                className="w-full rounded-xl border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
                              >
                                {FUNDING_PREFERENCE_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <button
                                type="button"
                                onClick={handleReset}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[10.5px] font-bold text-neutral-600 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Clear</span>
                              </button>
                              <button
                                type="submit"
                                disabled={loading}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-[11px] font-black text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800 disabled:opacity-60 dark:bg-[#FCBC0C] dark:text-neutral-950"
                              >
                                {loading ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>Matching...</span>
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="h-3.5 w-3.5" />
                                    <span>Find My Matching Scholarships</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {assistantLoading && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-950 p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/icon.svg"
                        alt="Jomvera AI"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <span className="text-[11.5px] font-bold text-neutral-600 dark:text-neutral-400">
                      Jomvera AI
                    </span>
                  </div>
                  {streamingText ? (
                    <div className="min-w-0 py-0.5 text-[15px] leading-[1.65] text-neutral-900 dark:text-[#ECEBE4]">
                      <FormattedAiMessage content={streamingText} streaming />
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-2.5 py-1 text-[13px] font-medium text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5A00D]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5A00D] [animation-delay:120ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#E5A00D] [animation-delay:240ms]" />
                      </span>
                      <span>{streamStep || "Thinking..."}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* AI Matching Results inside scrollable canvas so composer stays pinned */}
          {matches && meta && (
            <div className="mt-6 border-t border-neutral-200/80 pt-5 space-y-4 dark:border-neutral-800">
          {/* Match Cards */}
          {filteredMatches.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center text-xs font-semibold text-neutral-500">
              No opportunities match this filter yet. Save or track an
              opportunity, or switch back to <strong>All Matches</strong>.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredMatches.map((match) => {
                const opp = match.opportunity;
                const isSaved = savedOppIds.includes(opp.id);
                const status = oppStatuses[opp.id] || (isSaved ? "saved" : "not_applied");
                const isExpanded = Boolean(expandedIds[opp.id]);
                const isVerified = match.sourceType === "verified";

                return (
                  <article
                    key={opp.id}
                    className="overflow-hidden rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs transition hover:border-[#FCBC0C] sm:p-5"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      {/* Left Content */}
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-black ${getScoreBadgeClasses(match.matchScore)}`}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Opportunity match: {match.matchScore}%</span>
                          </span>

                          {isVerified ? (
                            <span className="inline-flex flex-wrap items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                              <ShieldCheck className="h-3 w-3" />
                              <span>
                                Independently Verified
                                {opp.linkStatus === "live" ? " · Live" : ""}
                              </span>
                              {opp.lastVerifiedAt && (
                                <span className="font-semibold text-emerald-700/80">
                                  · Checked{" "}
                                  {new Date(
                                    opp.lastVerifiedAt
                                  ).toLocaleDateString("en-NG", {
                                    day: "numeric",
                                    month: "short",
                                  })}
                                </span>
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                              <Sparkles className="h-3 w-3" />
                              <span>AI-Generated Recommendation</span>
                            </span>
                          )}

                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-bold text-neutral-700">
                            {categoryLabelMap.get(opp.aiCategory) ||
                              opp.categoryLabel}
                          </span>
                        </div>

                        {(() => {
                          const visual = resolveOpportunityVisual({
                            mediaImage: opp.mediaImage,
                            aiCategory: opp.aiCategory,
                            title: opp.title,
                            sponsor: opp.sponsor,
                            sourceUrl: opp.sourceUrl,
                          });
                          return (
                            <div className="flex items-start gap-3">
                              <OpportunityLogoTile
                                visual={visual}
                                alt={`${opp.sponsor} logo`}
                                size="md"
                              />
                              <div className="min-w-0">
                                <h3 className="text-base font-extrabold leading-snug text-neutral-950 sm:text-lg">
                                  {opp.title}
                                </h3>
                                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-neutral-500">
                                  <span>{opp.sponsor}</span>
                                  {visual.providerDomain && (
                                    <>
                                      <span>·</span>
                                      <span className="text-[#A36D00]">
                                        {visual.providerDomain}
                                      </span>
                                    </>
                                  )}
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3 text-[#E5A00D]" />
                                    {opp.location}
                                  </span>
                                </p>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Match Score Bar */}
                        <div className="max-w-md">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${getScoreBarColor(match.matchScore)}`}
                              style={{ width: `${match.matchScore}%` }}
                            />
                          </div>
                        </div>

                        {/* Eligibility Explanation */}
                        <p className="rounded-2xl bg-[#FAFAF8] px-3.5 py-2.5 text-xs font-medium leading-relaxed text-neutral-700 dark:bg-neutral-900 dark:text-neutral-200">
                          <GraduationCap className="mr-1.5 inline h-3.5 w-3.5 text-[#E5A00D]" />
                          {match.eligibilityExplanation}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                            {opp.reward}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 px-2.5 py-1 text-neutral-600">
                            <Clock className="h-3 w-3 text-[#E5A00D]" />
                            {opp.deadline}
                          </span>
                        </div>
                      </div>

                      {/* Right Actions & Tracker */}
                      <div className="flex shrink-0 flex-col gap-2 lg:w-52">
                        <button
                          type="button"
                          onClick={() => onSelectOpportunity(opp)}
                          className="w-full cursor-pointer rounded-xl bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800"
                        >
                          View Details &amp; Apply
                        </button>

                        {(() => {
                          const officialLink = resolveOfficialSiteUrl({
                            sourceUrl: opp.sourceUrl,
                            title: opp.title,
                            sponsor: opp.sponsor,
                          });
                          if (!officialLink) return null;
                          return (
                            <a
                              href={officialLink.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#FCBC0C] bg-amber-50/70 px-4 py-2 text-xs font-extrabold text-neutral-950 transition hover:bg-amber-100 dark:text-[#FCBC0C]"
                            >
                              <span>
                                {officialLink.isDirect
                                  ? "Official Site"
                                  : "Find Official Site"}
                              </span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          );
                        })()}

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleSave(opp.id)}
                            aria-pressed={isSaved}
                            className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border p-2 transition ${
                              isSaved
                                ? "border-[#FCBC0C] bg-amber-50 text-[#C68400]"
                                : "border-neutral-200 bg-white text-neutral-500 hover:border-neutral-950"
                            }`}
                            title={isSaved ? "Saved" : "Save opportunity"}
                          >
                            <Bookmark className="h-4 w-4" />
                          </button>
                          {(() => {
                            const hasReminder = reminders.some(
                              (r) => r.id === opp.id
                            );
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  toggleDeadlineReminder({
                                    id: opp.id,
                                    title: opp.title,
                                    sponsor: opp.sponsor,
                                    deadline: opp.deadline,
                                    deadlineAt: opp.deadlineAt,
                                    sourceUrl: opp.sourceUrl,
                                  })
                                }
                                aria-pressed={hasReminder}
                                title={
                                  hasReminder
                                    ? "Remove deadline reminder"
                                    : "Set deadline reminder"
                                }
                                className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-xl border p-2 transition ${
                                  hasReminder
                                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                                    : "border-neutral-200 bg-white text-neutral-500 hover:border-[#FCBC0C]"
                                }`}
                              >
                                {hasReminder ? (
                                  <BellRing className="h-4 w-4" />
                                ) : (
                                  <Bell className="h-4 w-4" />
                                )}
                              </button>
                            );
                          })()}
                          <select
                            aria-label="Application tracking status"
                            value={status}
                            onChange={(e) =>
                              onUpdateStatus(
                                opp.id,
                                e.target.value as ApplicationTrackStatus
                              )
                            }
                            className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-2.5 py-2 text-[11px] font-bold outline-none focus:border-neutral-950"
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                Track: {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            void askJomveraAi("Why do I qualify?", match);
                            document
                              .getElementById("jomvera-ai-assistant")
                              ?.scrollIntoView({
                                behavior: "smooth",
                                block: "center",
                              });
                          }}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2 text-[11px] font-extrabold text-amber-950 transition hover:bg-amber-100 dark:border-amber-500/30 dark:text-[#FCBC0C]"
                        >
                          <MessageSquareText className="h-3.5 w-3.5 text-[#E5A00D]" />
                          <span>Ask Jomvera AI</span>
                        </button>

                        {/* Quick AI Toolkit: SOP, Referee Email, Checklist PDF & Share */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleDraftInlineInChat(match, "sop")
                            }
                            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-2 py-1.5 text-[10.5px] font-bold text-neutral-800 hover:border-neutral-950"
                          >
                            <FileText className="h-3 w-3 text-[#E5A00D]" />
                            <span>Draft SOP</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleDraftInlineInChat(match, "referee_email")
                            }
                            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-2 py-1.5 text-[10.5px] font-bold text-neutral-800 hover:border-neutral-950"
                          >
                            <Mail className="h-3 w-3 text-[#E5A00D]" />
                            <span>Referee Email</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void exportOpportunityChecklistPdf(match, profile)
                            }
                            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-2 py-1.5 text-[10.5px] font-bold text-neutral-800 hover:border-neutral-950"
                          >
                            <Download className="h-3 w-3 text-[#E5A00D]" />
                            <span>Checklist PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenShareModal(match)}
                            className={`inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 py-1.5 text-[10.5px] font-bold transition ${
                              sharedOppIds[opp.id]
                                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                                : "border-neutral-200 bg-[#FAFAF8] text-neutral-800 hover:border-[#FCBC0C]"
                            }`}
                          >
                            {sharedOppIds[opp.id] ? (
                              <Check className="h-3 w-3" />
                            ) : (
                              <Share2 className="h-3 w-3 text-[#E5A00D]" />
                            )}
                            <span>
                              {sharedOppIds[opp.id] ? "Shared!" : "Share"}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompareId(opp.id)}
                            aria-pressed={compareIds.includes(opp.id)}
                            className={`col-span-2 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[10.5px] font-extrabold transition ${
                              compareIds.includes(opp.id)
                                ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C]"
                                : "border-amber-200 bg-amber-50/50 text-amber-950 hover:border-[#FCBC0C]"
                            }`}
                          >
                            <Scale className="h-3 w-3" />
                            <span>
                              {compareIds.includes(opp.id)
                                ? `Selected to Compare (${compareIds.length}/3)`
                                : "Compare Side-by-Side"}
                            </span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleExpand(opp.id)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-extrabold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
                        >
                          <span>
                            {isExpanded
                              ? "Hide 6-Point Evaluation"
                              : "Show 6-Point Evaluation"}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expandable 6-Point Criteria Breakdown */}
                    {isExpanded && (
                      <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-neutral-100 pt-4 sm:grid-cols-2 lg:grid-cols-3">
                        {match.criteria.map((criterion, idx) => (
                          <div
                            key={criterion.id}
                            className="rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-neutral-900">
                                {criterion.status === "match" ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                ) : criterion.status === "partial" ? (
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
                                ) : (
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                                )}
                                <span>
                                  {idx + 1}. {criterion.label}
                                </span>
                              </span>
                              <span className="shrink-0 text-[10px] font-black text-neutral-500">
                                {criterion.score}/{criterion.maxScore}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
                              {criterion.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
            </div>
          )}
          </div>
        </div>

        {/* Claude Mobile Floating Rounded Composer Card */}
        <div className="shrink-0 bg-gradient-to-t from-[#FAF9F5] via-[#FAF9F5]/95 to-transparent px-3 pb-[92px] pt-2 sm:px-5 lg:pb-5 dark:from-[#141413] dark:via-[#141413]/95">
          <div className="mx-auto w-full max-w-3xl">
            {assistantError && (
              <p
                role="alert"
                className="mb-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                {assistantError}
              </p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askJomveraAi();
              }}
              className="rounded-[26px] border border-neutral-200/90 bg-white px-3.5 pb-2.5 pt-3 shadow-[0_6px_28px_rgba(20,20,19,0.06)] transition focus-within:border-neutral-300 focus-within:shadow-[0_10px_36px_rgba(20,20,19,0.09)] dark:border-neutral-800 dark:bg-[#20201E] dark:focus-within:border-neutral-700"
            >
              <input
                id="jomvera-ai-file-input"
                ref={docInputRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,application/pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleReviewUploadedFile(file);
                }}
              />
              <textarea
                id="jomvera-ai-question-input"
                ref={textareaRef}
                rows={1}
                value={assistantQuestion}
                onChange={(e) => setAssistantQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!assistantLoading && assistantQuestion.trim()) {
                      void askJomveraAi();
                    }
                  }
                }}
                placeholder={
                  voiceListening
                    ? "Listening... speak now"
                    : "How can I help you today?"
                }
                className="max-h-36 min-h-[28px] w-full resize-none bg-transparent px-1 text-[15px] font-normal leading-relaxed text-neutral-950 outline-none placeholder:text-neutral-400 dark:text-[#F4F3EE] dark:placeholder:text-neutral-500"
              />
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={assistantLoading}
                    onClick={handleOpenFilePicker}
                    aria-label="Upload PDF, image, or document for Jomvera AI"
                    title="Upload file"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-100/95 text-neutral-800 ring-1 ring-neutral-950/[0.06] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-all duration-150 hover:bg-neutral-950 hover:text-[#FCBC0C] hover:ring-neutral-950 hover:shadow-[0_3px_10px_rgba(0,0,0,0.12)] active:scale-[0.94] disabled:opacity-50 dark:bg-white/[0.08] dark:text-neutral-100 dark:ring-white/[0.1] dark:hover:bg-[#FCBC0C] dark:hover:text-neutral-950"
                  >
                    <Plus className="h-[18px] w-[18px]" strokeWidth={2} />
                  </button>
                  {onOpenMockInterview && (
                    <button
                      type="button"
                      onClick={onOpenMockInterview}
                      className="hidden cursor-pointer items-center gap-1.5 rounded-full bg-neutral-100/80 px-3 py-1.5 text-[11.5px] font-semibold text-neutral-700 ring-1 ring-neutral-950/[0.05] transition-all duration-150 hover:bg-neutral-950 hover:text-[#FCBC0C] hover:ring-neutral-950 active:scale-[0.96] sm:inline-flex dark:bg-white/[0.06] dark:text-neutral-200 dark:ring-white/[0.09] dark:hover:bg-[#FCBC0C] dark:hover:text-neutral-950"
                    >
                      <Mic className="h-3.5 w-3.5" strokeWidth={1.9} />
                      <span>Mock Interview</span>
                    </button>
                  )}
                  {reminders.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowRemindersDrawer((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-300/70 transition-all duration-150 hover:bg-amber-100 active:scale-[0.95] dark:bg-amber-500/15 dark:text-[#FCBC0C] dark:ring-amber-500/30"
                    >
                      <Bell className="h-3 w-3" strokeWidth={2} />
                      <span>{reminders.length}</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    aria-label={
                      voiceListening ? "Stop voice input" : "Speak to Jomvera AI"
                    }
                    title={voiceListening ? "Stop listening" : "Voice message"}
                    className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-150 active:scale-[0.94] ${
                      voiceListening
                        ? "animate-pulse bg-rose-500 text-white ring-4 ring-rose-500/25 shadow-[0_4px_14px_rgba(244,63,94,0.35)]"
                        : "bg-neutral-100/90 text-neutral-700 ring-1 ring-neutral-950/[0.06] hover:bg-neutral-200/80 hover:text-neutral-950 dark:bg-white/[0.08] dark:text-neutral-200 dark:ring-white/[0.1] dark:hover:bg-white/[0.15]"
                    }`}
                  >
                    {voiceListening ? (
                      <MicOff className="h-[17px] w-[17px]" strokeWidth={1.9} />
                    ) : (
                      <Mic className="h-[17px] w-[17px]" strokeWidth={1.9} />
                    )}
                  </button>
                  <button
                    type="submit"
                    disabled={assistantLoading || !assistantQuestion.trim()}
                    aria-label="Send message to Jomvera AI"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C] shadow-[0_4px_12px_rgba(0,0,0,0.2)] transition-all duration-150 hover:scale-[1.04] hover:bg-neutral-800 active:scale-[0.94] disabled:cursor-not-allowed disabled:bg-neutral-200/80 disabled:text-neutral-400 disabled:shadow-none dark:bg-[#FCBC0C] dark:text-neutral-950 dark:shadow-[0_4px_14px_rgba(252,188,12,0.28)] dark:hover:bg-[#e5aa06] dark:disabled:bg-white/[0.08] dark:disabled:text-neutral-500"
                  >
                    {assistantLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </div>

      {shareToast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] shadow-lg"
        >
          {shareToast}
        </div>
      )}

      {compareMatches.length > 0 && !showCompareModal && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-amber-300 bg-neutral-950 px-4 py-2 text-xs font-extrabold text-white shadow-xl">
          <Scale className="h-4 w-4 text-[#FCBC0C]" />
          <span>{compareMatches.length} selected</span>
          <button
            type="button"
            disabled={compareMatches.length < 2}
            onClick={() => setShowCompareModal(true)}
            className="cursor-pointer rounded-full bg-[#FCBC0C] px-3.5 py-1 text-[11px] font-black text-neutral-950 transition hover:bg-[#e5aa06] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {compareMatches.length < 2 ? "Pick 1 more" : "Compare Now"}
          </button>
          <button
            type="button"
            onClick={() => setCompareIds([])}
            className="cursor-pointer text-[11px] font-bold text-neutral-400 hover:text-white"
          >
            Clear
          </button>
        </div>
      )}

      {showCompareModal && compareMatches.length >= 2 && (
        <ScholarshipCompareModal
          matches={compareMatches}
          profile={profile}
          onClose={() => setShowCompareModal(false)}
        />
      )}

      <ShareScholarshipModal
        match={shareModalMatch}
        onClose={() => setShareModalMatch(null)}
        onSharedToFeed={(oppId) => {
          setSharedOppIds((prev) => ({ ...prev, [oppId]: true }));
          setShareToast("Shared to Jomvera Feed!");
          setTimeout(() => setShareToast(""), 3000);
        }}
      />
    </section>
  );
}
