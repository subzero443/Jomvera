import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import {
  buildSupportGmailUrl,
  JOMVERA_SUPPORT_EMAIL,
} from "@/lib/support";
import { ArrowUpRight, Mail, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Jomvera collects, secures, and protects your account, Jomvera AI scholarship profile, encrypted Inbox messages, business listings, cookies, and payment records.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <article className="rounded-[30px] border border-neutral-200 bg-white p-6 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Privacy Policy</span>
          </span>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
            Jomvera Privacy Policy
          </h1>
          <p className="mt-2 text-xs font-bold text-neutral-500">
            Effective Date: 2026 · Contact:{" "}
            <a
              href={buildSupportGmailUrl({
                subject: "Jomvera Privacy Inquiry",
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
                1. Information We Collect
              </h2>
              <p className="mt-1.5">
                When you create a Jomvera account, we collect your full name,
                email address, campus name, chosen username, and any optional
                profile details (bio, profile picture, cover image, website
                link) you add. We also store your contributions (opportunities,
                projects, collaborations, knowledge posts, wins, photos, and
                short videos), comments, follows, Campus Business listings,
                Campus Events, and saved/tracked opportunities.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                2. Jomvera AI Opportunity Discovery
              </h2>
              <p className="mt-1.5">
                When you use Jomvera AI to discover scholarships, grants,
                fellowships, internships, or startup programmes, the academic
                details you enter (country, institution, level, course, CGPA,
                interests, and funding preference) and your assistant questions
                are processed securely on our server (including via Google
                Gemini AI where enabled) to generate personalised matches and
                application guidance. Saved AI profile preferences and tracked
                application statuses are stored locally in your browser.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                3. Direct Messages &amp; Encryption
              </h2>
              <p className="mt-1.5">
                Direct messages in Jomvera Inbox unlock only after mutual
                following and are protected using client-side AES-256-GCM
                encryption. You can delete your messages at any time.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                4. Video Storage &amp; Automatic Expiry
              </h2>
              <p className="mt-1.5">
                Short MP4 videos uploaded to Jomvera include a user-selected
                availability window (24 hours, 3 days, 5 days, or 7 days). Once
                expired, videos are removed from public feeds and permanently
                deleted from storage automatically. You may also delete your own
                videos immediately at any time.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                5. Payments &amp; Paystack Processing
              </h2>
              <p className="mt-1.5">
                Subscriptions (Jomvera Creator Pro), Campus Business listings,
                Sponsored Ads, and Sponsored Campus Events are processed
                securely through <strong>Paystack</strong>. Jomvera does not
                store your debit/credit card numbers or bank PINs; we only keep
                transaction references, amounts, timestamps, and verification
                status for receipts and account fulfillment.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                6. Cookies &amp; Session Preferences
              </h2>
              <p className="mt-1.5">
                Jomvera uses essential cookies and local storage to maintain
                your authenticated session (including optional 30-day Remember
                Me sessions), save your Light or Dark theme preference, keep
                your Jomvera AI profile and tracked scholarships convenient, and
                remember your cookie consent choice.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                7. Your Rights &amp; Contacting Us
              </h2>
              <p className="mt-1.5">
                You may update your profile, delete your posts or videos,
                request account deletion, or ask any privacy question by
                emailing us directly in Gmail at{" "}
                <a
                  href={buildSupportGmailUrl({
                    subject: "Jomvera Privacy & Data Request",
                    body: "Hi Jomvera Privacy Team,\n\nMy registered email:\nMy @username:\n\nRequest:\n",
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
              <Link href="/terms" className="hover:underline">
                Terms of Service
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
                subject: "Jomvera Privacy Question",
              })}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-4 py-2 text-xs font-black text-neutral-950 transition hover:bg-[#FDE047]"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>Email Privacy Team in Gmail</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </article>
      </main>
    </div>
  );
}
