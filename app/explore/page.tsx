"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import ExplorePanel, {
  ExploreSearchCategory,
} from "@/components/jomvera/ExplorePanel";
import { socialStore } from "@/lib/jomvera-store";
import { Loader2 } from "lucide-react";

function ExploreContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialTab =
    (searchParams.get("tab") as ExploreSearchCategory) || "posts";
  const [settings] = useState(() => socialStore.getSettings());

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <ExplorePanel
          initialQuery={initialQuery}
          initialTab={initialTab}
          showHeading
        />
      </div>
    </AppShell>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <ExploreContent />
    </Suspense>
  );
}
