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
  title: "Terms of Service — Verified Scholarships. Live-Tracked.",
  description:
    "Verified Scholarships. Live-Tracked. Africa's AI opportunity pipeline — zero fake links, zero radio silence. Terms governing Jomvera AI, SOP Readiness Grader, Partner Portal, live tracking, Business Portal, and Sponsored Ads.",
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
            Effective Date: December 2026 · Support:{" "}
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

          <div className="mt-5 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 text-xs leading-relaxed text-neutral-700 sm:text-[13px]">
            <p className="font-black text-neutral-950">
              Verified Scholarships. Live-Tracked.
            </p>
            <p className="mt-1">
              Africa&apos;s AI opportunity pipeline — zero fake links, zero
              radio silence. Free for students — funded by scholarship bodies,
              tech companies &amp; employers reaching verified talent.
            </p>
            <p className="mt-1">
              Match with verified Nigerian and global scholarships by CGPA, WAEC
              &amp; IELTS/Duolingo, grade your A4 SOP with Jomvera AI, and track
              real provider updates (Submitted → Shortlisted → Awarded).
            </p>
          </div>

          <div className="mt-7 space-y-6 text-sm leading-relaxed text-neutral-700">
            <section>
              <h2 className="text-base font-black text-neutral-950">
                1. Ecosystem &amp; Account Eligibility
              </h2>
              <p className="mt-1.5">
                Jomvera is Africa&apos;s AI opportunity pipeline — zero fake
                links, zero radio silence — connecting students and young people
                with verified scholarships, live-tracked applications, and
                funded partner &amp; business opportunities. You agree to
                provide accurate information, keep your login credentials
                secure, and maintain respectful community standards. Accounts
                involved in scams, fake scholarships, harassment, impersonation,
                or illegal activity may be suspended or permanently removed.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                2. Jomvera AI, Eligibility Checks &amp; Studio Tools
              </h2>
              <p className="mt-1.5">
                Jomvera AI helps users discover opportunities, run deterministic
                eligibility checks (including CGPA, optional WAEC/SS3/JAMB, and
                IELTS / TOEFL / Duolingo / PTE / MOI benchmarks), compare
                scholarships side-by-side, practice with interactive checkbox
                quizzes, calculate CGPA targets, check links for scam signals,
                grade essays via the <strong>SOP Readiness Grader</strong>,
                generate shareable result cards, and export A4 PDF/DOCX drafts
                inside <strong>Docs &amp; Studio</strong>.
              </p>
              <p className="mt-2">
                Jomvera clearly distinguishes between{" "}
                <strong>Verified Source</strong> listings (reviewed against
                official provider URLs) and <strong>Live Web Result</strong>{" "}
                discoveries. Final eligibility criteria, deadlines, and awards
                are determined strictly by each official provider. Jomvera{" "}
                <strong>never submits applications automatically</strong> on
                your behalf — always review AI outputs, verify official portals,
                and ensure your submitted application reflects your genuine
                achievements.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                3. Partner Portal &amp; Live Applicant Status Tracking
              </h2>
              <p className="mt-1.5">
                Scholarship bodies, foundations, NGOs, and tech companies may
                submit verified opportunities through{" "}
                <Link
                  href="/partners/portal"
                  className="font-bold text-neutral-950 underline"
                >
                  /partners/portal
                </Link>{" "}
                (including optional organisation logos and cover banners). All
                submissions enter a <strong>Pending Review</strong> queue and
                require Jomvera Admin verification before appearing to students.
                By submitting, partners warrant that listings are legitimate,
                non-fraudulent, authorized, and link to official portals.
              </p>
              <p className="mt-2">
                Inside the student <strong>Applications</strong> tab, Jomvera
                clearly labels <strong>Partner-Verified Live Status</strong>{" "}
                (updated directly by approved providers via their portal) versus{" "}
                <strong>Self-Tracked (External Portal)</strong> listings.
                Partners agree to post honest, accurate status updates and
                refrain from sending spam or soliciting unlawful fees from
                applicants.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                4. Business Portal, Sponsored Ads, Events &amp; Partner Packs
              </h2>
              <p className="mt-1.5">
                Commercial offerings are billed via <strong>Paystack</strong>:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <strong>Self-Serve Business Portal</strong> (
                  <Link
                    href="/business"
                    className="font-bold text-neutral-950 underline"
                  >
                    /business
                  </Link>
                  ): Campus Business Basic (₦8,000/month), Campus Business
                  Premium (₦12,000/month), and Sponsored Campaign Ads (1-day
                  ₦2,000 · 3-day ₦5,000 · 7-day ₦10,000 · 14-day ₦20,000 ·
                  30-day ₦35,000).
                </li>
                <li>
                  <strong>Sponsored Campus Events</strong>: ₦50,000 – ₦500,000
                  depending on the budget selected and reserved audience seats
                  inside Discover.
                </li>
                <li>
                  <strong>B2B Partner Packs</strong> (
                  <Link
                    href="/partners"
                    className="font-bold text-neutral-950 underline"
                  >
                    /partners
                  </Link>
                  ): Custom corporate campus campaigns, featured scholarship
                  drops, and verified talent/recruitment packages (₦50,000 –
                  ₦1,500,000+ depending on scope).
                </li>
                <li>
                  <strong>Creator Pro</strong>: Optional creator subscription
                  (₦1,500/month) for active verified creator features and
                  analytics while subscribed.
                </li>
              </ul>
              <p className="mt-2">
                All paid promotions display a visible <strong>Sponsored</strong>{" "}
                label and expire automatically after the selected campaign
                duration. Core scholarship discovery and Jomvera AI remain free
                for students.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                5. User Content, Document Vault &amp; Expiring Media
              </h2>
              <p className="mt-1.5">
                You retain ownership of the posts, photos, videos, essays, and
                private Vault documents you upload to Jomvera. You grant Jomvera
                permission solely to host and display public contributions on
                the platform (and never to publish private Document Vault
                files). Short videos expire automatically after the duration you
                choose (24h, 3d, 5d, or 7d), and expired opportunities are
                archived or removed automatically.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                6. Disputes, Moderation &amp; Contact
              </h2>
              <p className="mt-1.5">
                To report a fraudulent opportunity, appeal a moderation action,
                or resolve a billing or partnership issue, reach Jomvera Support
                via Gmail at{" "}
                <a
                  href={buildSupportGmailUrl({
                    subject: "Jomvera Complaint / Terms Inquiry",
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="font-extrabold text-[#CA8A04] underline"
                >
                  {JOMVERA_SUPPORT_EMAIL}
                </a>{" "}
                or WhatsApp{" "}
                <a
                  href="https://wa.me/2348126401707"
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-neutral-950 underline"
                >
                  +234 812 640 1707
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
              <Link href="/partners/portal" className="hover:underline">
                Partner Portal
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
