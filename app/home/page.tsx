import { Suspense } from "react";
import HomeFeed from "@/components/jomvera/HomeFeed";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto min-h-screen max-w-7xl animate-pulse px-4 py-6 lg:px-8">
          <div className="h-14 rounded-2xl bg-neutral-200" />
          <div className="mt-4 h-32 rounded-3xl bg-neutral-100" />
          <div className="mt-4 h-56 rounded-3xl bg-neutral-100" />
        </main>
      }
    >
      <HomeFeed />
    </Suspense>
  );
}
