export type AiPlanId = "AI_FREE" | "AI_BASIC" | "AI_PREMIUM" | "AI_SPRINT_7D";
export type PaidAiPlanId = Exclude<AiPlanId, "AI_FREE">;
export type AiBillingCycle = "monthly" | "yearly" | "one_time";
export type AiUsageMetric = "chat" | "sop_grade" | "draft_export";

export interface AiPlanLimits {
  /** Daily Jomvera AI chat turns */
  chatPerDay: number;
  /** Monthly SOP & Essay Readiness grades */
  sopGradesPerMonth: number;
  /** Monthly A4 PDF/DOCX exports & tailored drafts */
  draftExportsPerMonth: number;
  /** Total private Document Vault files */
  vaultFilesMax: number;
  /** Daily interactive quiz generations */
  quizzesPerDay: number;
  /** Display labels */
  chatLabel: string;
  sopLabel: string;
  exportLabel: string;
  vaultLabel: string;
  quizLabel: string;
}

export interface AiPlanConfig {
  id: AiPlanId;
  name: string;
  shortName: string;
  tagline: string;
  badge?: string;
  currency: "NGN";
  monthlyPriceNgn: number;
  yearlyPriceNgn: number | null;
  oneTimePriceNgn: number | null;
  usdHint: string;
  durationDays: number;
  adFreeAi: boolean;
  priorityAlerts: boolean;
  limits: AiPlanLimits;
  highlights: string[];
  lockedHighlights?: string[];
  rank: number;
}

export const AI_PLANS: Record<AiPlanId, AiPlanConfig> = {
  AI_FREE: {
    id: "AI_FREE",
    name: "Free",
    shortName: "Free",
    tagline: "Everyday AI help plus free verified scholarship discovery & live tracking.",
    currency: "NGN",
    monthlyPriceNgn: 0,
    yearlyPriceNgn: 0,
    oneTimePriceNgn: null,
    usdHint: "$0",
    durationDays: 0,
    adFreeAi: false,
    priorityAlerts: false,
    rank: 0,
    limits: {
      chatPerDay: 15,
      sopGradesPerMonth: 1,
      draftExportsPerMonth: 1,
      vaultFilesMax: 3,
      quizzesPerDay: 2,
      chatLabel: "15 AI messages/day",
      sopLabel: "1 SOP grade/month",
      exportLabel: "1 A4 PDF/DOCX export/month",
      vaultLabel: "3 Vault files",
      quizLabel: "2 interactive quizzes/day",
    },
    highlights: [
      "Everyday AI: 15 chats/day for studying, writing, coding & daily tasks",
      "Everyday AI: 2 interactive checkbox quizzes/day + voice & photo Q&A",
      "Scholarships: Unlimited Verified Matches & official links",
      "Scholarships: Unlimited Live-Tracked updates (Submitted → Awarded)",
      "Scholarships: CGPA, WAEC & IELTS/Duolingo eligibility matching",
      "Scholarships: 1 SOP grade & 1 A4 PDF/DOCX export/month · 3 Vault files",
    ],
    lockedHighlights: [
      "Priority deadline alerts & Auto-Hunt",
      "High-volume everyday chat, unlimited SOP grades & exports",
    ],
  },
  AI_BASIC: {
    id: "AI_BASIC",
    name: "Jomvera AI Basic",
    shortName: "Basic",
    tagline: "For everyday productivity, studying, work & active scholarship applications.",
    badge: "Popular for Everyone",
    currency: "NGN",
    monthlyPriceNgn: 2000,
    yearlyPriceNgn: 18000,
    oneTimePriceNgn: null,
    usdHint: "~$2/mo",
    durationDays: 30,
    adFreeAi: true,
    priorityAlerts: true,
    rank: 1,
    limits: {
      chatPerDay: 60,
      sopGradesPerMonth: 5,
      draftExportsPerMonth: 5,
      vaultFilesMax: 15,
      quizzesPerDay: 20,
      chatLabel: "60 AI messages/day",
      sopLabel: "5 SOP grades/month",
      exportLabel: "5 A4 PDF/DOCX exports/month",
      vaultLabel: "15 Vault files",
      quizLabel: "Unlimited quizzes & PNG cards",
    },
    highlights: [
      "Everything in Free — discovery & live tracking always unlimited",
      "Everyday AI: 60 messages/day for emails, coding, homework & research",
      "Everyday AI: File/photo summaries, brainstorming & unlimited quizzes",
      "Scholarships: 5 SOP / Essay Readiness Grades/month with fixes",
      "Scholarships: 5 A4 PDF & Word (.docx) exports/month (SOP, CV, Referee)",
      "Scholarships: 15 private Vault files + ATS CV matcher & Prep Kits",
      "Priority deadline reminders (7d / 3d / 24h) + ad-free AI chat",
    ],
  },
  AI_PREMIUM: {
    id: "AI_PREMIUM",
    name: "Jomvera AI Premium",
    shortName: "Premium",
    tagline: "Unlimited everyday AI assistant plus full scholarship & career studio power.",
    badge: "Best Value",
    currency: "NGN",
    monthlyPriceNgn: 4000,
    yearlyPriceNgn: 36000,
    oneTimePriceNgn: null,
    usdHint: "~$4/mo",
    durationDays: 30,
    adFreeAi: true,
    priorityAlerts: true,
    rank: 3,
    limits: {
      chatPerDay: 300,
      sopGradesPerMonth: 100,
      draftExportsPerMonth: 100,
      vaultFilesMax: 50,
      quizzesPerDay: 100,
      chatLabel: "Unlimited AI chat (fair use)",
      sopLabel: "Unlimited SOP grades",
      exportLabel: "Unlimited A4 PDF/DOCX exports",
      vaultLabel: "50 Vault files + AI doc review",
      quizLabel: "Unlimited quizzes & mock prep",
    },
    highlights: [
      "Everything in Basic — discovery & live tracking always unlimited",
      "Everyday AI: Unlimited chat, deep web search & daily problem-solving",
      "Everyday AI: Unlimited writing, coding, planning & file/photo review",
      "Scholarships: Unlimited SOP & Essay Readiness Grades with tailored fixes",
      "Scholarships: Unlimited watermark-free A4 PDF & DOCX exports",
      "Scholarships: 50 Vault files, Mock Interview Coach & Cold-Email Studio",
      "Priority alerts, Partner Drops early access & ad-free workspace",
    ],
  },
  AI_SPRINT_7D: {
    id: "AI_SPRINT_7D",
    name: "7-Day Sprint Pass",
    shortName: "Sprint Pass",
    tagline: "One-time 7-day AI boost for exams, big projects, or scholarship deadlines.",
    badge: "One-Time Pass",
    currency: "NGN",
    monthlyPriceNgn: 1000,
    yearlyPriceNgn: null,
    oneTimePriceNgn: 1000,
    usdHint: "~$1 once",
    durationDays: 7,
    adFreeAi: true,
    priorityAlerts: true,
    rank: 2,
    limits: {
      chatPerDay: 80,
      sopGradesPerMonth: 8,
      draftExportsPerMonth: 8,
      vaultFilesMax: 20,
      quizzesPerDay: 30,
      chatLabel: "80 AI messages/day",
      sopLabel: "8 SOP grades",
      exportLabel: "8 A4 PDF/DOCX exports",
      vaultLabel: "20 Vault files",
      quizLabel: "Unlimited quizzes",
    },
    highlights: [
      "7 full days of high-volume AI — zero auto-renewal",
      "Everyday AI: 80 messages/day for exams, projects, coding & writing",
      "Everyday AI: Unlimited practice quizzes & file/photo analysis",
      "Scholarships: 8 SOP Readiness Grades + 8 A4 PDF/DOCX exports",
      "Scholarships: 20 private Vault files & ad-free AI chat",
    ],
  },
};

export const AI_TIER_CARD_ORDER: readonly AiPlanId[] = [
  "AI_FREE",
  "AI_BASIC",
  "AI_PREMIUM",
];

export const PAID_AI_PLAN_IDS: readonly PaidAiPlanId[] = [
  "AI_BASIC",
  "AI_PREMIUM",
  "AI_SPRINT_7D",
];

export function isPaidAiPlanId(value: unknown): value is PaidAiPlanId {
  return (
    value === "AI_BASIC" ||
    value === "AI_PREMIUM" ||
    value === "AI_SPRINT_7D"
  );
}

export function getAiPlanConfig(planId: AiPlanId | string | null | undefined): AiPlanConfig {
  if (planId && planId in AI_PLANS) {
    return AI_PLANS[planId as AiPlanId];
  }
  return AI_PLANS.AI_FREE;
}

export function resolveAiCheckoutAmount(
  planId: PaidAiPlanId,
  billingCycle: AiBillingCycle
): { valid: boolean; amount: number; cycle: AiBillingCycle; durationDays: number } {
  const plan = AI_PLANS[planId];
  if (planId === "AI_SPRINT_7D") {
    return {
      valid: true,
      amount: plan.oneTimePriceNgn ?? 1000,
      cycle: "one_time",
      durationDays: 7,
    };
  }
  if (billingCycle === "yearly" && plan.yearlyPriceNgn) {
    return {
      valid: true,
      amount: plan.yearlyPriceNgn,
      cycle: "yearly",
      durationDays: 365,
    };
  }
  return {
    valid: true,
    amount: plan.monthlyPriceNgn,
    cycle: "monthly",
    durationDays: 30,
  };
}

export function formatNgn(amount: number): string {
  return `₦${amount.toLocaleString("en-NG")}`;
}

export function getAiDailyPeriodKey(date = new Date()): string {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

export function getAiMonthlyPeriodKey(date = new Date()): string {
  return date.toISOString().slice(0, 7); // YYYY-MM (UTC)
}

export function getPeriodKeyForMetric(metric: AiUsageMetric, date = new Date()): string {
  return metric === "chat" ? getAiDailyPeriodKey(date) : getAiMonthlyPeriodKey(date);
}

export function getLimitForMetric(plan: AiPlanConfig, metric: AiUsageMetric): number {
  if (metric === "chat") return plan.limits.chatPerDay;
  if (metric === "sop_grade") return plan.limits.sopGradesPerMonth;
  return plan.limits.draftExportsPerMonth;
}
