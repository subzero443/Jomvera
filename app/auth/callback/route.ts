import type { EmailOtpType } from "@supabase/supabase-js";
import {
  createClient,
  REMEMBER_ME_COOKIE_NAME,
  REMEMBER_ME_MAX_AGE_SECONDS,
} from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAuthSiteUrl } from "@/lib/supabase/site-url";
import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function resolveSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  return trimmed;
}

function attachRememberCookie(response: NextResponse): NextResponse {
  response.cookies.set(REMEMBER_ME_COOKIE_NAME, "1", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: REMEMBER_ME_MAX_AGE_SECONDS,
    expires: new Date(Date.now() + REMEMBER_ME_MAX_AGE_SECONDS * 1000),
  });
  return response;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const rawType = requestUrl.searchParams.get("type");
  const safeNext = resolveSafeNextPath(requestUrl.searchParams.get("next"));
  const baseOrigin = resolveAuthSiteUrl(request);

  const supabase = await createClient({ rememberMe: true });
  let verified = false;
  let verifiedType: EmailOtpType | null = null;

  // 1. Direct token_hash email verification links:
  //    https://jomvera.vercel.app/auth/callback?token_hash=...&type=signup
  //    Works across any browser/device without PKCE cookie mismatch.
  if (
    tokenHash &&
    rawType &&
    ALLOWED_EMAIL_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    const otpType = rawType as EmailOtpType;
    const { error } = await supabase.auth.verifyOtp({
      type: otpType,
      token_hash: tokenHash,
    });
    if (!error) {
      verified = true;
      verifiedType = otpType;
    }
  } else if (code) {
    // 2. Standard PKCE code exchange flow (?code=...)
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      verified = true;
    }
  }

  if (verified) {
    // Password recovery links always land on /reset-password
    if (verifiedType === "recovery") {
      return attachRememberCookie(
        NextResponse.redirect(
          new URL(safeNext || "/reset-password", baseOrigin)
        )
      );
    }

    // Honor explicit safe internal redirects like /reset-password
    if (safeNext && safeNext !== "/") {
      return attachRememberCookie(
        NextResponse.redirect(new URL(safeNext, baseOrigin))
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      let handle =
        typeof user.user_metadata?.handle === "string"
          ? user.user_metadata.handle.trim()
          : "";

      if (!handle) {
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("handle")
            .eq("id", user.id)
            .maybeSingle();
          if (typeof profile?.handle === "string") {
            handle = profile.handle.trim();
          }
        } catch {
          // Fallback to unscoped /home below
        }
      }

      // Keep public.profiles.email synced with confirmed Supabase Auth email
      if (verifiedType === "email_change" && user.email) {
        try {
          const admin = createAdminClient();
          await admin
            .from("profiles")
            .update({ email: user.email })
            .eq("id", user.id);
        } catch {
          // Non-fatal: Auth email is already updated
        }
      }

      const destination =
        verifiedType === "email_change"
          ? handle
            ? `/${encodeURIComponent(handle)}/settings?email_updated=1`
            : "/settings?email_updated=1"
          : handle
            ? `/${encodeURIComponent(handle)}/opportunities`
            : "/opportunities";

      return attachRememberCookie(
        NextResponse.redirect(new URL(destination, baseOrigin))
      );
    }

    return attachRememberCookie(
      NextResponse.redirect(new URL(safeNext || "/opportunities", baseOrigin))
    );
  }

  return NextResponse.redirect(
    new URL("/login?error=VerificationFailed", baseOrigin)
  );
}
