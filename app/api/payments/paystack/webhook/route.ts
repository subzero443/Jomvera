import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  resolveSubscriptionTierForPlan,
  verifyPaystackWebhookSignature,
} from "@/lib/paystack";
import {
  isPaidSubscriptionTier,
} from "@/lib/subscriptions";
import {
  fulfillAiPlanPayment,
  fulfillSponsoredAdPayment,
  fulfillSponsoredEventPayment,
  fulfillSubscriptionPayment,
} from "@/lib/payments/paystack-fulfillment";
import { SUBSCRIPTION_PLANS } from "@/types/database";
type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : {};
}

const isPaidPlan = isPaidSubscriptionTier;

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-paystack-signature") || "";

    if (!verifyPaystackWebhookSignature(signature, rawBody)) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const event = asRecord(JSON.parse(rawBody));
    const data = asRecord(event.data);
    const admin = createAdminClient();

    if (event.event === "charge.success") {
      const reference =
        typeof data.reference === "string" ? data.reference : "";
      if (!reference) {
        return NextResponse.json({ error: "Missing payment reference." }, { status: 400 });
      }

      const { data: payment, error: paymentError } = await admin
        .from("payments")
        .select("id, user_id, reference, amount, currency, purpose, status, metadata")
        .eq("reference", reference)
        .maybeSingle();

      if (paymentError) {
        return NextResponse.json(
          { error: "Unable to load payment record." },
          { status: 500 }
        );
      }
      if (!payment) {
        return NextResponse.json({ received: true }, { status: 200 });
      }

      const chargePayload = {
        status: data.status,
        amount: data.amount,
        currency: data.currency,
        channel: data.channel,
        paid_at: data.paid_at,
        customer: data.customer,
        raw: data,
      };

      if (payment.purpose === "promoted_post") {
        const result = await fulfillSponsoredAdPayment(
          admin,
          payment,
          chargePayload
        );
        if (!result.ok) {
          return NextResponse.json(
            { error: result.error },
            { status: result.statusCode }
          );
        }
        return NextResponse.json({ received: true }, { status: 200 });
      }

      if (payment.purpose === "sponsored_event") {
        const result = await fulfillSponsoredEventPayment(
          admin,
          payment,
          chargePayload
        );
        if (!result.ok) {
          return NextResponse.json(
            { error: result.error },
            { status: result.statusCode }
          );
        }
        return NextResponse.json({ received: true }, { status: 200 });
      }

      if (payment.purpose !== "subscription") {
        return NextResponse.json({ received: true }, { status: 200 });
      }

      const paymentMeta = asRecord(payment.metadata);
      if (paymentMeta.productScope === "jomvera_ai") {
        const result = await fulfillAiPlanPayment(admin, payment, chargePayload);
        if (!result.ok) {
          return NextResponse.json(
            { error: result.error },
            { status: result.statusCode }
          );
        }
        return NextResponse.json({ received: true }, { status: 200 });
      }

      const result = await fulfillSubscriptionPayment(
        admin,
        payment,
        chargePayload
      );
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.statusCode }
        );
      }
    } else if (event.event === "charge.failed") {
      const reference =
        typeof data.reference === "string" ? data.reference : "";
      if (reference) {
        await admin
          .from("payments")
          .update({
            status: "failed",
            paystack_response: data,
          })
          .eq("reference", reference)
          .eq("status", "pending");

        await admin
          .from("campus_ad_campaigns")
          .update({ payment_status: "failed" })
          .eq("payment_reference", reference)
          .eq("status", "pending_payment");
      }
    } else if (event.event === "subscription.create") {
      const subscriptionCode =
        typeof data.subscription_code === "string"
          ? data.subscription_code
          : "";
      const emailToken =
        typeof data.email_token === "string" ? data.email_token : "";
      const customer = asRecord(data.customer);
      const plan = asRecord(data.plan);
      const planCode =
        typeof plan.plan_code === "string" ? plan.plan_code : "";
      const planTier = resolveSubscriptionTierForPlan({
        planCode,
        amountKobo: typeof plan.amount === "number" ? plan.amount : null,
        currency: typeof plan.currency === "string" ? plan.currency : null,
        planName: typeof plan.name === "string" ? plan.name : null,
      });
      const customerEmail =
        typeof customer.email === "string"
          ? customer.email.trim().toLowerCase()
          : "";
      const customerCode =
        typeof customer.customer_code === "string"
          ? customer.customer_code
          : "";

      if (!subscriptionCode || !planTier || !customerEmail) {
        return NextResponse.json(
          { error: "Subscription event is missing required account details." },
          { status: 400 }
        );
      }

      const eventMetadata = asRecord(data.metadata);
      let userId =
        typeof eventMetadata.user_id === "string"
          ? eventMetadata.user_id
          : "";

      if (!userId && customerCode) {
        const { data: matchingSubscription, error } = await admin
          .from("subscriptions")
          .select("user_id")
          .eq("paystack_customer_code", customerCode)
          .eq("plan_tier", planTier)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) {
          return NextResponse.json(
            { error: "Unable to match Paystack customer to an account." },
            { status: 500 }
          );
        }
        userId = matchingSubscription?.user_id || "";
      }

      if (!userId) {
        const { data: payment, error: billingEmailLookupError } = await admin
          .from("payments")
          .select("user_id")
          .eq("purpose", "subscription")
          .eq("metadata->>planTier", planTier)
          .eq("metadata->>billing_email", customerEmail)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (billingEmailLookupError) {
          return NextResponse.json(
            { error: "Unable to match billing email to an account." },
            { status: 500 }
          );
        }
        userId = payment?.user_id || "";
      }

      if (!userId) {
        const { data: profile, error: profileLookupError } = await admin
          .from("profiles")
          .select("id")
          .eq("email", customerEmail)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (profileLookupError) {
          return NextResponse.json(
            { error: "Unable to match subscription to an account." },
            { status: 500 }
          );
        }
        userId = profile?.id || "";
      }

      if (!userId) {
        return NextResponse.json(
          { error: "No Jomvera account matches this Paystack subscription." },
          { status: 500 }
        );
      }

      const { data: subscription, error: subscriptionLookupError } = await admin
        .from("subscriptions")
        .select("id")
        .eq("user_id", userId)
        .eq("plan_tier", planTier)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (subscriptionLookupError || !subscription) {
        return NextResponse.json(
          { error: "The paid subscription record is not ready yet." },
          { status: 500 }
        );
      }

      const { error: subscriptionUpdateError } = await admin
        .from("subscriptions")
        .update({
          paystack_subscription_code: subscriptionCode,
          paystack_customer_code: customerCode || null,
        })
        .eq("id", subscription.id);

      if (subscriptionUpdateError) {
        return NextResponse.json(
          { error: "Unable to link Paystack subscription." },
          { status: 500 }
        );
      }

      if (emailToken) {
        const { error: credentialError } = await admin
          .from("subscription_provider_credentials")
          .upsert(
            { subscription_code: subscriptionCode, email_token: emailToken },
            { onConflict: "subscription_code" }
          );
        if (credentialError) {
          return NextResponse.json(
            { error: "Unable to save subscription management credentials." },
            { status: 500 }
          );
        }
      }

      const { error: profileUpdateError } = await admin
        .from("profiles")
        .update({
          subscription_tier: planTier,
          is_verified: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", userId);

      if (profileUpdateError) {
        return NextResponse.json(
          { error: "Unable to update verified account status." },
          { status: 500 }
        );
      }
    } else if (
      event.event === "invoice.payment_success" ||
      event.event === "subscription.not_renew" ||
      event.event === "subscription.disable"
    ) {
      const subscriptionData = asRecord(data.subscription);
      const subscriptionCode =
        (typeof data.subscription_code === "string" &&
          data.subscription_code) ||
        (typeof subscriptionData.subscription_code === "string" &&
          subscriptionData.subscription_code) ||
        "";

      if (!subscriptionCode) {
        return NextResponse.json(
          { error: "Subscription event is missing its subscription code." },
          { status: 400 }
        );
      }

      const { data: subscription, error: subscriptionLookupError } = await admin
        .from("subscriptions")
        .select("id, user_id, plan_tier, expires_at")
        .eq("paystack_subscription_code", subscriptionCode)
        .maybeSingle();

      if (subscriptionLookupError || !subscription) {
        return NextResponse.json(
          { error: "Unable to find the Paystack subscription record." },
          { status: 500 }
        );
      }

      if (event.event === "subscription.not_renew") {
        const { error } = await admin
          .from("subscriptions")
          .update({ cancel_at_period_end: true })
          .eq("id", subscription.id);
        if (error) {
          return NextResponse.json(
            { error: "Unable to update renewal settings." },
            { status: 500 }
          );
        }
      } else if (event.event === "invoice.payment_success") {
        if (!isPaidPlan(subscription.plan_tier)) {
          return NextResponse.json(
            { error: "Subscription tier is invalid." },
            { status: 400 }
          );
        }

        const plan = SUBSCRIPTION_PLANS[subscription.plan_tier];
        const paidAmount = Number(data.amount);
        if (
          !Number.isFinite(paidAmount) ||
          paidAmount !== Math.round(plan.amount * 100) ||
          data.currency !== plan.currency
        ) {
          return NextResponse.json(
            { error: "Renewal payment does not match the subscription plan." },
            { status: 400 }
          );
        }

        const nextPaymentDate =
          typeof data.next_payment_date === "string"
            ? data.next_payment_date
            : typeof subscriptionData.next_payment_date === "string"
              ? subscriptionData.next_payment_date
              : "";
        if (!nextPaymentDate) {
          return NextResponse.json(
            { error: "Renewal event is missing its next payment date." },
            { status: 400 }
          );
        }

        const expiration = new Date(nextPaymentDate);
        if (Number.isNaN(expiration.getTime())) {
          return NextResponse.json(
            { error: "Invalid subscription renewal date." },
            { status: 400 }
          );
        }

        const { error } = await admin
          .from("subscriptions")
          .update({
            status: "active",
            expires_at: expiration.toISOString(),
          })
          .eq("id", subscription.id);
        if (error) {
          return NextResponse.json(
            { error: "Unable to update renewed subscription." },
            { status: 500 }
          );
        }

        const { error: profileUpdateError } = await admin
          .from("profiles")
          .update({
            subscription_tier: subscription.plan_tier,
            is_verified: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", subscription.user_id);
        if (profileUpdateError) {
          return NextResponse.json(
            { error: "Unable to renew verified account status." },
            { status: 500 }
          );
        }
      } else {
        const periodHasEnded =
          new Date(subscription.expires_at).getTime() <= Date.now();
        const { error } = await admin
          .from("subscriptions")
          .update({
            status: periodHasEnded ? "expired" : "active",
            cancel_at_period_end: true,
          })
          .eq("id", subscription.id);
        if (error) {
          return NextResponse.json(
            { error: "Unable to update cancelled subscription." },
            { status: 500 }
          );
        }

        if (!periodHasEnded) {
          return NextResponse.json({ received: true }, { status: 200 });
        }

        const { data: activeSubscriptions, error: activeError } = await admin
          .from("subscriptions")
          .select("plan_tier")
          .eq("user_id", subscription.user_id)
          .eq("status", "active")
          .gt("expires_at", new Date().toISOString());
        if (activeError) {
          return NextResponse.json(
            { error: "Unable to check other active subscriptions." },
            { status: 500 }
          );
        }

        const activePlan = activeSubscriptions?.[0]?.plan_tier;
        const hasActivePaidPlan = isPaidPlan(activePlan);
        const { error: profileUpdateError } = await admin
          .from("profiles")
          .update({
            subscription_tier:
              hasActivePaidPlan ? activePlan : "STANDARD",
            is_verified: hasActivePaidPlan,
            updated_at: new Date().toISOString(),
          })
          .eq("id", subscription.user_id);
        if (profileUpdateError) {
          return NextResponse.json(
            { error: "Unable to remove expired verification status." },
            { status: 500 }
          );
        }
      }
    }

    return NextResponse.json({ received: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Webhook Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
