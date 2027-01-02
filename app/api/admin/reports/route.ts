import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

async function requireSuperAdmin() {
  const supabase = await createAdminSessionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      error: NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_HEADERS }
      ),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, status, email")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    profile?.role !== "super_admin" ||
    profile?.status !== "active"
  ) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: active superadmin privileges required." },
        { status: 403, headers: PRIVATE_HEADERS }
      ),
    };
  }

  return {
    adminUser: user,
    adminEmail: profile.email || user.email || "Superadmin",
  };
}

function parseDateBound(
  raw: string | null,
  endOfDay: boolean
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const suffix = endOfDay ? "T23:59:59.999Z" : "T00:00:00.000Z";
  const parsed = new Date(`${trimmed}${suffix}`);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export async function GET(request: NextRequest) {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;

  try {
    const admin = createAdminClient();
    const { searchParams } = request.nextUrl;
    const fromIso = parseDateBound(searchParams.get("from"), false);
    const toIso = parseDateBound(searchParams.get("to"), true);

    let usersQuery = admin
      .from("profiles")
      .select(
        "id, full_name, handle, email, phone, campus, role, status, is_verified, is_private, subscription_tier, business_category, followers_count, following_count, deleted_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5000);

    let paymentsQuery = admin
      .from("payments")
      .select(
        "id, user_id, amount, currency, status, purpose, reference, channel, paid_at, created_at, paystack_response"
      )
      .order("created_at", { ascending: false })
      .limit(5000);

    let subscriptionsQuery = admin
      .from("subscriptions")
      .select(
        "id, user_id, plan_tier, billing_cycle, amount, currency, status, starts_at, expires_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5000);

    let aiSubscriptionsQuery = admin
      .from("ai_subscriptions")
      .select(
        "id, user_id, plan_id, billing_cycle, amount, currency, status, starts_at, expires_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(5000);

    if (fromIso) {
      usersQuery = usersQuery.gte("created_at", fromIso);
      paymentsQuery = paymentsQuery.gte("created_at", fromIso);
      subscriptionsQuery = subscriptionsQuery.gte("created_at", fromIso);
      aiSubscriptionsQuery = aiSubscriptionsQuery.gte("created_at", fromIso);
    }
    if (toIso) {
      usersQuery = usersQuery.lte("created_at", toIso);
      paymentsQuery = paymentsQuery.lte("created_at", toIso);
      subscriptionsQuery = subscriptionsQuery.lte("created_at", toIso);
      aiSubscriptionsQuery = aiSubscriptionsQuery.lte("created_at", toIso);
    }

    const [usersResult, paymentsResult, subscriptionsResult, aiSubscriptionsResult, allProfilesResult] =
      await Promise.all([
        usersQuery,
        paymentsQuery,
        subscriptionsQuery,
        aiSubscriptionsQuery,
        admin
          .from("profiles")
          .select("id, full_name, handle, email, campus")
          .limit(5000),
      ]);

    const firstError =
      usersResult.error ||
      paymentsResult.error ||
      subscriptionsResult.error ||
      allProfilesResult.error;
    if (firstError) {
      throw new Error(firstError.message);
    }

    const profileMap = new Map(
      (allProfilesResult.data || []).map((p) => [p.id, p])
    );

    const users = usersResult.data || [];

    const isTestPayment = (payment: { paystack_response?: unknown }): boolean => {
      const resp = payment.paystack_response;
      if (!resp || typeof resp !== "object") return false;
      return (resp as { domain?: unknown }).domain === "test";
    };

    const payments = (paymentsResult.data || [])
      .filter((payment) => !isTestPayment(payment))
      .map(({ paystack_response: _raw, ...payment }) => {
        const payer = profileMap.get(payment.user_id);
        return {
          ...payment,
          user: payer
            ? {
                id: payer.id,
                full_name: payer.full_name,
                handle: payer.handle,
                email: payer.email,
              }
            : null,
        };
      });

    const standardSubscriptions = (subscriptionsResult.data || []).map((sub) => {
      const subscriber = profileMap.get(sub.user_id);
      return {
        ...sub,
        user: subscriber
          ? {
              id: subscriber.id,
              full_name: subscriber.full_name,
              handle: subscriber.handle,
              email: subscriber.email,
            }
          : null,
      };
    });

    const aiSubscriptions = (aiSubscriptionsResult.error ? [] : aiSubscriptionsResult.data || []).map((sub) => {
      const subscriber = profileMap.get(sub.user_id);
      return {
        id: sub.id,
        user_id: sub.user_id,
        plan_tier: sub.plan_id,
        billing_cycle: sub.billing_cycle,
        amount: sub.amount,
        currency: sub.currency,
        status: sub.status,
        starts_at: sub.starts_at,
        expires_at: sub.expires_at,
        created_at: sub.created_at,
        user: subscriber
          ? {
              id: subscriber.id,
              full_name: subscriber.full_name,
              handle: subscriber.handle,
              email: subscriber.email,
            }
          : null,
      };
    });

    const subscriptions = [...standardSubscriptions, ...aiSubscriptions].sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );

    const successfulPayments = payments.filter((p) => p.status === "success");
    const totalRevenueNgn = successfulPayments.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0
    );

    return NextResponse.json(
      {
        generatedAt: new Date().toISOString(),
        exportedBy: auth.adminEmail,
        filters: {
          from: searchParams.get("from") || null,
          to: searchParams.get("to") || null,
        },
        summary: {
          totalUsers: users.length,
          verifiedUsers: users.filter((u) => Boolean(u.is_verified)).length,
          suspendedUsers: users.filter((u) => u.status === "suspended").length,
          totalPayments: payments.length,
          successfulPayments: successfulPayments.length,
          totalRevenueNgn,
          totalSubscriptions: subscriptions.length,
          activeSubscriptions: subscriptions.filter(
            (s) => s.status === "active"
          ).length,
        },
        users,
        payments,
        subscriptions,
      },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to prepare admin report.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
