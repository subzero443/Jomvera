import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";
import { createAdminClient } from "@/lib/supabase/admin";
import { runExpiredVideoCleanup } from "@/lib/media/video-expiry";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const SETTING_KEYS = new Set([
  "registration_enabled",
  "content_posting_enabled",
]);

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
    .select("id, role, status")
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

  return { adminUser: user };
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

async function recordAdminAction(
  admin: ReturnType<typeof createAdminClient>,
  adminId: string,
  action: string,
  targetType: string,
  targetId: string | null,
  reason: string | null,
  targetKey?: string,
  metadata?: Record<string, unknown>
) {
  const { data, error } = await admin
    .from("admin_actions")
    .insert({
      admin_id: adminId,
      action,
      target_type: targetType,
      target_id: targetId,
      target_key: targetKey || null,
      reason,
      metadata: metadata || {},
    })
    .select("id, action, target_type, target_id, target_key, reason, created_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to write admin audit log.");
  }
  return data;
}

export async function GET() {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;

  try {
    const admin = createAdminClient();

    // Automatically process & delete any expired posts/videos (including pending_deletion)
    await runExpiredVideoCleanup({
      batchSize: 25,
      triggeredBy: "admin_auto",
    }).catch(() => null);

    const [
      usersResult,
      reportsResult,
      logsResult,
      postsCountResult,
      videosCountResult,
      postsResult,
      commentsResult,
      directMessagesResult,
      campusesResult,
      businessesResult,
      eventsResult,
      adsResult,
      sponsoredCampaignsResult,
      referralRewardsResult,
      earningsResult,
      paymentsResult,
      subscriptionsResult,
      aiSubscriptionsResult,
      settingsResult,
    ] = await Promise.all([
      admin
        .from("profiles")
        .select(
          "id, full_name, handle, email, phone, campus, bio, website_url, avatar_url, banner_url, role, account_roles, status, is_verified, is_private, subscription_tier, business_category, followers_count, following_count, deleted_at, created_at, updated_at",
          { count: "exact" }
        )
        .order("created_at", { ascending: false })
        .limit(300),
      admin
        .from("post_reports")
        .select("*, post:posts(id, content, content_type, author_id, deleted_at)")
        .order("created_at", { ascending: false })
        .limit(150),
      admin
        .from("admin_actions")
        .select("id, action, target_type, target_id, target_key, reason, created_at")
        .order("created_at", { ascending: false })
        .limit(150),
      admin
        .from("posts")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null),
      admin
        .from("posts")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .in("content_type", ["short_video", "long_video"]),
      admin
        .from("posts")
        .select(
          "id, author_id, pillar, hashtags, content_type, content, media_items, media_url, storage_provider, storage_path, expires_at, expired_at, deletion_status, deleted_media_at, likes_count, comments_count, reposts_count, shares_count, is_sponsored, status, created_at, deleted_at"
        )
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("post_comments")
        .select("id, post_id, author_id, content, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("direct_messages")
        .select("id, sender_id, recipient_id, content, is_read, created_at", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .limit(400),
      admin
        .from("campuses")
        .select("id, name, country, status, created_at")
        .order("name")
        .limit(100),
      admin
        .from("businesses")
        .select(
          "id, owner_id, name, slug, category, campus, location, phone, whatsapp_number, logo_url, cover_url, is_active, is_verified, is_featured, subscription_status, subscription_expires_at, followers_count, gallery_media, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(150),
      admin
        .from("campus_events")
        .select("id, title, campus, date_label, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      admin
        .from("advertisements")
        .select("id, campaign_id, headline, ad_format, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      admin
        .from("campus_ad_campaigns")
        .select(
          "id, advertiser_id, business_name, title, caption, media_type, media_url, target_campus, duration_days, amount, currency, status, impressions_count, clicks_count, engagements_count, starts_at, ends_at, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(150),
      admin
        .from("referral_rewards")
        .select("id, referrer_id, amount, currency, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      admin
        .from("creator_earnings")
        .select("id, creator_id, description, amount, currency, status, earned_at")
        .order("earned_at", { ascending: false })
        .limit(100),
      admin
        .from("payments")
        .select("id, user_id, amount, currency, status, purpose, reference, channel, paid_at, created_at, paystack_response")
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("subscriptions")
        .select("id, user_id, plan_tier, billing_cycle, amount, currency, status, starts_at, expires_at")
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("ai_subscriptions")
        .select("id, user_id, plan_id, billing_cycle, amount, currency, status, starts_at, expires_at, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      admin
        .from("platform_settings")
        .select("key, value, description, updated_at")
        .order("key"),
    ]);

    const criticalResults = [
      usersResult,
      reportsResult,
      logsResult,
      postsCountResult,
      postsResult,
      commentsResult,
      campusesResult,
      businessesResult,
      eventsResult,
      adsResult,
      referralRewardsResult,
      earningsResult,
      paymentsResult,
      subscriptionsResult,
      settingsResult,
    ];
    const failedQuery = criticalResults.find((result) => result.error);
    if (failedQuery?.error) {
      throw new Error(failedQuery.error.message);
    }

    const users = usersResult.data || [];
    const userById = new Map(users.map((u) => [u.id, u]));

    const reports = reportsResult.data || [];
    const normalizedReports = reports.map((report) => ({
      ...report,
      post: Array.isArray(report.post) ? report.post[0] || null : report.post,
    }));

    const enrichedPosts = (postsResult.data || []).map((post) => {
      const author = userById.get(post.author_id);
      return {
        ...post,
        author: author
          ? {
              id: author.id,
              full_name: author.full_name,
              handle: author.handle,
              email: author.email,
              avatar_url: author.avatar_url,
              campus: author.campus,
              is_verified: author.is_verified,
            }
          : null,
      };
    });

    const enrichedComments = (commentsResult.data || []).map((comment) => {
      const author = userById.get(comment.author_id);
      return {
        ...comment,
        author: author
          ? {
              id: author.id,
              full_name: author.full_name,
              handle: author.handle,
              avatar_url: author.avatar_url,
            }
          : null,
      };
    });

    const pairKeySecret =
      process.env.CHAT_E2EE_SECRET ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      "jomvera-e2ee-fallback-key";

    const decryptForAdmin = (
      payload: string | null | undefined,
      senderId: string,
      recipientId: string
    ): string => {
      if (!payload || typeof payload !== "string") return "";
      if (!payload.startsWith("enc:v1:")) return payload;
      try {
        const parts = payload.slice("enc:v1:".length).split(":");
        if (parts.length !== 2) return payload;
        const fromBase64Url = (input: string) => {
          const padded = input.replace(/-/g, "+").replace(/_/g, "/");
          const mod = padded.length % 4;
          return Buffer.from(
            mod === 0 ? padded : padded + "=".repeat(4 - mod),
            "base64"
          );
        };
        const iv = fromBase64Url(parts[0]);
        const combined = fromBase64Url(parts[1]);
        if (combined.length < 16) return payload;
        const authTag = combined.subarray(combined.length - 16);
        const ciphertext = combined.subarray(0, combined.length - 16);
        const pairIds = [senderId, recipientId].sort().join(":");
        const key = crypto
          .createHmac("sha256", pairKeySecret)
          .update(`jomvera:e2ee:v1:${pairIds}`)
          .digest();
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(authTag);
        const decrypted = Buffer.concat([
          decipher.update(ciphertext),
          decipher.final(),
        ]);
        return decrypted.toString("utf8");
      } catch {
        return payload;
      }
    };

    const rawMessages = directMessagesResult.error
      ? []
      : directMessagesResult.data || [];
    const enrichedDirectMessages = rawMessages.map((msg) => {
      const sender = userById.get(msg.sender_id);
      const recipient = userById.get(msg.recipient_id);
      const readableContent = decryptForAdmin(
        msg.content,
        msg.sender_id,
        msg.recipient_id
      );
      return {
        ...msg,
        content: readableContent,
        is_encrypted: false,
        sender: sender
          ? {
              id: sender.id,
              full_name: sender.full_name,
              handle: sender.handle,
              email: sender.email,
              avatar_url: sender.avatar_url,
              campus: sender.campus,
            }
          : null,
        recipient: recipient
          ? {
              id: recipient.id,
              full_name: recipient.full_name,
              handle: recipient.handle,
              email: recipient.email,
              avatar_url: recipient.avatar_url,
              campus: recipient.campus,
            }
          : null,
      };
    });

    const sponsoredCampaigns = sponsoredCampaignsResult.error
      ? []
      : (sponsoredCampaignsResult.data || []).map((camp) => {
          const advertiser = userById.get(camp.advertiser_id);
          return {
            ...camp,
            advertiser: advertiser
              ? {
                  id: advertiser.id,
                  full_name: advertiser.full_name,
                  handle: advertiser.handle,
                  email: advertiser.email,
                }
              : null,
          };
        });

    const isTestPayment = (payment: { paystack_response?: unknown }): boolean => {
      const resp = payment.paystack_response;
      if (!resp || typeof resp !== "object") return false;
      return (resp as { domain?: unknown }).domain === "test";
    };

    const payments = (paymentsResult.data || [])
      .filter((payment) => !isTestPayment(payment))
      .map(({ paystack_response: _raw, ...payment }) => {
        const payer = userById.get(payment.user_id);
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
      const subscriber = userById.get(sub.user_id);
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
      const subscriber = userById.get(sub.user_id);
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
      (a, b) => new Date(b.starts_at || 0).getTime() - new Date(a.starts_at || 0).getTime()
    );

    const totalRevenueNgn = payments
      .filter((p) => p.status === "success")
      .reduce((acc, p) => acc + Number(p.amount || 0), 0);

    return NextResponse.json(
      {
        stats: {
          totalUsers: usersResult.count || users.length,
          verifiedUsers: users.filter((u) => Boolean(u.is_verified)).length,
          suspendedUsers: users.filter((u) => u.status === "suspended").length,
          activePosts: postsCountResult.count || 0,
          activeVideos: videosCountResult.count || 0,
          totalDirectMessages:
            directMessagesResult.count ?? enrichedDirectMessages.length,
          totalBusinesses: (businessesResult.data || []).length,
          activeSponsoredAds: sponsoredCampaigns.filter(
            (c) => c.status === "active"
          ).length,
          totalRevenueNgn,
          pendingReports: reports.filter((report) => report.status === "pending")
            .length,
          pendingAdvertisements: (adsResult.data || []).filter(
            (advertisement) => advertisement.status === "pending_review"
          ).length,
        },
        users,
        reports: normalizedReports,
        logs: logsResult.data || [],
        posts: enrichedPosts,
        comments: enrichedComments,
        directMessages: enrichedDirectMessages,
        campuses: campusesResult.data || [],
        businesses: businessesResult.data || [],
        events: eventsResult.data || [],
        advertisements: adsResult.data || [],
        sponsoredCampaigns,
        referralRewards: referralRewardsResult.data || [],
        creatorEarnings: earningsResult.data || [],
        payments,
        subscriptions,
        settings: settingsResult.data || [],
      },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Admin fetch error";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  if (
    !parsedBody ||
    typeof parsedBody !== "object" ||
    Array.isArray(parsedBody)
  ) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  const body = parsedBody as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";
  const targetId = isUuid(body.targetId) ? body.targetId : "";
  const reason =
    typeof body.reason === "string" ? body.reason.trim().slice(0, 500) : null;

  const actionsWithId = new Set([
    "remove_post",
    "restore_post",
    "permanently_delete_post",
    "remove_comment",
    "delete_direct_message",
    "dismiss_report",
    "suspend_user",
    "activate_user",
    "set_user_verified",
    "set_campus_status",
    "set_business_flags",
    "set_event_status",
    "review_advertisement",
    "set_sponsored_ad_status",
    "review_referral_reward",
    "review_creator_earning",
  ]);
  if (
    !actionsWithId.has(action) &&
    action !== "update_platform_setting" &&
    action !== "run_expired_cleanup"
  ) {
    return NextResponse.json(
      { error: "Unknown admin action." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }
  if (actionsWithId.has(action) && !targetId) {
    return NextResponse.json(
      { error: "A valid targetId is required." },
      { status: 400, headers: PRIVATE_HEADERS }
    );
  }

  try {
    const admin = createAdminClient();
    let targetType = "";
    let targetKey: string | undefined;
    let metadata: Record<string, unknown> = {};

    if (action === "run_expired_cleanup") {
      const cleanupSummary = await runExpiredVideoCleanup({
        batchSize: 50,
        triggeredBy: "admin_manual",
      });
      targetType = "system";
      targetKey = "expired_video_cleanup";
      metadata = {
        claimed: cleanupSummary.claimed,
        deleted: cleanupSummary.deleted,
        failed: cleanupSummary.failed,
      };
    } else if (action === "permanently_delete_post") {
      const { data, error } = await admin
        .from("posts")
        .delete()
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "Post not found.");
      targetType = "post";
      metadata = { permanent: true };
    } else if (action === "remove_post") {
      const { data, error } = await admin
        .from("posts")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "Post not found.");
      targetType = "post";

      if (isUuid(body.reportId)) {
        const { error: reportError } = await admin
          .from("post_reports")
          .update({
            status: "removed",
            reviewed_by: auth.adminUser.id,
            reviewed_at: new Date().toISOString(),
            moderation_note: reason || "Post removed by moderator",
          })
          .eq("id", body.reportId);
        if (reportError) throw new Error(reportError.message);
      }
    } else if (action === "restore_post") {
      const { data, error } = await admin
        .from("posts")
        .update({ deleted_at: null })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "Post not found.");
      targetType = "post";
      metadata = { restored: true };
    } else if (action === "remove_comment") {
      const { data, error } = await admin
        .from("post_comments")
        .delete()
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data)
        throw new Error(error?.message || "Comment not found.");
      targetType = "comment";
    } else if (action === "delete_direct_message") {
      const { data, error } = await admin
        .from("direct_messages")
        .delete()
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data)
        throw new Error(error?.message || "Direct message not found.");
      targetType = "direct_message";
    } else if (action === "dismiss_report") {
      const { data, error } = await admin
        .from("post_reports")
        .update({
          status: "dismissed",
          reviewed_by: auth.adminUser.id,
          reviewed_at: new Date().toISOString(),
          moderation_note: reason || "Report dismissed",
        })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data)
        throw new Error(error?.message || "Report not found.");
      targetType = "report";
    } else if (action === "suspend_user" || action === "activate_user") {
      const { data: targetUser, error: lookupError } = await admin
        .from("profiles")
        .select("id, role")
        .eq("id", targetId)
        .maybeSingle();
      if (lookupError || !targetUser) {
        throw new Error(lookupError?.message || "User not found.");
      }
      if (targetUser.role === "super_admin" || targetId === auth.adminUser.id) {
        return NextResponse.json(
          { error: "Superadmin accounts cannot be suspended here." },
          { status: 403, headers: PRIVATE_HEADERS }
        );
      }
      const status = action === "suspend_user" ? "suspended" : "active";
      const { error } = await admin
        .from("profiles")
        .update({ status })
        .eq("id", targetId);
      if (error) throw new Error(error.message);
      targetType = "profile";
      metadata = { status };
    } else if (action === "set_user_verified") {
      if (typeof body.is_verified !== "boolean") {
        return NextResponse.json(
          { error: "A boolean is_verified value is required." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("profiles")
        .update({ is_verified: body.is_verified })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "User not found.");
      targetType = "profile";
      metadata = { is_verified: body.is_verified };
    } else if (action === "set_campus_status") {
      const status = body.status;
      if (!["active", "pending_review", "inactive"].includes(String(status))) {
        return NextResponse.json(
          { error: "Invalid campus status." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("campuses")
        .update({ status })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data)
        throw new Error(error?.message || "Campus not found.");
      targetType = "campus";
      metadata = { status };
    } else if (action === "set_business_flags") {
      const fields = ["is_active", "is_verified", "is_featured"] as const;
      const updates: Record<string, boolean> = {};
      for (const field of fields) {
        if (body[field] !== undefined) {
          if (typeof body[field] !== "boolean") {
            return NextResponse.json(
              { error: `Invalid ${field} value.` },
              { status: 400, headers: PRIVATE_HEADERS }
            );
          }
          updates[field] = body[field];
        }
      }
      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: "At least one business flag is required." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("businesses")
        .update(updates)
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) {
        throw new Error(error?.message || "Business not found.");
      }
      targetType = "business";
      metadata = updates;
    } else if (action === "set_event_status") {
      const status = body.status;
      if (
        !["pending_review", "published", "cancelled"].includes(String(status))
      ) {
        return NextResponse.json(
          { error: "Invalid event status." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("campus_events")
        .update({ status })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) throw new Error(error?.message || "Event not found.");
      targetType = "event";
      metadata = { status };
    } else if (action === "review_advertisement") {
      const status = body.status;
      if (
        !["approved", "rejected", "paused", "pending_review"].includes(
          String(status)
        )
      ) {
        return NextResponse.json(
          { error: "Invalid advertisement status." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("advertisements")
        .update({ status })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) {
        throw new Error(error?.message || "Advertisement not found.");
      }
      targetType = "advertisement";
      metadata = { status };
    } else if (action === "set_sponsored_ad_status") {
      const status = body.status;
      if (!["active", "paused", "cancelled", "completed"].includes(String(status))) {
        return NextResponse.json(
          { error: "Invalid sponsored ad campaign status." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("campus_ad_campaigns")
        .update({ status })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) {
        throw new Error(error?.message || "Sponsored ad campaign not found.");
      }
      targetType = "sponsored_ad";
      metadata = { status };
    } else if (action === "review_referral_reward") {
      const status = body.status;
      if (!["approved", "rejected"].includes(String(status))) {
        return NextResponse.json(
          { error: "Referral rewards can only be approved or rejected here." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("referral_rewards")
        .update({ status })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) {
        throw new Error(error?.message || "Referral reward not found.");
      }
      targetType = "referral";
      metadata = { status };
    } else if (action === "review_creator_earning") {
      const status = body.status;
      if (!["approved", "rejected"].includes(String(status))) {
        return NextResponse.json(
          { error: "Creator earnings can only be approved or rejected here." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("creator_earnings")
        .update({ status })
        .eq("id", targetId)
        .select("id")
        .single();
      if (error || !data) {
        throw new Error(error?.message || "Creator earning not found.");
      }
      targetType = "earning";
      metadata = { status };
    } else {
      const key = body.key;
      const value = body.value;
      if (
        typeof key !== "string" ||
        !SETTING_KEYS.has(key) ||
        typeof value !== "boolean"
      ) {
        return NextResponse.json(
          { error: "Invalid platform setting." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const { data, error } = await admin
        .from("platform_settings")
        .upsert(
          {
            key,
            value,
            updated_by: auth.adminUser.id,
          },
          { onConflict: "key" }
        )
        .select("key")
        .single();
      if (error || !data) {
        throw new Error(
          error?.message || "Platform setting could not be saved."
        );
      }
      targetType = "setting";
      targetKey = key;
      metadata = { value };
    }

    const log = await recordAdminAction(
      admin,
      auth.adminUser.id,
      action,
      targetType,
      targetId || null,
      reason,
      targetKey,
      metadata
    );

    return NextResponse.json(
      { success: true, log },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Admin action failed.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
