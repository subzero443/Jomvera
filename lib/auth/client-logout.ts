"use client";

import { createClient } from "@/lib/supabase/client";
import { DEFAULT_SETTINGS, socialStore } from "@/lib/jomvera-store";

const SUBSCRIPTION_PROMPT_SESSION_KEY = "jomvera-subscription-prompt-dismissed";

/**
 * Signs out the current user across server cookies and browser client state,
 * clears cached session state, and navigates directly back to /login.
 */
export async function performClientLogout(): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch {
    // Continue clearing client state even if network request fails
  }

  try {
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    ) {
      const supabase = createClient();
      await supabase.auth.signOut();
    }
  } catch {
    // Ignore client-side signOut errors when already signed out
  }

  try {
    window.sessionStorage.removeItem(SUBSCRIPTION_PROMPT_SESSION_KEY);
    window.sessionStorage.removeItem(
      "jomvera_verified_creator_banner_dismissed"
    );
  } catch {
    // Ignore restricted storage environments
  }

  try {
    window.localStorage.removeItem("jomvera_remember_me");
    socialStore.saveSettings(DEFAULT_SETTINGS);
  } catch {
    // Ignore localStorage restrictions
  }

  if (typeof window !== "undefined") {
    window.location.assign("/login");
  }
}
