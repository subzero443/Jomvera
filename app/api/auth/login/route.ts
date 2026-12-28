import { NextRequest, NextResponse } from "next/server";
import {
  createClient,
  REMEMBER_ME_COOKIE_NAME,
  REMEMBER_ME_MAX_AGE_SECONDS,
} from "@/lib/supabase/server";
import {
  hasActivePaidSubscription,
  isPaidSubscriptionTier,
} from "@/lib/subscriptions";
import type { SubscriptionTier } from "@/types/database";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid sign-in data." }, { status: 400 });
    }

    const identifierType = body.identifierType === "phone" ? "phone" : "email";
    const identifier =
      typeof body.identifier === "string"
        ? body.identifier.trim()
        : typeof body.email === "string"
          ? body.email.trim()
          : "";
    const password = body.password;
    const rememberMe = body.rememberMe === true;

    if (!identifier || typeof password !== "string" || !password) {
      return NextResponse.json(
        { error: "Email or phone number and password are required." },
        { status: 400 }
      );
    }

    const normalizedIdentifier =
      identifierType === "email" ? identifier.toLowerCase() : identifier;
    if (
      (identifierType === "email" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedIdentifier)) ||
      (identifierType === "phone" &&
        !/^\+[1-9]\d{7,14}$/.test(normalizedIdentifier))
    ) {
      return NextResponse.json(
        {
          error:
            identifierType === "email"
              ? "Enter a valid email address."
              : "Enter an international phone number in E.164 format, such as +14155552671.",
        },
        { status: 400 }
      );
    }

    const supabase = await createClient({ rememberMe });
    const { data: authData, error: authError } =
      identifierType === "phone"
        ? await supabase.auth.signInWithPassword({
            phone: normalizedIdentifier,
            password,
          })
        : await supabase.auth.signInWithPassword({
            email: normalizedIdentifier,
            password,
          });

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: authError?.message || "Invalid email or password." },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select(
        "role, status, full_name, handle, email, bio, campus, website_url, avatar_url, banner_url, is_private, is_verified, subscription_tier"
      )
      .eq("id", authData.user.id)
      .single();

    const { data: activeSubscriptions, error: subscriptionError } =
      await supabase
        .from("subscriptions")
        .select("plan_tier")
        .eq("user_id", authData.user.id)
        .eq("status", "active")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });

    if (subscriptionError) {
      return NextResponse.json(
        { error: "Unable to load your subscription status." },
        { status: 500 }
      );
    }

    const hasPaidSubscription = hasActivePaidSubscription(activeSubscriptions);
    const activeBusinessSub = activeSubscriptions?.find(
      (sub) => sub.plan_tier === "BUSINESS"
    );
    const latestPaidSub = activeSubscriptions?.find((sub) =>
      isPaidSubscriptionTier(sub.plan_tier)
    );
    const effectiveSubscriptionTier: SubscriptionTier = activeBusinessSub
      ? "BUSINESS"
      : latestPaidSub && isPaidSubscriptionTier(latestPaidSub.plan_tier)
        ? latestPaidSub.plan_tier
        : profile?.is_verified &&
            isPaidSubscriptionTier(profile.subscription_tier)
          ? profile.subscription_tier
          : "STANDARD";

    if (profile?.status === "suspended") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "Your account has been suspended. Please contact support." },
        { status: 403 }
      );
    }

    const { count: followingRowsCount } = await supabase
      .from("follows")
      .select("follower_id", { count: "exact", head: true })
      .eq("follower_id", authData.user.id);

    const response = NextResponse.json({
      success: true,
      rememberMe,
      isNewUser: (followingRowsCount ?? 0) === 0,
      user: authData.user,
      role: profile?.role || "standard",
      profile: profile
        ? {
            full_name: profile.full_name,
            handle: profile.handle,
            email: profile.email,
            bio: profile.bio,
            campus: profile.campus,
            website_url: profile.website_url,
            avatar_url: profile.avatar_url ?? "",
            banner_url: profile.banner_url ?? "",
            is_private: profile.is_private,
            is_verified: Boolean(profile.is_verified) || hasPaidSubscription,
            subscription_tier: effectiveSubscriptionTier,
          }
        : null,
      redirectPath: profile?.handle
        ? `/${encodeURIComponent(profile.handle)}/opportunities`
        : "/opportunities",
    });

    const rememberExpires = rememberMe
      ? new Date(Date.now() + REMEMBER_ME_MAX_AGE_SECONDS * 1000)
      : undefined;

    response.cookies.set(REMEMBER_ME_COOKIE_NAME, rememberMe ? "1" : "0", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      ...(rememberMe
        ? { maxAge: REMEMBER_ME_MAX_AGE_SECONDS, expires: rememberExpires }
        : {}),
    });

    return response;
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
