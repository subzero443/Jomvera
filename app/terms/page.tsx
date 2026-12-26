import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import {
  buildSupportGmailUrl,
  JOMVERA_SUPPORT_EMAIL,
} from "@/lib/support";
import { ArrowUpRight, FileText, Mail } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing Jomvera AI opportunity discovery, student networking, Campus Businesses, Campus Events, Sponsored Ads, Creator Pro, and community standards.",
};

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <article className="rounded-[30px] border border-neutral-200 bg-white p-6 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
            <FileText className="h-3.5 w-3.5" />
            <span>Terms of Service</span>
          </span>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
            Jomvera Terms of Service
          </h1>
          <p className="mt-2 text-xs font-bold text-neutral-500">
            Effective Date: 2026 · Support:{" "}
            <a
              href={buildSupportGmailUrl({
                subject: "Jomvera Terms Inquiry",
              })}
              target="_blank"
              rel="noreferrer"
              className="text-[#CA8A04] underline"
            >
              {JOMVERA_SUPPORT_EMAIL}
            </a>
          </p>

          <div className="mt-7 space-y-6 text-sm leading-relaxed text-neutral-700">
            <section>
              <h2 className="text-base font-black text-neutral-950">
                1. Ecosystem &amp; Account Eligibility
              </h2>
              <p className="mt-1.5">
                Jomvera is an AI-powered student opportunity, discovery and
                campus commerce network connecting students, builders, creators,
                businesses, and organisations across Africa. You agree to
                provide accurate account details, keep your login secure, and
                uphold constructive, respectful community standards. Accounts
                that post scams, harassment, impersonation, or illegal content
                may be suspended or removed.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                2. Jomvera AI Opportunity Discovery
              </h2>
              <p className="mt-1.5">
                Jomvera AI helps students discover and evaluate scholarships,
                grants, fellowships, internships, entrepreneurship programmes,
                and competitions across Nigeria and internationally. While
                Jomvera strives for accuracy and clearly marks independently
                verified opportunities versus AI-generated recommendations,
                eligibility decisions, deadlines, and final awards are set
                solely by each official provider. Always review official portal
                terms before submitting applications.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                3. Creator Pro Subscriptions &amp; Monetisation
              </h2>
              <p className="mt-1.5">
                Jomvera Creator Pro is billed at <strong>₦1,500/month</strong>{" "}
                via Paystack and unlocks the verified badge, Creator Studio
                analytics, and wider ecosystem discovery while active. Creator
                Subscription Features &amp; Payouts are coming soon and require
                meeting all published monetisation eligibility criteria (18+
                years old, verified account, 500+ followers, 50 active paying
                followers, verified email, recent 30-day activity, and 3+ months
                active complete profile).
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                4. Campus Businesses, Sponsored Ads &amp; Events
              </h2>
              <p className="mt-1.5">
                Campus Business Profiles (Basic ₦8,000/month or Premium
                ₦12,000/month), Sponsored Ads (1-day ₦2,000 · 3-day ₦5,000 ·
                7-day ₦10,000 · 14-day ₦20,000 · 30-day ₦35,000), and Sponsored
                Sponsored Campus Events (₦50,000 – ₦500,000 depending on budget
                selected and large reserved audience seats inside Discover) are
                paid via Paystack. Sponsored placements carry a visible{" "}
                <strong>Sponsored</strong> label, and campus event promotions
                expire automatically after the selected campaign duration (7–30
                days).
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                5. User Contributions &amp; Expiring Media
              </h2>
              <p className="mt-1.5">
                You retain ownership of the opportunities, projects,
                collaborations, knowledge posts, wins, photos, and videos you
                share on Jomvera and grant us permission to display them across
                the platform. Short videos expire automatically after the expiry
                duration you select (24h, 3d, 5d, or 7d), and time-limited
                opportunity listings expire after their stated deadline.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                6. Complaints, Disputes &amp; Contact
              </h2>
              <p className="mt-1.5">
                For any complaint, review, moderation appeal, or billing
                inquiry, contact Jomvera Support directly via Gmail at{" "}
                <a
                  href={buildSupportGmailUrl({
                    subject: "Jomvera Complaint / Support Inquiry",
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="font-extrabold text-[#CA8A04] underline"
                >
                  {JOMVERA_SUPPORT_EMAIL}
                </a>
                .
              </p>
            </section>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5">
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-neutral-700">
              <Link href="/privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/support" className="hover:underline">
                Contact &amp; Support
              </Link>
              <Link href="/" className="hover:underline">
                Home
              </Link>
            </div>

            <a
              href={buildSupportGmailUrl({
                subject: "Jomvera Terms & Support Inquiry",
              })}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-4 py-2 text-xs font-black text-neutral-950 transition hover:bg-[#FDE047]"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Contact via Gmail</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </article>
      </main>
    </div>
  );
}
