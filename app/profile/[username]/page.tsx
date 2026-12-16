import { Suspense } from "react";
import { redirect } from "next/navigation";

export default function LegacyProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-5xl animate-pulse px-4 py-8">
          <div className="h-44 rounded-3xl bg-neutral-200" />
        </div>
      }
    >
      <LegacyProfileRedirect params={params} />
    </Suspense>
  );
}

async function LegacyProfileRedirect({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<null> {
  const { username } = await params;
  redirect(`/${encodeURIComponent(username)}/profile`);
}
