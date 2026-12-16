import { Suspense } from "react";
import { redirect } from "next/navigation";

export default function UserExplorePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-6xl animate-pulse px-4 py-8">
          <div className="h-16 rounded-3xl bg-neutral-200" />
        </div>
      }
    >
      <UserExploreRedirect params={params} />
    </Suspense>
  );
}

async function UserExploreRedirect({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<null> {
  const { username } = await params;
  let cleaned = username || "";
  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // Keep raw segment if malformed
  }
  cleaned = cleaned.trim().toLowerCase();
  if (cleaned) {
    redirect(`/${encodeURIComponent(cleaned)}/discover`);
  }
  redirect("/discover");
}
