import { Suspense } from "react";
import { redirect } from "next/navigation";
import CreatorProfilePage from "@/components/jomvera/CreatorProfilePage";
import { getAuthenticatedProfile } from "@/lib/authenticated-profile";

export default function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
          <div className="h-40 animate-pulse rounded-[1.75rem] bg-neutral-200 sm:h-56" />
          <div className="mx-2 -mt-9 h-56 animate-pulse rounded-3xl bg-white shadow-sm sm:mx-5 sm:-mt-14" />
        </div>
      }
    >
      <AuthenticatedUserProfilePage params={params} />
    </Suspense>
  );
}

async function AuthenticatedUserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const viewer = await getAuthenticatedProfile();

  if (!viewer) {
    redirect(`/login/auth-users/${encodeURIComponent(username)}`);
  }

  return (
    <CreatorProfilePage
      username={username}
      viewerUsername={viewer.handle}
    />
  );
}
