import { Suspense } from "react";
import { redirect } from "next/navigation";
import CreatePostComposer from "@/components/jomvera/CreatePostComposer";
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
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div className="h-[34rem] rounded-3xl bg-neutral-100" />
            <div className="h-[34rem] rounded-3xl bg-neutral-100" />
          </div>
        </div>
      }
    >
      <AuthenticatedUserCreatePostPage params={params} />
    </Suspense>
  );
}

async function AuthenticatedUserCreatePostPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const account = await getAuthenticatedProfile();

  if (!account) {
    redirect(`/login/auth-users/${encodeURIComponent(username)}`);
  }
  if (account.handle.toLowerCase() !== username.toLowerCase()) {
    redirect(`/${encodeURIComponent(account.handle)}/create`);
  }

  return <CreatePostComposer account={account} />;
}
