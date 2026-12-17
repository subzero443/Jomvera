import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/lib/authenticated-profile";

export default function UserCreatePostPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-6xl animate-pulse px-3 py-5 sm:px-6 sm:py-8">
          <div className="h-24 rounded-3xl bg-neutral-200" />
        </div>
      }
    >
      <UserCreatePostRedirect params={params} />
    </Suspense>
  );
}

async function UserCreatePostRedirect({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<null> {
  const { username } = await params;
  const account = await getAuthenticatedProfile();

  if (!account) {
    redirect(`/login/auth-users/${encodeURIComponent(username)}`);
  }

  redirect(`/${encodeURIComponent(account.handle)}/home`);
}
