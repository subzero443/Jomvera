import { createAdminClient } from "@/lib/supabase/admin";
import {
  AI_PLANS,
  getAiDailyPeriodKey,
  getAiMonthlyPeriodKey,
  getAiPlanConfig,
  getLimitForMetric,
  getPeriodKeyForMetric,
  type AiBillingCycle,
  type AiPlanConfig,
  type AiPlanId,
  type AiUsageMetric,
} from "@/lib/ai/plans";

export interface UserAiUsageSnapshot {
  chatToday: number;
  sopGradesMonth: number;
  draftExportsMonth: number;
  vaultDocs: number;
}

export interface UserAiPlanStatus {
  planId: AiPlanId;
  planName: string;
  shortName: string;
  billingCycle: AiBillingCycle | null;
  expiresAt: string | null;
  isPaid: boolean;
  includesVerifiedBadge: boolean;
  adFreeAi: boolean;
  priorityAlerts: boolean;
  limits: AiPlanConfig["limits"];
  usage: UserAiUsageSnapshot;
}

export interface QuotaConsumptionResult {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  planId: AiPlanId;
  planName: string;
}

export async function getUserAiPlanStatus(
  userId: string
): Promise<UserAiPlanStatus> {
  const admin = createAdminClient();
  const nowIso = new Date().toISOString();
  const dailyKey = getAiDailyPeriodKey();
  const monthlyKey = getAiMonthlyPeriodKey();

  let activePlanId: AiPlanId = "AI_FREE";
  let billingCycle: AiBillingCycle | null = null;
  let expiresAt: string | null = null;

  try {
    const { data: subs } = await admin
      .from("ai_subscriptions")
      .select("plan_id, billing_cycle, expires_at")
      .eq("user_id", userId)
      .eq("status", "active")
      .gt("expires_at", nowIso)
      .order("expires_at", { ascending: false })
      .limit(10);

    if (Array.isArray(subs) && subs.length > 0) {
      let bestRank = -1;
      for (const row of subs) {
        const cfg = getAiPlanConfig(String(row.plan_id));
        if (cfg.rank > bestRank) {
          bestRank = cfg.rank;
          activePlanId = cfg.id;
          billingCycle =
            row.billing_cycle === "yearly" ||
            row.billing_cycle === "one_time" ||
            row.billing_cycle === "monthly"
              ? row.billing_cycle
              : "monthly";
          expiresAt = typeof row.expires_at === "string" ? row.expires_at : null;
        }
      }
    }
  } catch {
    // Graceful fallback to Free if migration not applied yet
  }

  let chatToday = 0;
  let sopGradesMonth = 0;
  let draftExportsMonth = 0;
  let vaultDocs = 0;

  try {
    const [countersRes, docsCountRes] = await Promise.all([
      admin
        .from("ai_usage_counters")
        .select("metric, period_key, count")
        .eq("user_id", userId)
        .in("period_key", [dailyKey, monthlyKey]),
      admin
        .from("application_documents")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
    ]);

    for (const row of countersRes.data || []) {
      const count = Number(row.count || 0);
      if (row.metric === "chat" && row.period_key === dailyKey) {
        chatToday = count;
      } else if (row.metric === "sop_grade" && row.period_key === monthlyKey) {
        sopGradesMonth = count;
      } else if (row.metric === "draft_export" && row.period_key === monthlyKey) {
        draftExportsMonth = count;
      }
    }
    vaultDocs = Number(docsCountRes.count || 0);
  } catch {
    // Graceful fallback
  }

  const plan = AI_PLANS[activePlanId];
  return {
    planId: plan.id,
    planName: plan.name,
    shortName: plan.shortName,
    billingCycle,
    expiresAt,
    isPaid: plan.id !== "AI_FREE",
    includesVerifiedBadge: plan.includesVerifiedBadge,
    adFreeAi: plan.adFreeAi,
    priorityAlerts: plan.priorityAlerts,
    limits: plan.limits,
    usage: {
      chatToday,
      sopGradesMonth,
      draftExportsMonth,
      vaultDocs,
    },
  };
}

/**
 * Atomically checks and increments a signed-in user's soft AI quota.
 * Gracefully allows requests if the DB migration/RPC is unavailable so core UX never breaks.
 */
export async function consumeUserAiQuota(params: {
  userId: string;
  metric: AiUsageMetric;
  planStatus?: UserAiPlanStatus;
}): Promise<QuotaConsumptionResult> {
  const planStatus =
    params.planStatus || (await getUserAiPlanStatus(params.userId));
  const plan = AI_PLANS[planStatus.planId];
  const limit = getLimitForMetric(plan, params.metric);
  const periodKey = getPeriodKeyForMetric(params.metric);

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc("consume_ai_quota", {
      p_user_id: params.userId,
      p_metric: params.metric,
      p_period_key: periodKey,
      p_limit: limit,
    });
    if (!error && Array.isArray(data) && data[0]) {
      return {
        allowed: Boolean(data[0].allowed),
        used: Number(data[0].used ?? 0),
        limit,
        remaining: Number(data[0].remaining ?? 0),
        planId: plan.id,
        planName: plan.name,
      };
    }
  } catch {
    // Graceful fail-open if RPC not yet applied
  }

  return {
    allowed: true,
    used: 0,
    limit,
    remaining: limit,
    planId: plan.id,
    planName: plan.name,
  };
}

export function buildQuotaExceededMessage(params: {
  metric: AiUsageMetric;
  limit: number;
  planName: string;
}): string {
  const { metric, limit, planName } = params;
  if (metric === "chat") {
    return `You've used all ${limit} daily Jomvera AI messages on your ${planName} plan. Upgrade to Basic (₦1,500/mo), Premium (₦3,500/mo), or a 7-Day Sprint Pass (₦1,000) to keep chatting right now.`;
  }
  if (metric === "sop_grade") {
    return `You've used your ${limit} monthly SOP grade${limit === 1 ? "" : "s"} on ${planName}. Upgrade to Basic (5/mo · ₦1,500), Premium (Unlimited · ₦3,500), or a 7-Day Sprint Pass (8 grades · ₦1,000).`;
  }
  return `You've used your ${limit} monthly A4 draft export${limit === 1 ? "" : "s"} on ${planName}. Upgrade to Basic (5/mo · ₦1,500), Premium (Unlimited · ₦3,500), or a 7-Day Sprint Pass (8 exports · ₦1,000).`;
}
