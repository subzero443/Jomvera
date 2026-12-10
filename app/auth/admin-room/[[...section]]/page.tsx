import { redirect } from "next/navigation";
import { connection } from "next/server";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import AdminLoginClient from "@/components/jomvera/AdminLoginClient";
import AdminModerationClient from "@/components/jomvera/AdminModerationClient";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";

const ADMIN_SECTIONS = new Set([
  "overview",
  "users",
  "content",
  "campuses",
  "ads",
  "earnings",
  "settings",
]);

function LocalAdminPreview() {
  return (
    <main className="min-h-screen bg-[#FAFAF8] px-4 py-12 text-neutral-950 sm:px-6">
      <section className="mx-auto max-w-2xl rounded-3xl border border-amber-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-amber-700">
          Local development preview
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">
          Jomvera Admin Room
        </h1>
        <p className="mt-4 text-sm leading-6 text-neutral-600">
          This preview is available without signing in only from localhost
          during development. It does not load or change database data. Admin
          APIs and live moderation actions still require an active superadmin
          session.
        </p>
        <Link
          href="/auth/admin-room?login=1"
          className="mt-6 inline-flex rounded-full bg-neutral-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-neutral-800"
        >
          Sign in to the admin console
        </Link>
      </section>
    </main>
  );
}

function AdminRoomFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4 text-sm font-semibold text-neutral-500">
      Loading admin room…
    </main>
  );
}

export default function AdminRoomPage(props: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ login?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<AdminRoomFallback />}>
      <AdminRoomContent {...props} />
    </Suspense>
  );
}

async function AdminRoomContent({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ login?: string | string[] }>;
}) {
  await connection();
  const [{ section }, { login }] = await Promise.all([params, searchParams]);
  const requestedSection = section?.[0];

  if (
    (section && section.length > 1) ||
    (requestedSection && !ADMIN_SECTIONS.has(requestedSection))
  ) {
    redirect("/auth/admin-room");
  }

  const host = (await headers()).get("host")?.toLowerCase() || "";
  const isLoopbackHost =
    host === "localhost" ||
    host.startsWith("localhost:") ||
    host === "127.0.0.1" ||
    host.startsWith("127.0.0.1:") ||
    host === "[::1]" ||
    host.startsWith("[::1]:");
  const showLocalPreview =
    process.env.NODE_ENV === "development" &&
    isLoopbackHost &&
    login !== "1";

  const supabase = await createAdminSessionClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError?.name === "AuthSessionMissingError") {
    return showLocalPreview ? <LocalAdminPreview /> : <AdminLoginClient />;
  }

  if (authError) {
    return (
      <AdminLoginClient initialError="Unable to verify the admin session. Please sign in again." />
    );
  }

  if (!user) {
    return showLocalPreview ? <LocalAdminPreview /> : <AdminLoginClient />;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, status, email")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return (
      <AdminLoginClient initialError="Unable to verify superadmin access. Please try again." />
    );
  }

  if (profile?.role !== "super_admin" || profile.status !== "active") {
    return (
      <AdminLoginClient initialError="This account does not have active superadmin access." />
    );
  }

  return (
    <AdminModerationClient
      adminEmail={profile.email || user.email || "Admin"}
    />
  );
}
