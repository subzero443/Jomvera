import { createClient } from "@/lib/supabase/server";

export interface AuthenticatedProfile {
  id: string;
  handle: string;
  fullName: string | null;
  campus: string | null;
}

export async function getAuthenticatedProfile(): Promise<AuthenticatedProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError && authError.name !== "AuthSessionMissingError") {
    throw new Error("Unable to verify your sign-in session.");
  }
  if (!user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("handle, full_name, campus")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) throw new Error("Unable to load your account profile.");
  if (!profile?.handle) return null;

  return {
    id: user.id,
    handle: profile.handle,
    fullName: profile.full_name,
    campus: profile.campus,
  };
}
