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
  const { username: rawUsername } = await params;
  let username = rawUsername || "";
  try {
    username = decodeURIComponent(username);
  } catch {
    // Keep raw segment if malformed
  }

  const viewer = await getAuthenticatedProfile();

  if (!viewer) {
    if (!username || username.toLowerCase() === "member") {
      redirect("/login");
    }
    redirect(`/login/auth-users/${encodeURIComponent(username)}`);
  }

  if (!username || username.toLowerCase() === "member") {
    redirect(`/${encodeURIComponent(viewer.handle)}/profile`);
  }

  return (
    <CreatorProfilePage
      username={username}
      viewerUsername={viewer.handle}
    />
  );
}
