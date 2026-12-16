import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/lib/authenticated-profile";

interface AuthenticatedUserRouteProps {
  params: Promise<{ username: string; slug?: string }>;
  section: string;
  children: React.ReactNode;
}

export default function AuthenticatedUserRoute({
  params,
  section,
  children,
}: AuthenticatedUserRouteProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-6xl animate-pulse px-4 py-6 sm:px-6">
          <div className="h-16 rounded-3xl bg-neutral-200" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="h-48 rounded-3xl bg-neutral-100" />
            <div className="h-48 rounded-3xl bg-neutral-100" />
            <div className="h-48 rounded-3xl bg-neutral-100" />
          </div>
        </div>
      }
    >
      <GuardedUserSection params={params} section={section}>
        {children}
      </GuardedUserSection>
    </Suspense>
  );
}

async function GuardedUserSection({
  params,
  section,
  children,
}: AuthenticatedUserRouteProps) {
  const resolved = await params;
  let username = resolved.username || "";
  try {
    username = decodeURIComponent(username);
  } catch {
    // Keep raw segment if malformed
  }
  const account = await getAuthenticatedProfile();

  if (!account) {
    if (!username || username.toLowerCase() === "member") {
      redirect("/login");
    }
    redirect(`/login/auth-users/${encodeURIComponent(username)}`);
  }

  if (account.handle.toLowerCase() !== username.toLowerCase()) {
    const suffix = resolved.slug
      ? `${section}/${encodeURIComponent(resolved.slug)}`
      : section;
    redirect(`/${encodeURIComponent(account.handle)}/${suffix}`);
  }

  return <>{children}</>;
}
