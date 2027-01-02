import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import JomveraAiPricingCards from "@/components/jomvera/JomveraAiPricingCards";
import { ArrowRight, Building2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Jomvera AI Pricing — Free, Basic, Premium & 7-Day Sprint Pass",
  description:
    "Verified Scholarships. Live-Tracked. Free forever to discover & track live provider updates. Upgrade for more Jomvera AI chats, SOP grades, A4 exports, Vault space & the Yellow Verified Badge.",
};

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950 dark:bg-[#09090B] dark:text-white">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <JomveraAiPricingCards mode="public" callbackPath="/pricing" />

        {/* B2B & Partner Pricing Note */}
        <div className="mt-10 flex flex-col gap-4 rounded-3xl border border-neutral-200 bg-white p-6 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-[#141418]">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-[#C98E00] dark:bg-amber-500/10">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-black text-neutral-950 dark:text-white">
                Scholarship bodies, tech companies &amp; campus brands
              </h2>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Reach verified African students through Partner Drops, self-serve
                Sponsored Ads (₦2,000–₦35,000), Sponsored Events, or Business
                Profiles (₦8,000–₦12,000/mo).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/business"
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-extrabold text-neutral-900 hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <span>Business Portal</span>
            </Link>
            <Link
              href="/partners"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] hover:bg-neutral-800"
            >
              <span>Partner With Us</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
