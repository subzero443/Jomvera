import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { MEDIA_CONFIG } from "@/lib/media-config";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store" };

const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "auth",
  "login",
  "register",
  "logout",
  "home",
  "discover",
  "opportunities",
  "activity",
  "notifications",
  "messages",
  "profile",
  "profiles",
  "create",
  "creators",
  "creator-rank",
  "creator-studio",
  "explore",
  "subscriptions",
  "settings",
  "ads",
  "post",
  "posts",
  "support",
  "privacy",
  "terms",
  "forgot-password",
  "reset-password",
  "member",
]);

function validateOwnStorageUrl(rawValue: unknown, userId: string): {
  valid: boolean;
  value?: string | null;
  error?: string;
} {
  if (rawValue === null || rawValue === "") {
    return { valid: true, value: null };
  }
  if (typeof rawValue !== "string") {
    return { valid: false, error: "Invalid image URL format." };
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    return { valid: false, error: "Storage host is not configured." };
  }

  try {
    const parsed = new URL(trimmed);
    const expectedHost = new URL(supabaseUrl).hostname;
    const expectedPrefix = `/storage/v1/object/public/${MEDIA_CONFIG.storage.bucketName}/${userId}/`;

    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.hostname !== expectedHost ||
      !parsed.pathname.startsWith(expectedPrefix)
    ) {
      return {
        valid: false,
        error: "Profile images must be uploaded to your Jomvera storage.",
      };
    }

    return { valid: true, value: trimmed };
  } catch {
    return { valid: false, error: "Invalid image URL." };
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to update your profile." },
        { status: 401, headers: PRIVATE_HEADERS }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const updates: Record<string, string | boolean | null> = {};

    const rawHandleInput =
      "handle" in body ? body.handle : "username" in body ? body.username : undefined;

    if (rawHandleInput !== undefined) {
      if (typeof rawHandleInput !== "string") {
        return NextResponse.json(
          { error: "Username must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const normalizedHandle = rawHandleInput
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();

      if (!/^[a-z0-9_]{3,24}$/.test(normalizedHandle)) {
        return NextResponse.json(
          {
            error:
              "Username must be 3–24 characters and contain only lowercase letters, numbers, and underscores.",
          },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }

      if (RESERVED_HANDLES.has(normalizedHandle)) {
        return NextResponse.json(
          { error: "That username is reserved. Please choose another one." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }

      const admin = createAdminClient();
      const { data: existingHandleOwner, error: handleCheckError } = await admin
        .from("profiles")
        .select("id")
        .ilike("handle", normalizedHandle)
        .neq("id", user.id)
        .maybeSingle();

      if (handleCheckError) {
        return NextResponse.json(
          { error: "Unable to verify username availability. Please try again." },
          { status: 503, headers: PRIVATE_HEADERS }
        );
      }

      if (existingHandleOwner) {
        return NextResponse.json(
          { error: "That username is already taken. Please choose another one." },
          { status: 409, headers: PRIVATE_HEADERS }
        );
      }

      updates.handle = normalizedHandle;
    }

    if ("full_name" in body) {
      if (typeof body.full_name !== "string") {
        return NextResponse.json(
          { error: "Display name must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const trimmed = body.full_name.trim();
      if (trimmed.length < 1 || trimmed.length > 60) {
        return NextResponse.json(
          { error: "Display name must be between 1 and 60 characters." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      updates.full_name = trimmed;
    }

    if ("bio" in body) {
      if (typeof body.bio !== "string") {
        return NextResponse.json(
          { error: "Bio must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const trimmed = body.bio.trim();
      if (trimmed.length > 280) {
        return NextResponse.json(
          { error: "Bio cannot exceed 280 characters." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      updates.bio = trimmed;
    }

    if ("campus" in body) {
      if (typeof body.campus !== "string") {
        return NextResponse.json(
          { error: "Campus must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      const trimmed = body.campus.trim();
      if (trimmed.length > 80) {
        return NextResponse.json(
          { error: "Campus cannot exceed 80 characters." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      updates.campus = trimmed;
    }

    if ("website_url" in body) {
      if (body.website_url === null || body.website_url === "") {
        updates.website_url = null;
      } else if (typeof body.website_url !== "string") {
        return NextResponse.json(
          { error: "Website URL must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      } else {
        const trimmed = body.website_url.trim();
        if (!trimmed) {
          updates.website_url = null;
        } else if (trimmed.length > 200) {
          return NextResponse.json(
            { error: "Website URL cannot exceed 200 characters." },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        } else {
          try {
            const parsed = new URL(trimmed);
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
              return NextResponse.json(
                { error: "Website URL must start with http:// or https://." },
                { status: 400, headers: PRIVATE_HEADERS }
              );
            }
            updates.website_url = trimmed;
          } catch {
            return NextResponse.json(
              { error: "Please enter a valid website URL." },
              { status: 400, headers: PRIVATE_HEADERS }
            );
          }
        }
      }
    }

    if ("is_private" in body) {
      if (typeof body.is_private !== "boolean") {
        return NextResponse.json(
          { error: "Privacy setting must be true or false." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      updates.is_private = body.is_private;
    }

    if ("avatar_url" in body) {
      const check = validateOwnStorageUrl(body.avatar_url, user.id);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      updates.avatar_url = check.value ?? null;
    }

    if ("banner_url" in body) {
      const check = validateOwnStorageUrl(body.banner_url, user.id);
      if (!check.valid) {
        return NextResponse.json(
          { error: check.error },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      }
      updates.banner_url = check.value ?? null;
    }

    if ("business_category" in body) {
      if (body.business_category === null || body.business_category === "") {
        updates.business_category = null;
      } else if (typeof body.business_category !== "string") {
        return NextResponse.json(
          { error: "Business category must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      } else {
        const trimmed = body.business_category.trim();
        if (trimmed.length > 60) {
          return NextResponse.json(
            { error: "Business category cannot exceed 60 characters." },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        }
        updates.business_category = trimmed || null;
      }
    }

    if ("phone" in body) {
      if (body.phone === null || body.phone === "") {
        updates.phone = null;
      } else if (typeof body.phone !== "string") {
        return NextResponse.json(
          { error: "WhatsApp phone number must be text." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      } else {
        const trimmed = body.phone.trim();
        const digitsOnly = trimmed.replace(/\D/g, "");
        if (trimmed && (digitsOnly.length < 7 || trimmed.length > 24 || !/^[+\d\s()-]+$/.test(trimmed))) {
          return NextResponse.json(
            { error: "Enter a valid WhatsApp phone number." },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        }
        updates.phone = trimmed || null;
      }
    }

    if ("date_of_birth" in body) {
      if (body.date_of_birth === null || body.date_of_birth === "") {
        updates.date_of_birth = null;
      } else if (typeof body.date_of_birth !== "string") {
        return NextResponse.json(
          { error: "Date of birth must be a valid date string." },
          { status: 400, headers: PRIVATE_HEADERS }
        );
      } else {
        const trimmed = body.date_of_birth.trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
          return NextResponse.json(
            { error: "Enter a valid date of birth (YYYY-MM-DD)." },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        }
        const parsed = new Date(`${trimmed}T00:00:00Z`);
        const today = new Date();
        const ageYears =
          (today.getTime() - parsed.getTime()) / (365.25 * 24 * 60 * 60 * 1000);
        if (
          Number.isNaN(parsed.getTime()) ||
          parsed.toISOString().slice(0, 10) !== trimmed ||
          ageYears < 13 ||
          ageYears > 120
        ) {
          return NextResponse.json(
            { error: "Enter a valid date of birth (must be at least 13 years old)." },
            { status: 400, headers: PRIVATE_HEADERS }
          );
        }
        updates.date_of_birth = trimmed;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "Nothing to update." },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select(
        "full_name, handle, phone, date_of_birth, bio, campus, website_url, is_private, avatar_url, banner_url, business_category"
      )
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "That username is already taken. Please choose another one." },
          { status: 409, headers: PRIVATE_HEADERS }
        );
      }
      return NextResponse.json(
        { error: error.message },
        { status: 400, headers: PRIVATE_HEADERS }
      );
    }

    // Keep Supabase Auth user_metadata in sync so server-side route guards and session fallbacks match immediately
    if (
      typeof updates.handle === "string" ||
      typeof updates.full_name === "string" ||
      typeof updates.phone === "string" ||
      typeof updates.date_of_birth === "string"
    ) {
      try {
        const metaUpdates: Record<string, string> = {};
        if (typeof updates.handle === "string") {
          metaUpdates.handle = updates.handle;
        }
        if (typeof updates.full_name === "string") {
          metaUpdates.full_name = updates.full_name;
        }
        if (typeof updates.phone === "string") {
          metaUpdates.phone = updates.phone;
        }
        if (typeof updates.date_of_birth === "string") {
          metaUpdates.date_of_birth = updates.date_of_birth;
        }
        await supabase.auth.updateUser({ data: metaUpdates });
      } catch {
        // profiles.handle is already persisted as the source of truth
      }
    }

    return NextResponse.json(
      { success: true, profile: data },
      { headers: PRIVATE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to update profile.";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_HEADERS }
    );
  }
}
