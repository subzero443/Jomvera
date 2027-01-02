import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyPaystackTransaction } from "@/lib/paystack";
import {
  fulfillAiPlanPayment,
  fulfillSponsoredAdPayment,
  fulfillSponsoredEventPayment,
  fulfillSubscriptionPayment,
} from "@/lib/payments/paystack-fulfillment";

export async function GET(request: NextRequest) {
  try {
    const reference = request.nextUrl.searchParams.get("reference")?.trim();

    if (!reference) {
      return NextResponse.json(
        { error: "Payment reference is required" },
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

    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("id, user_id, reference, amount, currency, purpose, metadata, status")
      .eq("reference", reference)
      .eq("user_id", user.id)
      .in("purpose", ["subscription", "promoted_post", "sponsored_event"])
      .maybeSingle();

    if (paymentError || !payment) {
      return NextResponse.json(
        { error: "Payment record was not found for this account." },
        { status: 404 }
      );
    }

    const verification = await verifyPaystackTransaction(reference);
    const admin = createAdminClient();

    if (
      !verification.status ||
      verification.data.status !== "success" ||
      verification.data.reference !== reference
    ) {
      const txStatus = verification.data?.status;
      if (
        payment.status === "pending" &&
        (txStatus === "failed" || txStatus === "abandoned")
      ) {
        await admin
          .from("payments")
          .update({
            status: txStatus,
            paystack_response: verification.data as unknown as Record<string, unknown>,
          })
          .eq("id", payment.id);
      }

      return NextResponse.json(
        {
          success: false,
          status: txStatus || "pending",
          error:
            verification.data?.gateway_response ||
            "Transaction was not successful yet.",
          gateway_response: verification.data?.gateway_response,
        },
        { status: 400 }
      );
    }

    const chargePayload = {
      status: verification.data.status,
      amount: verification.data.amount,
      currency: verification.data.currency,
      channel: verification.data.channel,
      paid_at: verification.data.paid_at,
      customer: verification.data.customer,
      raw: verification.data as unknown as Record<string, unknown>,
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

      return NextResponse.json({
        success: true,
        purpose: "promoted_post",
        message: `Sponsored Ads ${result.campaignLabel} verified and launched!`,
        campaignId: result.campaignId,
        postId: result.postId,
        campaignPlanId: result.campaignPlanId,
        campaignLabel: result.campaignLabel,
        durationDays: result.durationDays,
        paidAt: result.paidAt,
        expiresAt: result.expiresAt,
      });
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

      return NextResponse.json({
        success: true,
        purpose: "sponsored_event",
        message: `"${result.title}" is now live as a 7-day Sponsored Event Ad! It will automatically be removed after 7 days.`,
        eventId: result.eventId,
        durationDays: result.durationDays,
        paidAt: result.paidAt,
        expiresAt: result.expiresAt,
      });
    }

    const paymentMeta =
      payment.metadata &&
      typeof payment.metadata === "object" &&
      !Array.isArray(payment.metadata)
        ? (payment.metadata as Record<string, unknown>)
        : {};

    if (
      payment.purpose === "subscription" &&
      paymentMeta.productScope === "jomvera_ai"
    ) {
      const result = await fulfillAiPlanPayment(admin, payment, chargePayload);
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error },
          { status: result.statusCode }
        );
      }

      return NextResponse.json({
        success: true,
        purpose: "jomvera_ai_plan",
        message: `${result.planName} verified and activated!${
          result.includedVerifiedBadge
            ? " Your Yellow Verified Badge is also active."
            : ""
        }`,
        aiPlanId: result.planId,
        planName: result.planName,
        billingCycle: result.billingCycle,
        durationDays: result.durationDays,
        paidAt: result.paidAt,
        expiresAt: result.expiresAt,
        includedVerifiedBadge: result.includedVerifiedBadge,
      });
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

    return NextResponse.json({
      success: true,
      message: "Payment verified and plan activated!",
      planTier: result.planTier,
      paidAt: result.paidAt,
      businessSlug: result.businessSlug,
      expiresAt: result.expiresAt,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Payment Verification Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
