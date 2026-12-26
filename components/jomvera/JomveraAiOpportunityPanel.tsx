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
import {
  CvStatementReviewModal,
  DraftDocumentModal,
  ShareScholarshipModal,
} from "@/components/jomvera/AiToolsModals";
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
  Info,
  MessageSquareText,
  Send,
  Bell,
  BellRing,
  Briefcase,
  FileText,
  Search,
  Target,
  Copy,
  Check,
  Download,
  Mail,
  Share2,
  Scale,
  Globe,
  PenLine,
} from "lucide-react";

interface JomveraAiOpportunityPanelProps {
  savedOppIds: string[];
  oppStatuses: Record<string, ApplicationTrackStatus>;
  onToggleSave: (id: string) => void;
  onUpdateStatus: (id: string, status: ApplicationTrackStatus) => void;
  onSelectOpportunity: (opp: OpportunityItem) => void;
  defaultOpen?: boolean;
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
  country: "Nigeria",
  institution: "",
  academicLevel: "300 level",
  course: "",
  cgpa: "",
  cgpaScale: "5.00",
  interests: "",
  preferredFunding: FUNDING_PREFERENCE_OPTIONS[0],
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
  answer?: AssistantAnswer;
  intent?: ChatIntent;
  showMatchForm?: boolean;
  scholarships?: AiOpportunityMatch[];
};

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

function detectChatIntent(question: string): ChatIntent {
  const q = question.toLowerCase();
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

export default function JomveraAiOpportunityPanel({
  savedOppIds,
  oppStatuses,
  onToggleSave,
  onUpdateStatus,
  onSelectOpportunity,
}: JomveraAiOpportunityPanelProps) {
  const [profile, setProfile] = useState<StudentAiProfile>(() =>
    socialStore.getAiOppProfile<StudentAiProfile>(EMPTY_PROFILE)
  );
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
        if (data.profile && (data.profile.course || data.profile.institution)) {
          setProfile(data.profile);
          socialStore.saveAiOppProfile(data.profile);
        }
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

  // Modal & Utility States
  const [showCvReviewer, setShowCvReviewer] = useState(false);
  const [draftState, setDraftState] = useState<{
    match: AiOpportunityMatch;
    kind: "sop" | "referee_email";
  } | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [shareModalMatch, setShareModalMatch] =
    useState<AiOpportunityMatch | null>(null);
  const [sharedOppIds, setSharedOppIds] = useState<Record<string, boolean>>({});
  const [shareToast, setShareToast] = useState<string>("");
  const [streamStep, setStreamStep] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: "user" | "assistant"; content: string }>
  >([]);

  // Interactive Ask Jomvera AI Assistant
  const [assistantQuestion, setAssistantQuestion] = useState("");
  const [assistantTargetOppId, setAssistantTargetOppId] = useState<string>("");
  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const chatThreadRef = useRef<HTMLDivElement | null>(null);

  // Keep the newest chat message in view (scrolls the thread, not the page)
  useEffect(() => {
    const el = chatThreadRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages.length, assistantLoading]);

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
        "Ask Jomvera AI why you qualify, what documents you need, or how to prepare your application."
      );
      return;
    }

    const target = targetMatchOverride ?? activeAssistantMatch;
    if (targetMatchOverride) setAssistantTargetOppId(targetMatchOverride.opportunity.id);

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: q },
    ]);
    setAssistantQuestion("");
    setAssistantError("");
    setAssistantLoading(true);
    setStreamStep("Searching live opportunities...");
    const intent = detectChatIntent(q);
    const wantsScholarshipCards =
      intent === "scholarships" ||
      intent === "eligibility" ||
      intent === "abroad" ||
      intent === "deadlines" ||
      intent === "careers";
    const profileIncomplete = !profile.course.trim() || !profile.cgpa.trim();
    const matchPromise = wantsScholarshipCards
      ? fetchMatchingOpportunities(profile).catch(() => null)
      : Promise.resolve(null);
    try {
      const res = await fetch("/api/opportunities/ai-assistant?stream=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          profile,
          history: chatHistory.slice(-6),
          opportunity: target
            ? {
                title: target.opportunity.title,
                sponsor: target.opportunity.sponsor,
                reward: target.opportunity.reward,
                location: target.opportunity.location,
                deadline: target.opportunity.deadline,
                eligibility: target.opportunity.eligibility,
                highlights: target.opportunity.highlights,
                verifiedSource: target.sourceType === "verified",
                matchScore: target.matchScore,
                sourceUrl: target.opportunity.sourceUrl,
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
                  chunks?: number;
                  payload?: Record<string, unknown>;
                  error?: string;
                };
                if (evt.type === "progress") {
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

      const headingStr =
        typeof data.heading === "string" ? data.heading : "Jomvera AI Guidance";
      const bulletsArr = Array.isArray(data.bullets)
        ? (data.bullets as string[])
        : [];
      const tipStr = typeof data.tip === "string" ? data.tip : "";
      const sources = Array.isArray(data.sources)
        ? (data.sources as Array<{ title: string; url: string }>)
        : [];
      const askedProviderDomain = matchKnownProviderDomain(q, headingStr);
      const targetProviderDomain = target
        ? matchKnownProviderDomain(
            target.opportunity.sponsor,
            target.opportunity.title,
            target.opportunity.sourceUrl
          )
        : null;
      const askedDifferentProvider = Boolean(
        askedProviderDomain && askedProviderDomain !== targetProviderDomain
      );

      const resolvedVisual =
        target && !askedDifferentProvider
          ? resolveOpportunityVisual({
              mediaImage: target.opportunity.mediaImage,
              aiCategory: target.opportunity.aiCategory,
              title: target.opportunity.title,
              sponsor: target.opportunity.sponsor,
              sourceUrl: target.opportunity.sourceUrl,
              question: q,
              sources,
            })
          : resolveOpportunityVisual({
              title: headingStr || q,
              sourceUrl: askedProviderDomain
                ? `https://${askedProviderDomain}`
                : undefined,
              question: q,
              sources,
              aiCategory: "scholarships",
            });

      const answer: AssistantAnswer = {
        question: typeof data.question === "string" ? data.question : q,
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
          text: headingStr,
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
            content: `${headingStr}: ${bulletsArr.slice(0, 3).join(" | ")}`,
          },
        ].slice(-8)
      );
    } catch (err: unknown) {
      setAssistantError(
        err instanceof Error
          ? err.message
          : "Unable to get a response from Jomvera AI."
      );
    } finally {
      setAssistantLoading(false);
      setStreamStep("");
    }
  };

  const handleCopyAssistantAnswer = async (msg: ChatMessage) => {
    if (!msg.answer) return;
    const text = [
      msg.answer.heading,
      ...msg.answer.bullets.map((b) => `• ${b}`),
      msg.answer.tip ? `Tip: ${msg.answer.tip}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(msg.id);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setChatHistory([]);
    setAssistantError("");
    setAssistantQuestion("");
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
        label: intent === "cv" ? "Review my CV (upload PDF)" : "Review my statement",
        icon: FileText,
        onClick: () => setShowCvReviewer(true),
      });
    }
    if (intent === "sop" && activeAssistantMatch) {
      actions.push({
        id: "draft-sop",
        label: `Draft A4 SOP for ${activeAssistantMatch.opportunity.shortTitle}`,
        icon: PenLine,
        onClick: () => setDraftState({ match: activeAssistantMatch, kind: "sop" }),
      });
    }
    if (intent === "referee" && activeAssistantMatch) {
      actions.push({
        id: "draft-referee",
        label: "Draft referee email",
        icon: Mail,
        onClick: () =>
          setDraftState({ match: activeAssistantMatch, kind: "referee_email" }),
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
      className="overflow-hidden rounded-3xl border border-amber-200/90 bg-white shadow-sm dark:border-neutral-800"
    >
      {/* Top Banner */}
      <div className="border-b border-amber-200/70 bg-gradient-to-r from-amber-50 via-[#FAFAF8] to-amber-50/70 px-4 py-4 sm:px-6 sm:py-5 dark:border-neutral-800 dark:from-[#1b1810] dark:via-[#141418] dark:to-[#1b1810]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-neutral-950 text-[#FCBC0C] shadow-xs">
              <Sparkles className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                  Jomvera AI · Pillar 1
                </span>
                <span className="rounded-full border border-neutral-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-neutral-700 dark:border-neutral-700 dark:text-neutral-300">
                  Free for All Students
                </span>
              </div>
              <h2 className="mt-1.5 text-base font-extrabold tracking-tight text-neutral-950 sm:text-xl">
                AI-Powered Student Opportunity Discovery
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-600 sm:text-sm">
                Complete your academic profile and Jomvera AI evaluates
                scholarships, grants, fellowships, internships, startup
                programmes, and competitions against 6 eligibility criteria.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadExample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3.5 py-2 text-[11px] font-extrabold text-amber-950 transition hover:bg-amber-50 dark:border-amber-500/40 dark:bg-neutral-900 dark:text-[#FCBC0C]"
            >
              <Wand2 className="h-3.5 w-3.5 text-[#E5A00D]" />
              <span>Try Example (FUTA 300L)</span>
            </button>
          </div>
        </div>

        {/* 7 Interactive Jomvera AI Capabilities */}
        <div className="mt-4 grid grid-cols-1 gap-2 min-[460px]:grid-cols-2 lg:grid-cols-4">
          {[
            {
              id: "match",
              icon: Target,
              label: "Scholarship & grant matching",
              hint: "Open quick matcher in chat",
              onClick: () => openInlineMatchForm(),
            },
            {
              id: "eligibility",
              icon: CheckCircle2,
              label: "Academic eligibility analysis",
              hint: "Check my fit & CGPA",
              onClick: () => {
                void askJomveraAi("Analyze my academic eligibility for Nigerian and international scholarships based on my profile.");
                document.getElementById("jomvera-ai-assistant")?.scrollIntoView({ behavior: "smooth", block: "center" });
              },
            },
            {
              id: "recommend",
              icon: Sparkles,
              label: "Opportunity recommendations",
              hint: "Discover top awards",
              onClick: () => {
                void askJomveraAi("Find the best scholarships, grants, fellowships, and competitions for me right now.");
                document.getElementById("jomvera-ai-assistant")?.scrollIntoView({ behavior: "smooth", block: "center" });
              },
            },
            {
              id: "autohunt",
              icon: BellRing,
              label: autoHuntEnabled ? "Auto-Hunt Alerts: ON" : "Auto-Hunt Alerts: OFF",
              hint: autoHuntSaving
                ? "Saving..."
                : autoHuntEnabled
                  ? "Watching for 80%+ matches"
                  : "Push me new matches",
              onClick: () => void handleToggleAutoHunt(),
            },
            {
              id: "deadlines",
              icon: Bell,
              label: "Deadline tracking & reminders",
              hint: `${reminders.length} active ${reminders.length === 1 ? "reminder" : "reminders"}`,
              onClick: () => setShowRemindersDrawer((prev) => !prev),
            },
            {
              id: "cv",
              icon: FileText,
              label: "CV & personal statement review",
              hint: "Upload PDF or paste text",
              onClick: () => setShowCvReviewer(true),
            },
            {
              id: "careers",
              icon: Briefcase,
              label: "Internship & career guidance",
              hint: "Roles for my course",
              onClick: () => {
                void askJomveraAi("Recommend paid internships, remote roles, and career pathways matching my course and interests.");
                document.getElementById("jomvera-ai-assistant")?.scrollIntoView({ behavior: "smooth", block: "center" });
              },
            },
            {
              id: "search",
              icon: Search,
              label: "Intelligent search & discovery",
              hint: "Ask anything live",
              onClick: () => {
                const input = document.getElementById("jomvera-ai-question-input");
                input?.scrollIntoView({ behavior: "smooth", block: "center" });
                window.setTimeout(() => (input as HTMLInputElement | null)?.focus(), 180);
              },
            },
          ].map((cap) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.id}
                type="button"
                onClick={cap.onClick}
                className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-amber-200/80 bg-white/90 px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-[#FCBC0C] hover:shadow-xs dark:border-neutral-700"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-extrabold text-neutral-950">
                    {cap.label}
                  </span>
                  <span className="block truncate text-[10px] font-semibold text-neutral-500">
                    {cap.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Tracked Deadline Reminders Drawer */}
        {showRemindersDrawer && (
          <div id="jomvera-ai-reminders" className="mt-3 rounded-2xl border border-amber-200 bg-white p-3.5 shadow-2xs dark:border-neutral-700">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-neutral-950">
                <Bell className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Saved Application Deadline Reminders ({reminders.length})</span>
              </p>
              <button
                type="button"
                onClick={() => setShowRemindersDrawer(false)}
                className="cursor-pointer text-[10px] font-bold text-neutral-500 hover:text-neutral-950"
              >
                Close
              </button>
            </div>
            {reminders.length === 0 ? (
              <p className="mt-2 text-[11px] text-neutral-500">
                No deadline reminders set yet. Generate matches below and click
                the bell icon on any scholarship or grant to track its deadline.
              </p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {reminders.map((rem) => (
                  <li
                    key={rem.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#FAFAF8] px-3 py-2 text-[11px]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-neutral-950">
                        {rem.title}
                      </p>
                      <p className="font-semibold text-[#A36D00]">
                        {rem.deadline}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {rem.url && (
                        <a
                          href={rem.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full border border-[#FCBC0C] bg-white px-2.5 py-1 text-[10px] font-extrabold text-neutral-900"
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
                        className="cursor-pointer rounded-full bg-neutral-200 px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:bg-rose-100 hover:text-rose-700"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Jomvera AI Chatbot — guided prompts + multi-turn conversation */}
      <div
        id="jomvera-ai-assistant"
        className="border-t border-amber-200/70 bg-gradient-to-br from-amber-50/50 via-white to-[#FAFAF8] dark:border-neutral-800 dark:from-[#181611] dark:via-[#141418] dark:to-[#111114]"
      >
        {/* Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/60 px-4 py-3 sm:px-6 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950 shadow-2xs">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-black text-neutral-950 sm:text-sm dark:text-white">
                Jomvera AI Chat
              </p>
              <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                Pick a prompt below or ask anything about scholarships, CVs, SOPs &amp; careers
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeAssistantMatch && (
              <span className="inline-flex max-w-[230px] items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-700 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
                <span className="truncate">
                  Context: {activeAssistantMatch.opportunity.shortTitle} (
                  {activeAssistantMatch.matchScore}%)
                </span>
              </span>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-extrabold text-neutral-800 transition hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-[#FCBC0C]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>New chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Chat Thread */}
        <div
          ref={chatThreadRef}
          className="max-h-[680px] min-h-[260px] space-y-4 overflow-y-auto px-4 py-5 sm:px-6"
        >
          {messages.length === 0 && !assistantLoading ? (
            <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-8">
              {/* Left: Welcome Heading + Guided Prompt Cards */}
              <div className="lg:col-span-6">
                <div className="mb-4 text-center lg:text-left">
                  <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#A36D00] dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                    <Sparkles className="h-3 w-3" />
                    <span>30-Second AI Demo</span>
                  </span>
                  <h3 className="text-lg font-black leading-tight text-neutral-950 sm:text-2xl dark:text-white">
                    What can Jomvera AI help you with?
                  </h3>
                  <p className="mt-1.5 text-xs font-medium leading-relaxed text-neutral-600 sm:text-sm dark:text-neutral-400">
                    Tap a prompt or click the preview cards to check
                    eligibility, view verified scholarships, and draft your A4
                    SOP in PDF or Word.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CHAT_PROMPTS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={assistantLoading}
                        onClick={() => void askJomveraAi(item.prompt)}
                        className="group flex cursor-pointer items-start gap-2.5 rounded-2xl border border-neutral-200/90 bg-white p-3 text-left shadow-2xs transition hover:-translate-y-0.5 hover:border-[#FCBC0C] hover:bg-amber-50/40 disabled:opacity-60 dark:border-neutral-800 dark:bg-[#1b1b20] dark:hover:border-[#FCBC0C] dark:hover:bg-[#232018]"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#A36D00] transition group-hover:bg-[#FCBC0C] group-hover:text-neutral-950 dark:bg-amber-500/15 dark:text-[#FCBC0C]">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-extrabold leading-snug text-neutral-950 dark:text-white">
                            {item.label}
                          </span>
                          <span className="mt-0.5 block text-[10.5px] font-medium leading-snug text-neutral-500 dark:text-neutral-400">
                            {item.hint}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right: Live Interactive Demo Flyer Showcase (MTN, NNPC & A4 SOP) */}
              <div className="relative pb-4 lg:col-span-6">
                <div className="pointer-events-none absolute -inset-2 rounded-[2rem] bg-gradient-to-br from-[#FCBC0C]/20 via-transparent to-emerald-400/15 blur-xl" />

                <div className="relative overflow-hidden rounded-3xl border border-amber-200/80 bg-white shadow-lg dark:border-neutral-700 dark:bg-[#1b1b20]">
                  {/* Showcase Top Bar */}
                  <div className="flex items-center justify-between border-b border-amber-100 bg-[#FFFDF5] px-4 py-3 dark:border-neutral-800 dark:bg-[#211e15]">
                    <div className="flex items-center gap-2 text-xs font-black text-neutral-950 sm:text-sm dark:text-white">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <span>Jomvera AI</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Verified Matches
                    </span>
                  </div>

                  {/* Showcase Body */}
                  <div className="space-y-3 bg-[#FAFAF8] p-4 dark:bg-[#141418]">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          void askJomveraAi(
                            "Find scholarships matching 4.2 CGPA in Engineering"
                          )
                        }
                        className="max-w-[88%] cursor-pointer rounded-2xl rounded-br-sm bg-neutral-950 px-3.5 py-2 text-left text-[11.5px] font-bold text-white shadow-sm transition hover:bg-neutral-800 sm:text-xs dark:bg-[#FCBC0C] dark:text-neutral-950"
                      >
                        Scholarships matching 4.2 CGPA in Engineering
                      </button>
                    </div>

                    <div className="space-y-2.5 rounded-2xl rounded-tl-sm border border-amber-200/80 bg-white p-3 shadow-2xs dark:border-neutral-700 dark:bg-[#1b1b20]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-neutral-950 dark:text-white">
                          Eligible Scholarships Found
                        </span>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                          Checked in 30s
                        </span>
                      </div>

                      {/* MTN Scholarship Card */}
                      <button
                        type="button"
                        onClick={() =>
                          void askJomveraAi(
                            "Tell me about the MTN Foundation Science & Technology Scholarship eligibility, deadline, and how to apply with a 4.2 CGPA in Engineering."
                          )
                        }
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-[#FAFAF8] p-2.5 text-left transition hover:border-[#FCBC0C] hover:bg-amber-50/40 dark:border-neutral-700 dark:bg-[#141418] dark:hover:border-[#FCBC0C]"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFCC00] text-[10px] font-black tracking-tight text-neutral-950 shadow-2xs">
                          MTN
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-extrabold text-neutral-950 dark:text-white">
                            MTN Science &amp; Tech Scholarship
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                              94% Match
                            </span>
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                              <ShieldCheck className="h-2.5 w-2.5" />
                              Verified
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              4.2 CGPA Qualifies
                            </span>
                          </span>
                        </span>
                      </button>

                      {/* NNPC Scholarship Card */}
                      <button
                        type="button"
                        onClick={() =>
                          void askJomveraAi(
                            "Tell me about the NNPC / JV Undergraduate Scholarship eligibility, deadline, and how to apply for Engineering students."
                          )
                        }
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-neutral-200 bg-[#FAFAF8] p-2.5 text-left transition hover:border-[#FCBC0C] hover:bg-amber-50/40 dark:border-neutral-700 dark:bg-[#141418] dark:hover:border-[#FCBC0C]"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#006837] text-[9.5px] font-black tracking-tight text-white shadow-2xs">
                          NNPC
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-extrabold text-neutral-950 dark:text-white">
                            NNPC / JV Undergraduate Award
                          </span>
                          <span className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                              91% Match
                            </span>
                            <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                              <ShieldCheck className="h-2.5 w-2.5" />
                              Verified
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-2.5 w-2.5" />
                              Engineering Fit
                            </span>
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Floating A4 SOP Preview Card — opens real PDF/DOCX drafter */}
                <button
                  type="button"
                  onClick={() =>
                    setDraftState({
                      match: activeAssistantMatch || SHOWCASE_MTN_MATCH,
                      kind: "sop",
                    })
                  }
                  className="relative z-10 -mt-3 ml-auto block w-[86%] cursor-pointer rounded-2xl border-2 border-[#FCBC0C] bg-white p-3.5 text-left shadow-xl transition hover:rotate-0 hover:-translate-y-0.5 sm:w-[80%] sm:rotate-[1.2deg] dark:bg-white dark:text-neutral-950"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#FCBC0C] pb-2">
                    <span className="flex min-w-0 items-center gap-1.5 text-[11px] font-black text-neutral-950">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#A36D00]" />
                      <span className="truncate">
                        A4 Statement of Purpose — Engineering
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-black text-[#A36D00]">
                      READY
                    </span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <div className="h-1.5 w-2/5 rounded-full bg-[#FCBC0C]" />
                    <div className="h-1.5 w-[94%] rounded-full bg-neutral-400/70" />
                    <div className="h-1.5 w-[88%] rounded-full bg-neutral-200" />
                    <div className="h-1.5 w-[95%] rounded-full bg-neutral-200" />
                  </div>
                  <div className="mt-2.5 flex items-center gap-1.5">
                    <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[9.5px] font-black text-rose-800">
                      PDF · A4
                    </span>
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[9.5px] font-black text-blue-800">
                      .DOCX
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-neutral-950 px-2.5 py-0.5 text-[9.5px] font-black text-[#FCBC0C]">
                      <Sparkles className="h-2.5 w-2.5" />
                      Drafted in 30s
                    </span>
                  </div>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-neutral-950 px-4 py-2.5 text-xs font-semibold leading-relaxed text-white shadow-2xs sm:max-w-[75%] sm:text-[13px] dark:bg-[#FCBC0C] dark:text-neutral-950">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                const answer = msg.answer;
                const actions = getChatActions(msg.intent);
                return (
                  <div key={msg.id} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 max-w-[90%] flex-1 overflow-hidden rounded-2xl rounded-tl-sm border border-amber-200/80 bg-white shadow-2xs sm:max-w-[85%] dark:border-neutral-700 dark:bg-[#1b1b20]">
                      {answer?.opportunityVisual && (
                        <OpportunityAnswerBanner
                          visual={answer.opportunityVisual}
                          title={answer.opportunityTitle}
                          sponsor={answer.opportunitySponsor}
                          reward={answer.opportunityReward}
                          fallbackHeading={answer.heading}
                        />
                      )}
                      <div className="p-3.5 sm:p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-extrabold text-neutral-950 sm:text-sm dark:text-white">
                              {answer?.heading || msg.text}
                            </p>
                            {answer?.poweredBy === "gemini" && (
                              <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-[#FCBC0C]">
                                Gemini AI
                              </span>
                            )}
                          </div>
                          {answer && (
                            <button
                              type="button"
                              onClick={() => void handleCopyAssistantAnswer(msg)}
                              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-2.5 py-1 text-[10px] font-bold text-neutral-700 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
                            >
                              {copiedMessageId === msg.id ? (
                                <Check className="h-3 w-3 text-emerald-600" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>
                                {copiedMessageId === msg.id ? "Copied" : "Copy"}
                              </span>
                            </button>
                          )}
                        </div>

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
                                          setDraftState({ match, kind: "sop" })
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
                );
              })}

              {assistantLoading && (
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm border border-amber-200/80 bg-white px-4 py-3 text-xs font-bold text-neutral-700 shadow-2xs dark:border-neutral-700 dark:bg-[#1b1b20] dark:text-neutral-200">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E5A00D]" />
                    <span>{streamStep || "Thinking..."}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick follow-up prompt strip while chatting */}
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto border-t border-amber-100 px-4 py-2 sm:px-6 dark:border-neutral-800">
            {CHAT_PROMPTS.slice(0, 5).map((item) => (
              <button
                key={`chip-${item.id}`}
                type="button"
                disabled={assistantLoading}
                onClick={() => void askJomveraAi(item.prompt)}
                className="shrink-0 cursor-pointer rounded-full border border-amber-200/90 bg-white px-3 py-1 text-[10.5px] font-bold text-neutral-800 transition hover:border-[#FCBC0C] hover:bg-amber-50 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-[#FCBC0C]"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}

        {/* Composer */}
        <div className="border-t border-amber-200/60 bg-white/90 px-4 py-3 sm:px-6 dark:border-neutral-800 dark:bg-[#121216]">
          {assistantError && (
            <p
              role="alert"
              className="mb-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
            >
              {assistantError}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void askJomveraAi();
            }}
            className="flex items-center gap-2 rounded-full border border-neutral-200 bg-[#FAFAF8] py-1.5 pl-4 pr-1.5 transition focus-within:border-[#FCBC0C] focus-within:bg-white dark:border-neutral-700 dark:bg-[#1b1b20] dark:focus-within:border-[#FCBC0C]"
          >
            <input
              id="jomvera-ai-question-input"
              type="text"
              value={assistantQuestion}
              onChange={(e) => setAssistantQuestion(e.target.value)}
              placeholder='Message Jomvera AI (e.g. "Help me with my CV")...'
              className="min-w-0 flex-1 bg-transparent text-xs font-medium text-neutral-950 outline-none placeholder:text-neutral-500 sm:text-sm dark:text-white dark:placeholder:text-neutral-400"
            />
            <button
              type="submit"
              disabled={assistantLoading || !assistantQuestion.trim()}
              aria-label="Send message to Jomvera AI"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#FCBC0C] dark:text-neutral-950 dark:hover:bg-[#e5aa06]"
            >
              {assistantLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>

      {/* AI Matching Results */}
      {matches && meta && (
        <div className="border-t border-neutral-200/80 bg-[#FAFAF8]/60 p-4 sm:p-6 space-y-5 dark:border-neutral-800">
          {/* Summary Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-neutral-200 bg-white p-3.5">
              <p className="text-[11px] font-bold text-neutral-500">
                Top Matches Found
              </p>
              <p className="mt-1 text-2xl font-black text-neutral-950">
                {matches.length}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5">
              <p className="text-[11px] font-bold text-amber-900">
                Top 5 Avg Match
              </p>
              <p className="mt-1 text-2xl font-black text-[#A36D00] dark:text-[#FCBC0C]">
                {meta.topAverageScore}%
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 dark:bg-emerald-500/10 dark:border-emerald-500/30">
              <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                Independently Verified
              </p>
              <p className="mt-1 text-2xl font-black text-emerald-700 dark:text-emerald-300">
                {meta.verifiedCount}
              </p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-3.5">
              <p className="text-[11px] font-bold text-neutral-500">
                AI Recommendations
              </p>
              <p className="mt-1 text-2xl font-black text-neutral-950">
                {meta.aiRecommendedCount}
              </p>
            </div>
          </div>

          {/* Gemini Strategy Note */}
          {meta.aiNote && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/75 px-4 py-3 text-xs font-semibold text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-[#FCBC0C]">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
              <div>
                <span className="mr-1.5 rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-bold text-[#FCBC0C]">
                  Gemini AI Tip
                </span>
                <span>{meta.aiNote}</span>
              </div>
            </div>
          )}

          {/* Transparency Note */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-[11px] leading-relaxed text-neutral-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
            <span>
              <strong className="text-neutral-950">
                Verification transparency:
              </strong>{" "}
              Jomvera clearly separates{" "}
              <strong className="text-emerald-700 dark:text-emerald-300">
                Independently Verified Opportunities
              </strong>{" "}
              (official provider sources &amp; links checked) from{" "}
              <strong className="text-[#A36D00] dark:text-[#FCBC0C]">
                AI-Generated Recommendations
              </strong>{" "}
              (discovery leads — always confirm final dates and requirements on
              the provider&apos;s official website).
            </span>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All Matches (${matches.length})` },
                {
                  id: "verified",
                  label: `Verified Only (${meta.verifiedCount})`,
                },
                {
                  id: "ai_recommendation",
                  label: `AI Recommendations (${meta.aiRecommendedCount})`,
                },
                { id: "tracked", label: "Saved & Tracked" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  sourceFilter === tab.id
                    ? "bg-neutral-950 text-white"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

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
                              setDraftState({ match, kind: "sop" })
                            }
                            className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-neutral-200 bg-[#FAFAF8] px-2 py-1.5 text-[10.5px] font-bold text-neutral-800 hover:border-neutral-950"
                          >
                            <FileText className="h-3 w-3 text-[#E5A00D]" />
                            <span>Draft SOP</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDraftState({ match, kind: "referee_email" })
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

      {shareToast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] shadow-lg"
        >
          {shareToast}
        </div>
      )}

      <CvStatementReviewModal
        open={showCvReviewer}
        onClose={() => setShowCvReviewer(false)}
        profile={profile}
        defaultTargetTitle={activeAssistantMatch?.opportunity.title}
      />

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

      <DraftDocumentModal
        key={`${draftState?.match.opportunity.id || ""}-${draftState?.kind || "sop"}`}
        match={draftState?.match || null}
        initialKind={draftState?.kind || "sop"}
        profile={profile}
        onClose={() => setDraftState(null)}
      />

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
