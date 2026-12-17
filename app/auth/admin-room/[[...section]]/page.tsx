import { redirect, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import AdminLoginClient from "@/components/jomvera/AdminLoginClient";
import AdminModerationClient from "@/components/jomvera/AdminModerationClient";
import { createAdminSessionClient } from "@/lib/supabase/admin-session";

const ADMIN_SECTIONS = new Set([
  "overview",
  "users",
  "posts",
  "videos",
  "messages",
  "businesses",
  "ads",
  "reports",
  "revenue",
  "exports",
  "report",
  "export-reports",
  "settings",
  // Legacy aliases kept valid so old bookmarks never 404
  "content",
  "campuses",
  "earnings",
]);

function AdminRoomFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B0B0D] px-4 text-sm font-semibold text-neutral-400">
      Loading Jomvera Admin Control Room…
    </main>
  );
}

export default function AdminRoomPage(props: {
  params: Promise<{ section?: string[] }>;
}) {
  return (
    <Suspense fallback={<AdminRoomFallback />}>
      <AdminRoomContent {...props} />
    </Suspense>
  );
}

async function AdminRoomContent({
  params,
}: {
  params: Promise<{ section?: string[] }>;
}) {
  await connection();
  const { section } = await params;
  const requestedSection = section?.[0];

  if (
    (section && section.length > 1) ||
    (requestedSection && !ADMIN_SECTIONS.has(requestedSection))
  ) {
    redirect("/auth/admin-room");
  }

  let supabase;
  try {
    supabase = await createAdminSessionClient();
  } catch (err) {
    unstable_rethrow(err);
    return (
      <AdminLoginClient initialError="Admin authentication is not configured yet." />
    );
  }

  let user = null;
  let authError: { name?: string } | null = null;
  try {
    const res = await supabase.auth.getUser();
    user = res.data.user;
    authError = res.error;
  } catch (err) {
    unstable_rethrow(err);
    return (
      <AdminLoginClient initialError="Unable to verify the admin session. Please sign in again." />
    );
  }

  if (authError?.name === "AuthSessionMissingError" || !user) {
    return <AdminLoginClient />;
  }

  if (authError) {
    return (
      <AdminLoginClient initialError="Unable to verify the admin session. Please sign in again." />
    );
  }

  let profile: { role?: string | null; status?: string | null; email?: string | null } | null = null;
  let profileError: unknown = null;
  try {
    const res = await supabase
      .from("profiles")
      .select("role, status, email")
      .eq("id", user.id)
      .maybeSingle();
    profile = res.data;
    profileError = res.error;
  } catch (err) {
    profileError = err;
  }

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
      initialSection={requestedSection}
    />
  );
}
