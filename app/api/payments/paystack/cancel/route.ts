import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { disablePaystackSubscription } from "@/lib/paystack";
import { PAID_SUBSCRIPTION_TIERS } from "@/lib/subscriptions";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const admin = createAdminClient();
    const now = new Date().toISOString();
    const { data: subscription, error: subscriptionError } = await admin
      .from("subscriptions")
      .select("id, paystack_subscription_code, expires_at, cancel_at_period_end")
      .eq("user_id", user.id)
      .eq("status", "active")
      .in("plan_tier", [...PAID_SUBSCRIPTION_TIERS])
      .gt("expires_at", now)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subscriptionError) {
      return NextResponse.json(
        { error: "Unable to load your subscription." },
        { status: 500 }
      );
    }
    if (!subscription) {
      return NextResponse.json(
        { error: "There is no active paid subscription to cancel." },
        { status: 404 }
      );
    }
    if (subscription.cancel_at_period_end) {
      return NextResponse.json({
        success: true,
        message: "Automatic renewal is already turned off.",
        expiresAt: subscription.expires_at,
      });
    }
    if (!subscription.paystack_subscription_code) {
      return NextResponse.json(
        { error: "Paystack has not linked the recurring subscription yet." },
        { status: 409 }
      );
    }

    const { data: credentials, error: credentialsError } = await admin
      .from("subscription_provider_credentials")
      .select("email_token")
      .eq("subscription_code", subscription.paystack_subscription_code)
      .maybeSingle();

    if (credentialsError) {
      return NextResponse.json(
        { error: "Unable to load subscription management details." },
        { status: 500 }
      );
    }
    if (!credentials?.email_token) {
      return NextResponse.json(
        { error: "Paystack subscription management details are not available." },
        { status: 409 }
      );
    }

    await disablePaystackSubscription(
      subscription.paystack_subscription_code,
      credentials.email_token
    );

    const { error: updateError } = await admin
      .from("subscriptions")
      .update({ cancel_at_period_end: true })
      .eq("id", subscription.id);

    if (updateError) {
      return NextResponse.json(
        { error: "Paystack renewal was cancelled, but local status could not be updated." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Automatic renewal is off. Your paid access remains active until the current period ends.",
      expiresAt: subscription.expires_at,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Unable to cancel renewal.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
