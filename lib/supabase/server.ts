import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const REMEMBER_ME_COOKIE_NAME = "jomvera_remember_me";
export const REMEMBER_ME_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

export interface CreateServerSupabaseOptions {
  /**
   * When true, persist Supabase auth cookies for 30 days.
   * When false, store auth cookies as browser session cookies (expire on close).
   * When omitted, respect the existing `jomvera_remember_me` cookie preference.
   */
  rememberMe?: boolean;
}

/**
 * Creates a Supabase client for use in Server Components, Server Actions, and Route Handlers.
 */
export async function createClient(
  clientOptions: CreateServerSupabaseOptions = {}
) {
  const cookieStore = await cookies();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const existingPref = cookieStore.get(REMEMBER_ME_COOKIE_NAME)?.value;
  const effectiveRememberMe =
    typeof clientOptions.rememberMe === "boolean"
      ? clientOptions.rememberMe
      : existingPref === "1"
        ? true
        : existingPref === "0"
          ? false
          : undefined;

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            const isClearing = !value || options?.maxAge === 0;
            if (isClearing || effectiveRememberMe === undefined) {
              cookieStore.set(name, value, options);
              return;
            }
            if (effectiveRememberMe) {
              cookieStore.set(name, value, {
                ...options,
                path: options?.path || "/",
                sameSite: options?.sameSite || "lax",
                secure:
                  options?.secure ?? process.env.NODE_ENV === "production",
                maxAge: REMEMBER_ME_MAX_AGE_SECONDS,
                expires: new Date(
                  Date.now() + REMEMBER_ME_MAX_AGE_SECONDS * 1000
                ),
              });
            } else {
              const sessionOptions = { ...options };
              delete sessionOptions.maxAge;
              delete sessionOptions.expires;
              cookieStore.set(name, value, sessionOptions);
            }
          });
        } catch {
          // The `setAll` method was called from a Server Component.
          // This can be ignored if you have middleware refreshing user sessions.
        }
      },
    },
  });
}
