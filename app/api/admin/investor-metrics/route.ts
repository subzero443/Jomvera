import { NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };
const DAY_MS = 24 * 60 * 60 * 1000;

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
    !profile ||
    profile.status !== "active" ||
    !["super_admin", "superadmin", "admin"].includes(
      String(profile.role || "").toLowerCase()
    )
  ) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: active admin privileges required." },
        { status: 403, headers: PRIVATE_HEADERS }
      ),
    };
  }

  return { adminEmail: profile.email || user.email || "Admin" };
}

function getIsoWeekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7; // Mon = 1 .. Sun = 7
  d.setUTCDate(d.getUTCDate() - (day - 1));
  return d;
}

function formatCohortLabel(weekStart: Date): string {
  const label = weekStart.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `Wk of ${label}`;
}

function safeDayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function roundPct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

function isTestPayment(payment: { paystack_response?: unknown }): boolean {
  const resp = payment.paystack_response;
  if (!resp || typeof resp !== "object") return false;
  return (resp as { domain?: unknown }).domain === "test";
}

export async function GET() {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;

  try {
    const admin = createAdminClient();
    const nowMs = Date.now();

    const [
      authUsersRes,
      profilesRes,
      studentProfilesRes,
      aiConvsRes,
      aiMsgsRes,
      savedScholRes,
      appsRes,
      docsRes,
      postsRes,
      dmsRes,
      paymentsRes,
      subsRes,
      aiSubsRes,
      partnersRes,
      businessesRes,
    ] = await Promise.all([
      admin.auth.admin.listUsers({ page: 1, perPage: 1000 }).catch(() => ({
        data: { users: [] as Array<{ id: string; last_sign_in_at?: string | null; created_at?: string | null }> },
      })),
      admin
        .from("profiles")
        .select("id, campus, created_at, deleted_at, is_verified, subscription_tier, status")
        .limit(5000),
      admin
        .from("student_profiles")
        .select("user_id, created_at, updated_at, completion_pct")
        .limit(5000),
      admin
        .from("ai_conversations")
        .select("user_id, created_at, updated_at")
        .limit(10000),
      admin
        .from("ai_messages")
        .select("user_id, created_at")
        .limit(15000),
      admin
        .from("saved_scholarships")
        .select("user_id, created_at")
        .limit(10000),
      admin
        .from("scholarship_applications")
        .select("user_id, status, created_at, updated_at, submitted_at")
        .limit(10000),
      admin
        .from("application_documents")
        .select("user_id, created_at")
        .limit(10000),
      admin
        .from("posts")
        .select("author_id, created_at")
        .limit(10000),
      admin
        .from("direct_messages")
        .select("sender_id, created_at")
        .limit(10000),
      admin
        .from("payments")
        .select("id, user_id, amount, currency, status, purpose, paid_at, created_at, paystack_response")
        .limit(5000),
      admin
        .from("subscriptions")
        .select("id, user_id, plan_tier, billing_cycle, amount, currency, status, starts_at, expires_at")
        .limit(5000),
      admin
        .from("ai_subscriptions")
        .select("id, user_id, plan_id, billing_cycle, amount, currency, status, starts_at, expires_at")
        .limit(5000),
      admin
        .from("partner_inquiries")
        .select("id, status, created_at")
        .limit(2000),
      admin
        .from("businesses")
        .select("id", { count: "exact", head: true }),
    ]);

    const profiles = (profilesRes.data || []).filter((p) => !p.deleted_at);
    const totalUsers = profiles.length;
    const validUserIds = new Set(profiles.map((p) => String(p.id)));

    // Track per-user signup timestamp, max activity timestamp, and distinct active day keys
    const signupMsByUser = new Map<string, number>();
    const activeDaysByUser = new Map<string, Set<string>>();
    const maxActiveMsByUser = new Map<string, number>();
    const aiActiveDaysByUser = new Map<string, Set<string>>();
    const aiConvCountByUser = new Map<string, number>();

    const recordActivity = (
      userId: string | null | undefined,
      iso: string | null | undefined,
      isAi = false
    ) => {
      if (!userId || !iso || !validUserIds.has(userId)) return;
      const ms = Date.parse(iso);
      if (Number.isNaN(ms)) return;
      const dayKey = safeDayKey(ms);

      let days = activeDaysByUser.get(userId);
      if (!days) {
        days = new Set<string>();
        activeDaysByUser.set(userId, days);
      }
      days.add(dayKey);

      const prevMax = maxActiveMsByUser.get(userId) ?? 0;
      if (ms > prevMax) maxActiveMsByUser.set(userId, ms);

      if (isAi) {
        let aiDays = aiActiveDaysByUser.get(userId);
        if (!aiDays) {
          aiDays = new Set<string>();
          aiActiveDaysByUser.set(userId, aiDays);
        }
        aiDays.add(dayKey);
      }
    };

    for (const p of profiles) {
      const uid = String(p.id);
      const createdMs = Date.parse(String(p.created_at || ""));
      if (!Number.isNaN(createdMs)) {
        signupMsByUser.set(uid, createdMs);
        recordActivity(uid, String(p.created_at));
      }
    }

    const authUsers = authUsersRes?.data?.users || [];
    for (const au of authUsers) {
      recordActivity(au.id, au.last_sign_in_at);
    }

    for (const sp of studentProfilesRes.data || []) {
      recordActivity(sp.user_id, sp.created_at);
      recordActivity(sp.user_id, sp.updated_at);
    }
    for (const c of aiConvsRes.data || []) {
      const uid = String(c.user_id || "");
      if (validUserIds.has(uid)) {
        aiConvCountByUser.set(uid, (aiConvCountByUser.get(uid) || 0) + 1);
      }
      recordActivity(c.user_id, c.created_at, true);
      recordActivity(c.user_id, c.updated_at, true);
    }
    for (const m of aiMsgsRes.data || []) {
      recordActivity(m.user_id, m.created_at, true);
    }
    for (const s of savedScholRes.data || []) {
      recordActivity(s.user_id, s.created_at);
    }
    for (const a of appsRes.data || []) {
      recordActivity(a.user_id, a.created_at);
      recordActivity(a.user_id, a.updated_at);
      recordActivity(a.user_id, a.submitted_at);
    }
    for (const d of docsRes.data || []) {
      recordActivity(d.user_id, d.created_at);
    }
    for (const post of postsRes.data || []) {
      recordActivity(post.author_id, post.created_at);
    }
    for (const dm of dmsRes.data || []) {
      recordActivity(dm.sender_id, dm.created_at);
    }

    // Active users windows (DAU / WAU / MAU)
    let dau = 0;
    let wau = 0;
    let mau = 0;
    let returningUsers = 0;

    for (const uid of validUserIds) {
      const lastMs = maxActiveMsByUser.get(uid) ?? 0;
      const ageMs = nowMs - lastMs;
      if (lastMs > 0) {
        if (ageMs <= DAY_MS) dau += 1;
        if (ageMs <= 7 * DAY_MS) wau += 1;
        if (ageMs <= 30 * DAY_MS) mau += 1;
      }
      const distinctDays = activeDaysByUser.get(uid)?.size || 0;
      if (distinctDays >= 2) returningUsers += 1;
    }

    const aiUserIds = new Set<string>([
      ...Array.from(aiConvCountByUser.keys()),
      ...Array.from(aiActiveDaysByUser.keys()),
    ]);
    let repeatAiUsers = 0;
    for (const uid of aiUserIds) {
      const convCount = aiConvCountByUser.get(uid) || 0;
      const aiDays = aiActiveDaysByUser.get(uid)?.size || 0;
      if (convCount >= 2 || aiDays >= 2) repeatAiUsers += 1;
    }

    // Weekly Cohort Retention (D1 / D7 / D30) — honest eligibility counts
    interface CohortBucket {
      weekStart: Date;
      weekKey: string;
      signups: number;
      d1Eligible: number;
      d1Returned: number;
      d7Eligible: number;
      d7Returned: number;
      d30Eligible: number;
      d30Returned: number;
      activeLast7d: number;
    }
    const cohortMap = new Map<string, CohortBucket>();
    let globalD1Eligible = 0;
    let globalD1Returned = 0;
    let globalD7Eligible = 0;
    let globalD7Returned = 0;
    let globalD30Eligible = 0;
    let globalD30Returned = 0;

    for (const uid of validUserIds) {
      const signupMs = signupMsByUser.get(uid);
      if (!signupMs) continue;
      const weekStart = getIsoWeekStart(new Date(signupMs));
      const weekKey = weekStart.toISOString().slice(0, 10);
      let bucket = cohortMap.get(weekKey);
      if (!bucket) {
        bucket = {
          weekStart,
          weekKey,
          signups: 0,
          d1Eligible: 0,
          d1Returned: 0,
          d7Eligible: 0,
          d7Returned: 0,
          d30Eligible: 0,
          d30Returned: 0,
          activeLast7d: 0,
        };
        cohortMap.set(weekKey, bucket);
      }
      bucket.signups += 1;

      const lastMs = maxActiveMsByUser.get(uid) ?? signupMs;
      const userAgeMs = nowMs - signupMs;
      const spanMs = lastMs - signupMs;

      if (nowMs - lastMs <= 7 * DAY_MS) bucket.activeLast7d += 1;

      if (userAgeMs >= DAY_MS) {
        bucket.d1Eligible += 1;
        globalD1Eligible += 1;
        if (spanMs >= DAY_MS) {
          bucket.d1Returned += 1;
          globalD1Returned += 1;
        }
      }
      if (userAgeMs >= 7 * DAY_MS) {
        bucket.d7Eligible += 1;
        globalD7Eligible += 1;
        if (spanMs >= 7 * DAY_MS) {
          bucket.d7Returned += 1;
          globalD7Returned += 1;
        }
      }
      if (userAgeMs >= 30 * DAY_MS) {
        bucket.d30Eligible += 1;
        globalD30Eligible += 1;
        if (spanMs >= 30 * DAY_MS) {
          bucket.d30Returned += 1;
          globalD30Returned += 1;
        }
      }
    }

    const cohorts = Array.from(cohortMap.values())
      .sort((a, b) => b.weekKey.localeCompare(a.weekKey))
      .slice(0, 8)
      .map((c) => ({
        weekKey: c.weekKey,
        label: formatCohortLabel(c.weekStart),
        signups: c.signups,
        d1Eligible: c.d1Eligible,
        d1Returned: c.d1Returned,
        d1Pct: c.d1Eligible > 0 ? roundPct(c.d1Returned, c.d1Eligible) : null,
        d7Eligible: c.d7Eligible,
        d7Returned: c.d7Returned,
        d7Pct: c.d7Eligible > 0 ? roundPct(c.d7Returned, c.d7Eligible) : null,
        d30Eligible: c.d30Eligible,
        d30Returned: c.d30Returned,
        d30Pct: c.d30Eligible > 0 ? roundPct(c.d30Returned, c.d30Eligible) : null,
        activeLast7d: c.activeLast7d,
        activeLast7dPct: roundPct(c.activeLast7d, c.signups),
      }));

    // Product Depth Funnel (distinct users per step)
    const studentProfileUsers = new Set(
      (studentProfilesRes.data || [])
        .map((sp) => String(sp.user_id || ""))
        .filter((uid) => validUserIds.has(uid))
    );
    const savedUsers = new Set(
      (savedScholRes.data || [])
        .map((s) => String(s.user_id || ""))
        .filter((uid) => validUserIds.has(uid))
    );
    const appUsers = new Set(
      (appsRes.data || [])
        .map((a) => String(a.user_id || ""))
        .filter((uid) => validUserIds.has(uid))
    );
    const submittedUsers = new Set(
      (appsRes.data || [])
        .filter((a) =>
          ["submitted", "interview", "awarded"].includes(
            String(a.status || "").toLowerCase()
          )
        )
        .map((a) => String(a.user_id || ""))
        .filter((uid) => validUserIds.has(uid))
    );
    const docUsers = new Set(
      (docsRes.data || [])
        .map((d) => String(d.user_id || ""))
        .filter((uid) => validUserIds.has(uid))
    );

    const funnel = [
      { stage: "Signed Up", users: totalUsers, pctOfSignups: totalUsers > 0 ? 100 : 0 },
      { stage: "Completed AI Profile", users: studentProfileUsers.size, pctOfSignups: roundPct(studentProfileUsers.size, totalUsers) },
      { stage: "Chatted with Jomvera AI", users: aiUserIds.size, pctOfSignups: roundPct(aiUserIds.size, totalUsers) },
      { stage: "Saved Scholarship", users: savedUsers.size, pctOfSignups: roundPct(savedUsers.size, totalUsers) },
      { stage: "Started Application", users: appUsers.size, pctOfSignups: roundPct(appUsers.size, totalUsers) },
      { stage: "Uploaded Vault Doc", users: docUsers.size, pctOfSignups: roundPct(docUsers.size, totalUsers) },
      { stage: "Submitted / Won", users: submittedUsers.size, pctOfSignups: roundPct(submittedUsers.size, totalUsers) },
    ];

    // Live Revenue vs Test Payments + MRR
    const allPayments = paymentsRes.data || [];
    const liveSuccessPayments = allPayments.filter(
      (p) => p.status === "success" && !isTestPayment(p)
    );
    const testPayments = allPayments.filter((p) => isTestPayment(p));
    const liveRevenueNgn = liveSuccessPayments.reduce(
      (sum, p) => sum + Number(p.amount || 0),
      0
    );
    const testRevenueNgn = testPayments
      .filter((p) => p.status === "success")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const livePayingCustomers = new Set(
      liveSuccessPayments.map((p) => String(p.user_id || "")).filter(Boolean)
    ).size;

    const allSubs = subsRes.data || [];
    const activeSubs = allSubs.filter((s) => s.status === "active");
    const activeAiSubs = (aiSubsRes.error ? [] : aiSubsRes.data || []).filter(
      (s) => s.status === "active"
    );
    const estimatedMrrNgn = [...activeSubs, ...activeAiSubs].reduce((sum, s) => {
      const amount = Number(s.amount || 0);
      const cycle = String(s.billing_cycle || "monthly").toLowerCase();
      if (cycle === "one_time") return sum;
      if (cycle === "yearly" || cycle === "annual") return sum + amount / 12;
      if (cycle === "quarterly") return sum + amount / 3;
      return sum + amount;
    }, 0);

    const partnerRows = partnersRes.error ? [] : partnersRes.data || [];
    const partnerNew = partnerRows.filter((r) => r.status === "new").length;
    const partnerContacted = partnerRows.filter((r) => r.status === "contacted").length;
    const partnerClosed = partnerRows.filter((r) => r.status === "closed").length;

    // Top Campuses
    const campusCounts = new Map<string, number>();
    for (const p of profiles) {
      const raw = String(p.campus || "").trim();
      const label = raw || "Unspecified / General Youth";
      campusCounts.set(label, (campusCounts.get(label) || 0) + 1);
    }
    const topCampuses = Array.from(campusCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([campus, users]) => ({
        campus,
        users,
        pctOfUsers: roundPct(users, totalUsers),
      }));

    const payload = {
      generatedAt: new Date().toISOString(),
      exportedBy: auth.adminEmail,
      engagement: {
        totalUsers,
        verifiedUsers: profiles.filter((p) => Boolean(p.is_verified)).length,
        dau,
        wau,
        mau,
        stickinessPct: roundPct(dau, mau),
        wauMauRatioPct: roundPct(wau, mau),
        returningUsers,
        returningUsersPct: roundPct(returningUsers, totalUsers),
        totalAiUsers: aiUserIds.size,
        repeatAiUsers,
        repeatAiPct: roundPct(repeatAiUsers, aiUserIds.size),
        d1RetentionPct: globalD1Eligible > 0 ? roundPct(globalD1Returned, globalD1Eligible) : null,
        d1SampleSize: globalD1Eligible,
        d7RetentionPct: globalD7Eligible > 0 ? roundPct(globalD7Returned, globalD7Eligible) : null,
        d7SampleSize: globalD7Eligible,
        d30RetentionPct: globalD30Eligible > 0 ? roundPct(globalD30Returned, globalD30Eligible) : null,
        d30SampleSize: globalD30Eligible,
      },
      revenue: {
        liveRevenueNgn,
        livePaymentCount: liveSuccessPayments.length,
        livePayingCustomers,
        testPaymentCount: testPayments.length,
        testRevenueNgn,
        activePaidSubscriptions: activeSubs.length,
        estimatedMrrNgn: Math.round(estimatedMrrNgn),
        partnerInquiriesTotal: partnerRows.length,
        partnerInquiriesNew: partnerNew,
        partnerInquiriesContacted: partnerContacted,
        partnerInquiriesClosed: partnerClosed,
        totalBusinesses: businessesRes.count || 0,
      },
      funnel,
      cohorts,
      topCampuses,
    };

    return NextResponse.json({ ok: true, metrics: payload }, { headers: PRIVATE_HEADERS });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to calculate investor retention metrics.",
      },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
