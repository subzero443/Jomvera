import { createBrowserClient } from "@supabase/ssr";

const REMEMBER_ME_STORAGE_KEY = "jomvera_remember_me";
const REMEMBER_ME_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

/**
 * Creates a Supabase client for use in Client Components (Browser).
 * Respects the user's 30-day "Remember me" preference for browser-side token refreshes.
 */
export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  let rememberMe = true;
  if (typeof window !== "undefined") {
    try {
      rememberMe = window.localStorage.getItem(REMEMBER_ME_STORAGE_KEY) !== "0";
    } catch {
      rememberMe = true;
    }
  }

  return createBrowserClient(supabaseUrl, supabaseKey, {
    cookieOptions: {
      path: "/",
      sameSite: "lax",
      secure:
        typeof window !== "undefined"
          ? window.location.protocol === "https:"
          : process.env.NODE_ENV === "production",
      ...(rememberMe ? { maxAge: REMEMBER_ME_MAX_AGE_SECONDS } : {}),
    },
  });
}
