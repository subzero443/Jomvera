import { createClient } from "@/lib/supabase/server";
import { NextResponse, type NextRequest } from "next/server";

function resolveSafeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  return trimmed;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const safeNext = resolveSafeNextPath(requestUrl.searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Honor explicit safe internal redirects like /reset-password first
      if (safeNext && safeNext !== "/") {
        return NextResponse.redirect(new URL(safeNext, request.url));
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const handle = user.user_metadata?.handle;
        const destination =
          typeof handle === "string" && handle
            ? `/${encodeURIComponent(handle)}/home`
            : "/home";
        return NextResponse.redirect(new URL(destination, request.url));
      }

      return NextResponse.redirect(new URL(safeNext || "/", request.url));
    }
  }

  return NextResponse.redirect(
    new URL("/login?error=VerificationFailed", request.url)
  );
}
