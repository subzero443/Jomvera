import { Suspense } from "react";
import MessagesPageClient from "@/components/jomvera/MessagesPageClient";

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-6xl animate-pulse px-4 py-6">
          <div className="h-16 rounded-3xl bg-neutral-200" />
          <div className="mt-4 h-96 rounded-3xl bg-neutral-100" />
        </div>
      }
    >
      <MessagesPageClient />
    </Suspense>
  );
}
