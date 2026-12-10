"use client";

import { useState } from "react";
import AppShell from "@/components/jomvera/AppShell";
import SubscriptionCenter from "@/components/jomvera/SubscriptionCenter";
import { socialStore } from "@/lib/jomvera-store";

export default function SubscriptionsPage() {
  const [username] = useState(() => socialStore.getSettings().currentUsername);

  return (
    <AppShell currentUsername={username}>
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <SubscriptionCenter />
      </div>
    </AppShell>
  );
}
