import crypto from "crypto";
import { SUBSCRIPTION_PLANS, type SubscriptionTier } from "@/types/database";
import type { PaidSubscriptionTier } from "@/lib/subscriptions";

const PAYSTACK_BASE_URL = "https://api.paystack.co";

export type PaystackKeyMode = "test" | "live" | "unconfigured";

function getPaystackSecretKey(): string {
  return (process.env.PAYSTACK_SECRET_KEY || "").trim();
}

export function getPaystackKeyMode(key?: string | null): PaystackKeyMode {
  const value = (key ?? getPaystackSecretKey()).trim();
  if (!value) return "unconfigured";
  if (value.startsWith("sk_test_") || value.startsWith("pk_test_")) {
    return "test";
  }
  if (value.startsWith("sk_live_") || value.startsWith("pk_live_")) {
    return "live";
  }
  return "unconfigured";
}

export function getPaystackStatusSummary() {
  const secretMode = getPaystackKeyMode(process.env.PAYSTACK_SECRET_KEY);
  const publicMode = getPaystackKeyMode(
    process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY
  );
  const webhookRaw = (process.env.PAYSTACK_WEBHOOK_SECRET || "").trim();
  const hasCustomWebhookSecret =
    Boolean(webhookRaw) && !webhookRaw.toLowerCase().startsWith("your_");

  return {
    mode: secretMode,
    publicKeyMode: publicMode,
    keyMismatch:
      secretMode !== "unconfigured" &&
      publicMode !== "unconfigured" &&
      secretMode !== publicMode,
    webhookConfigured: hasCustomWebhookSecret || secretMode !== "unconfigured",
  };
}

const dynamicPlanCodeCache: Record<string, string> = {};

function getPlanCacheKey(planTier: SubscriptionTier): string {
  return `${getPaystackKeyMode()}:${planTier}`;
}

function getConfiguredPlanCodes(): Partial<Record<SubscriptionTier, string>> {
  return {
    CREATOR_PRO:
      (process.env.PAYSTACK_CREATOR_PRO_MONTHLY_PLAN_CODE || "").trim() ||
      dynamicPlanCodeCache[getPlanCacheKey("CREATOR_PRO")] ||
      "",
    BUSINESS:
      (process.env.PAYSTACK_BUSINESS_MONTHLY_PLAN_CODE || "").trim() ||
      dynamicPlanCodeCache[getPlanCacheKey("BUSINESS")] ||
      "",
  };
}

export function getPaystackSubscriptionPlanCode(
  planTier: SubscriptionTier
): string | null {
  const codes = getConfiguredPlanCodes();
  return codes[planTier] || null;
}

export function getSubscriptionTierForPlanCode(
  planCode: string
): SubscriptionTier | null {
  if (!planCode) return null;
  const codes = getConfiguredPlanCodes();
  if (codes.CREATOR_PRO === planCode) return "CREATOR_PRO";
  if (codes.BUSINESS === planCode) return "BUSINESS";
  return null;
}

/**
 * Cold-start safe plan tier resolver for Paystack webhooks (`subscription.create`).
 * Resolves via env plan codes first, then by exact Paystack plan amount + currency + name.
 */
export function resolveSubscriptionTierForPlan(input: {
  planCode?: string | null;
  amountKobo?: number | null;
  currency?: string | null;
  planName?: string | null;
}): PaidSubscriptionTier | null {
  if (input.planCode) {
    const byCode = getSubscriptionTierForPlanCode(input.planCode);
    if (byCode === "CREATOR_PRO" || byCode === "BUSINESS") {
      return byCode;
    }
  }

  const normalizedName = (input.planName || "").trim().toLowerCase();
  const normalizedCurrency = (input.currency || "NGN").trim().toUpperCase();
  const amountKobo = Number(input.amountKobo || 0);

  const candidates: PaidSubscriptionTier[] = ["CREATOR_PRO", "BUSINESS"];
  for (const tier of candidates) {
    const plan = SUBSCRIPTION_PLANS[tier];
    const expectedKobo = Math.round(plan.amount * 100);
    if (amountKobo === expectedKobo && normalizedCurrency === plan.currency) {
      if (
        !normalizedName ||
        normalizedName.includes(plan.name.toLowerCase()) ||
        (tier === "CREATOR_PRO" &&
          (normalizedName.includes("profile premium") ||
            normalizedName.includes("creator pro"))) ||
        (tier === "BUSINESS" && normalizedName.includes("business"))
      ) {
        if (input.planCode) {
          dynamicPlanCodeCache[getPlanCacheKey(tier)] = input.planCode;
        }
        return tier;
      }
    }
  }

  return null;
}

/**
 * Resolves a Paystack monthly plan_code for the given subscription tier.
 * 1. Uses PAYSTACK_*_MONTHLY_PLAN_CODE env var if configured.
 * 2. Otherwise checks existing Paystack plans matching the exact Jomvera tier & amount.
 * 3. Otherwise auto-creates the monthly plan on Paystack (in whichever mode keys are configured).
 * Returns null cleanly if plan provisioning fails so checkout can still proceed as a standard payment.
 */
export async function ensurePaystackMonthlyPlanCode(
  planTier: PaidSubscriptionTier
): Promise<string | null> {
  const existing = getPaystackSubscriptionPlanCode(planTier);
  if (existing) return existing;

  const secretKey = getPaystackSecretKey();
  if (!secretKey) return null;

  const plan = SUBSCRIPTION_PLANS[planTier];
  const expectedAmountKobo = Math.round(plan.amount * 100);
  const expectedName = plan.name.toLowerCase().startsWith("jomvera")
    ? `${plan.name} (Monthly)`
    : `Jomvera ${plan.name} (Monthly)`;

  try {
    const listRes = await fetch(`${PAYSTACK_BASE_URL}/plan?perPage=50`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    if (listRes.ok) {
      const listJson: {
        status?: boolean;
        data?: Array<{
          plan_code?: string;
          name?: string;
          amount?: number;
          interval?: string;
          currency?: string;
          is_archived?: boolean;
        }>;
      } = await listRes.json();

      const matched = (listJson.data || []).find(
        (item) =>
          !item.is_archived &&
          item.interval === "monthly" &&
          item.currency === plan.currency &&
          item.amount === expectedAmountKobo &&
          typeof item.plan_code === "string" &&
          (item.name?.toLowerCase() === expectedName.toLowerCase() ||
            item.name?.toLowerCase().includes(plan.name.toLowerCase()))
      );

      if (matched?.plan_code) {
        dynamicPlanCodeCache[getPlanCacheKey(planTier)] = matched.plan_code;
        return matched.plan_code;
      }
    }

    const createRes = await fetch(`${PAYSTACK_BASE_URL}/plan`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: expectedName,
        interval: "monthly",
        amount: expectedAmountKobo,
        currency: plan.currency,
        description: plan.benefits,
      }),
    });

    if (createRes.ok) {
      const createJson: {
        status?: boolean;
        data?: { plan_code?: string };
      } = await createRes.json();

      if (createJson.status && createJson.data?.plan_code) {
        dynamicPlanCodeCache[getPlanCacheKey(planTier)] =
          createJson.data.plan_code;
        return createJson.data.plan_code;
      }
    }
  } catch {
    // Fall back gracefully to direct monthly transaction initialization
  }

  return null;
}

export interface InitializePaystackParams {
  email: string;
  amount: number; // in Naira, will be converted to kobo (* 100)
  reference?: string;
  callback_url?: string;
  metadata?: Record<string, unknown>;
  channels?: string[];
  planCode?: string | null;
}

export interface PaystackInitResponse {
  status: boolean;
  message: string;
  data: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
}

export interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data: {
    id: number;
    status: "success" | "failed" | "abandoned";
    reference: string;
    amount: number; // in kobo
    gateway_response: string;
    paid_at: string;
    channel: string;
    currency: string;
    customer: {
      id: number;
      email: string;
      customer_code: string;
    };
    metadata?: Record<string, unknown>;
  };
}

/**
 * Initializes a transaction with Paystack.
 * Converts amount from NGN to kobo.
 */
export async function initializePaystackTransaction(
  params: InitializePaystackParams
): Promise<PaystackInitResponse> {
  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    throw new Error(
      "PAYSTACK_SECRET_KEY is not configured in environment variables."
    );
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amount * 100), // convert NGN to kobo
      reference:
        params.reference ||
        `JMV_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      callback_url: params.callback_url,
      metadata: params.metadata,
      channels: params.channels,
      ...(params.planCode ? { plan: params.planCode } : {}),
    }),
  });

  const data = await response.json();
  if (!response.ok || !data.status) {
    throw new Error(data.message || "Failed to initialize Paystack transaction");
  }

  return data;
}

/**
 * Verifies a transaction directly with Paystack API.
 * Never trust client-side claims. Always verify server-to-server.
 */
export async function verifyPaystackTransaction(
  reference: string
): Promise<PaystackVerifyResponse> {
  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    throw new Error(
      "PAYSTACK_SECRET_KEY is not configured in environment variables."
    );
  }

  const response = await fetch(
    `${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    }
  );

  const data = await response.json();
  if (!response.ok || !data.status) {
    throw new Error(data.message || "Failed to verify Paystack transaction");
  }

  return data;
}

export async function disablePaystackSubscription(
  subscriptionCode: string,
  emailToken: string
): Promise<void> {
  const secretKey = getPaystackSecretKey();
  if (!secretKey) {
    throw new Error(
      "PAYSTACK_SECRET_KEY is not configured in environment variables."
    );
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/subscription/disable`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ code: subscriptionCode, token: emailToken }),
  });
  const data = await response.json();

  if (!response.ok || !data.status) {
    throw new Error(data.message || "Failed to cancel Paystack subscription.");
  }
}

/**
 * Verifies the authenticity of incoming Paystack webhook requests using HMAC SHA512.
 * Ignores placeholder webhook secrets (e.g. "your_paystack_webhook_secret") and falls back
 * to PAYSTACK_SECRET_KEY, which is Paystack's default webhook signing secret.
 */
export function verifyPaystackWebhookSignature(
  signature: string | null,
  rawBody: string
): boolean {
  const rawWebhookSecret = (process.env.PAYSTACK_WEBHOOK_SECRET || "").trim();
  const effectiveWebhookSecret =
    rawWebhookSecret && !rawWebhookSecret.toLowerCase().startsWith("your_")
      ? rawWebhookSecret
      : getPaystackSecretKey();

  if (!signature || !effectiveWebhookSecret) {
    return false;
  }

  const hash = crypto
    .createHmac("sha512", effectiveWebhookSecret)
    .update(rawBody)
    .digest("hex");

  const hashBuf = Buffer.from(hash, "utf8");
  const sigBuf = Buffer.from(signature.trim(), "utf8");
  if (hashBuf.length !== sigBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(hashBuf, sigBuf);
}
