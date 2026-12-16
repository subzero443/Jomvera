import { unstable_rethrow } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface AuthenticatedProfile {
  id: string;
  handle: string;
  fullName: string | null;
  campus: string | null;
}

export async function getAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("handle, full_name, campus")
      .eq("id", user.id)
      .maybeSingle();

    const metadataHandle =
      typeof user.user_metadata?.handle === "string"
        ? user.user_metadata.handle.trim()
        : "";
    const resolvedHandle =
      (!profileError && profile?.handle?.trim()) || metadataHandle;

    if (!resolvedHandle) {
      return null;
    }

    return {
      id: user.id,
      handle: resolvedHandle,
      fullName:
        (!profileError ? profile?.full_name : null) ??
        (typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : null),
      campus:
        (!profileError ? profile?.campus : null) ??
        (typeof user.user_metadata?.campus === "string"
          ? user.user_metadata.campus
          : null),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Failed to resolve authenticated profile:", error);
    return null;
  }
}
