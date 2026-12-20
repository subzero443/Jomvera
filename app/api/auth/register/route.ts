import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAuthSiteUrl } from "@/lib/supabase/site-url";

function buildBaseHandle(fullName: string, email: string): string {
  const fromName = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 18);
  const fromEmail = email
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "")
    .slice(0, 18);

  const candidate = fromName.length >= 3 ? fromName : fromEmail;
  if (candidate.length >= 3) return candidate;
  return `member_${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Invalid registration data." },
        { status: 400 }
      );
    }

    const { email, password, full_name, campus, phone, username } = body as Record<
      string,
      unknown
    >;

    if (
      typeof password !== "string" ||
      !password ||
      typeof full_name !== "string" ||
      !full_name.trim()
    ) {
      return NextResponse.json(
        { error: "Full name, email address, phone number, and password are required." },
        { status: 400 }
      );
    }

    const normalizedPhone = typeof phone === "string" ? phone.trim() : "";
    const phoneDigits = normalizedPhone.replace(/\D/g, "");
    if (
      !normalizedPhone ||
      phoneDigits.length < 7 ||
      normalizedPhone.length > 24 ||
      !/^[+\d\s()-]+$/.test(normalizedPhone)
    ) {
      return NextResponse.json(
        { error: "Enter a valid WhatsApp phone number." },
        { status: 400 }
      );
    }

    const normalizedCampus = typeof campus === "string" ? campus.trim() : "";

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: registrationSetting, error: settingsError } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "registration_enabled")
      .maybeSingle();

    if (settingsError || !registrationSetting) {
      return NextResponse.json(
        {
          error: "Registration settings are unavailable. Please try again later.",
        },
        { status: 503 }
      );
    }

    if (registrationSetting.value === false) {
      return NextResponse.json(
        { error: "New registrations are temporarily closed." },
        { status: 403 }
      );
    }

    const requestedUsername =
      typeof username === "string" ? username.trim().toLowerCase() : "";

    let resolvedHandle = "";
    if (requestedUsername) {
      if (!/^[a-z0-9_]{3,24}$/.test(requestedUsername)) {
        return NextResponse.json(
          {
            error:
              "Username must be 3–24 characters and contain only letters, numbers, and underscores.",
          },
          { status: 400 }
        );
      }
      const { data: existingProfile, error: usernameError } = await supabase
        .from("profiles")
        .select("id")
        .eq("handle", requestedUsername)
        .maybeSingle();

      if (usernameError) {
        return NextResponse.json(
          {
            error: "Unable to check username availability. Please try again.",
          },
          { status: 503 }
        );
      }

      if (existingProfile) {
        return NextResponse.json(
          { error: "That username is already taken." },
          { status: 409 }
        );
      }
      resolvedHandle = requestedUsername;
    } else {
      const baseHandle = buildBaseHandle(full_name.trim(), normalizedEmail);
      const candidates = [
        baseHandle,
        `${baseHandle.slice(0, 18)}_${Math.floor(1000 + Math.random() * 9000)}`,
        `${baseHandle.slice(0, 17)}_${Math.random().toString(36).slice(2, 7)}`,
      ];

      for (const candidate of candidates) {
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .eq("handle", candidate)
          .maybeSingle();
        if (!existing) {
          resolvedHandle = candidate;
          break;
        }
      }

      if (!resolvedHandle) {
        resolvedHandle = `member_${Date.now().toString(36).slice(-6)}`;
      }
    }

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        data: {
          full_name: full_name.trim(),
          handle: resolvedHandle,
          account_roles: ["standard"],
          role: "standard",
          subscription_tier: "STANDARD",
          contact_email: normalizedEmail,
          phone: normalizedPhone,
          ...(normalizedCampus ? { campus: normalizedCampus } : {}),
        },
        emailRedirectTo: `${resolveAuthSiteUrl(request)}/auth/callback`,
      },
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Ensure profiles.phone is saved immediately in Supabase
    if (data.user?.id && normalizedPhone) {
      try {
        const admin = createAdminClient();
        await admin
          .from("profiles")
          .update({ phone: normalizedPhone })
          .eq("id", data.user.id);
      } catch {
        // user_metadata.phone is also stored as fallback
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "Welcome to Jomvera! Please check your email to verify your account.",
      user: data.user,
      session: data.session,
      handle: resolvedHandle,
      redirectPath: `/login/auth-users/${encodeURIComponent(resolvedHandle)}`,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
