import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_AUTH_COOKIE_NAME } from "@/lib/supabase/admin-session-constants";

const REMEMBER_ME_COOKIE_NAME = "jomvera_remember_me";
const REMEMBER_ME_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const ADMIN_ROOM_PATH = "/auth/admin-room";

/**
 * Copies any refreshed Supabase auth / remember-me cookies onto a redirect response
 * so rotated refresh tokens are never dropped during middleware redirects.
 */
function createRedirectWithSessionCookies(
  targetUrl: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(targetUrl);
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });
  return redirectResponse;
}

/**
 * Refreshes user and admin sessions independently and routes admin pages
 * through the dedicated admin cookie.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

  const isAdminRoomRoute =
    pathname === ADMIN_ROOM_PATH || pathname.startsWith(`${ADMIN_ROOM_PATH}/`);
  const isAdminAuthApi =
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/") ||
    pathname === "/api/auth/admin-login" ||
    pathname === "/api/auth/admin-logout";
  const isLegacyAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/dashboard/admin" ||
    pathname.startsWith("/dashboard/admin/");

  if (isLegacyAdminRoute) {
    return NextResponse.redirect(new URL(ADMIN_ROOM_PATH, request.url));
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    if (isAdminRoomRoute && pathname !== ADMIN_ROOM_PATH) {
      return NextResponse.redirect(new URL(ADMIN_ROOM_PATH, request.url));
    }
    return supabaseResponse;
  }

  if (isAdminRoomRoute) {
    const adminSupabase = createServerClient(supabaseUrl, supabaseKey, {
      cookieOptions: {
        name: ADMIN_AUTH_COOKIE_NAME,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    let adminUser = null;
    try {
      const {
        data: { user },
      } = await adminSupabase.auth.getUser();
      adminUser = user;
    } catch {
      adminUser = null;
    }

    if (pathname !== ADMIN_ROOM_PATH && !adminUser) {
      return NextResponse.redirect(new URL(ADMIN_ROOM_PATH, request.url));
    }

    return supabaseResponse;
  }

  if (isAdminAuthApi) {
    return supabaseResponse;
  }

  const rememberPref = request.cookies.get(REMEMBER_ME_COOKIE_NAME)?.value;

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        const expiresAt = new Date(
          Date.now() + REMEMBER_ME_MAX_AGE_SECONDS * 1000
        );
        cookiesToSet.forEach(({ name, value, options }) => {
          const isClearing = !value || options?.maxAge === 0;
          if (!isClearing && rememberPref === "1") {
            supabaseResponse.cookies.set(name, value, {
              ...options,
              path: options?.path || "/",
              sameSite: options?.sameSite || "lax",
              secure: options?.secure ?? process.env.NODE_ENV === "production",
              maxAge: REMEMBER_ME_MAX_AGE_SECONDS,
              expires: expiresAt,
            });
          } else if (!isClearing && rememberPref === "0") {
            const sessionOptions = { ...options };
            delete sessionOptions.maxAge;
            delete sessionOptions.expires;
            supabaseResponse.cookies.set(name, value, sessionOptions);
          } else {
            supabaseResponse.cookies.set(name, value, options);
          }
        });
        if (
          rememberPref === "1" &&
          cookiesToSet.some(
            (cookie) => Boolean(cookie.value) && cookie.options?.maxAge !== 0
          )
        ) {
          supabaseResponse.cookies.set(REMEMBER_ME_COOKIE_NAME, "1", {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: REMEMBER_ME_MAX_AGE_SECONDS,
            expires: expiresAt,
          });
        }
      },
    },
  });

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    return supabaseResponse;
  }

  const isPersonalizedLoginRoute =
    /^\/login\/auth-users\/[^/]+$/.test(pathname);

  if (pathname.startsWith("/dashboard") && !user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return createRedirectWithSessionCookies(loginUrl, supabaseResponse);
  }

  const isLandingRoot =
    pathname === "/" && request.nextUrl.searchParams.get("public") !== "1";

  if (
    (isLandingRoot ||
      pathname === "/login" ||
      isPersonalizedLoginRoute ||
      pathname === "/register") &&
    user
  ) {
    let handle = user.user_metadata?.handle;
    if (typeof handle !== "string" || !handle) {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("handle")
          .eq("id", user.id)
          .maybeSingle();
        handle = profile?.handle;
      } catch {
        handle = undefined;
      }
    }

    const destination =
      typeof handle === "string" && handle
        ? `/${encodeURIComponent(handle)}/opportunities`
        : "/opportunities";
    return createRedirectWithSessionCookies(
      new URL(destination, request.url),
      supabaseResponse
    );
  }

  // Personalize nav URLs (e.g. /home -> /{username}/home, /discover -> /{username}/discover)
  // whenever a signed-in user visits an unscoped nav route
  const isUnscopedNavRoute =
    /^\/(home|discover(\/[^/]+)?|opportunities|activity|notifications|creators|creator-rank|creator-studio|explore|subscriptions|settings)$/.test(
      pathname
    );

  if (isUnscopedNavRoute && user) {
    let handle = user.user_metadata?.handle;
    if (typeof handle !== "string" || !handle) {
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("handle")
          .eq("id", user.id)
          .maybeSingle();
        handle = profile?.handle;
      } catch {
        handle = undefined;
      }
    }

    if (typeof handle === "string" && handle) {
      const targetUrl = new URL(
        `/${encodeURIComponent(handle)}${pathname}`,
        request.url
      );
      targetUrl.search = request.nextUrl.search;
      return createRedirectWithSessionCookies(targetUrl, supabaseResponse);
    }
  }

  return supabaseResponse;
}
