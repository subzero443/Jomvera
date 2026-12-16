"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import SponsoredAdsManager from "@/components/jomvera/SponsoredAdsManager";
import { socialStore } from "@/lib/jomvera-store";
import { isSponsoredAdCampaignId } from "@/lib/subscriptions";

function SponsoredAdsPageContent() {
  const searchParams = useSearchParams();
  const [username] = useState(() => socialStore.getSettings().currentUsername);
  const planParam = searchParams.get("plan") || searchParams.get("advertise");
  const tabParam = searchParams.get("tab");
  const initialPlan = isSponsoredAdCampaignId(planParam)
    ? planParam
    : "PROMO_7_DAYS";
  const initialTab =
    tabParam === "campaigns" || tabParam === "history" ? tabParam : "create";

  return (
    <AppShell currentUsername={username}>
      <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-6">
        <SponsoredAdsManager
          initialCampaignPlan={initialPlan}
          initialTab={initialTab}
          callbackPath="/ads"
        />
      </div>
    </AppShell>
  );
}

export default function SponsoredAdsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAFAF8] p-8 text-center text-sm text-neutral-500">
          Loading Jomvera Sponsored Ads...
        </div>
      }
    >
      <SponsoredAdsPageContent />
    </Suspense>
  );
}
