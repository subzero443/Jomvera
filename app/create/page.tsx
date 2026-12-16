import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/lib/authenticated-profile";

export default function CreatePostPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-6xl animate-pulse px-4 py-8">
          <div className="h-24 rounded-3xl bg-neutral-200" />
        </div>
      }
    >
      <CreatePostRedirect />
    </Suspense>
  );
}

async function CreatePostRedirect(): Promise<null> {
  const account = await getAuthenticatedProfile();
  if (!account) redirect("/login");
  redirect(`/${encodeURIComponent(account.handle)}/create`);
}
