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
  title: "Privacy Policy — Verified Scholarships. Live-Tracked.",
  description:
    "Verified Scholarships. Live-Tracked. Africa's AI opportunity pipeline — zero fake links, zero radio silence. How Jomvera protects your Jomvera AI profile (CGPA/WAEC/IELTS/Duolingo), private Vault, live tracking, encrypted Inbox, and Paystack records.",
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
            Effective Date: December 2026 · Contact:{" "}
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
                1. Information We Collect
              </h2>
              <p className="mt-1.5">
                When you register on Jomvera, we collect your full name, email
                address, optional campus name, chosen username (<code>@handle</code>),
                and any profile details you add (bio, avatar, cover image, or
                website link). We also store the posts, comments, follows,
                Campus Business listings, Campus Events, Sponsored Ads, saved
                scholarships, and tracked applications you create inside the
                platform.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                2. Student Profile Intelligence &amp; Optional Academic Data
              </h2>
              <p className="mt-1.5">
                Inside <strong>Opportunities &amp; Jomvera AI → Profile</strong>,
                you may optionally add your academic details for accurate
                verified scholarship matching: country/nationality, institution,
                course, academic level, CGPA &amp; grading scale, graduation
                year, achievements, skills, and study destinations. You may also
                optionally provide:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <strong>Secondary / Undergraduate Entry details</strong>{" "}
                  (optional — skippable for graduates): secondary school, SS3
                  graduation year, WAEC / NECO / GCE / IGCSE results summary,
                  JAMB / UTME score, and State of Origin / LGA.
                </li>
                <li>
                  <strong>English Proficiency Test scores</strong> (optional):
                  IELTS, TOEFL iBT, Duolingo English Test (DET), PTE Academic,
                  Cambridge, or Medium of Instruction (MOI) waiver details.
                </li>
              </ul>
              <p className="mt-2">
                Casual Jomvera AI chats start fresh and do not assume or
                fabricate your personal details.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                3. Jomvera AI, Chat History &amp; Live Web Search
              </h2>
              <p className="mt-1.5">
                Jomvera AI processes your questions, SOP/essay grading requests,
                interactive checkbox quiz answers, CV/SOP drafts, scam-link
                checks, and comparison queries securely on our servers using
                Google Gemini API (with API keys kept strictly server-side).
                When needed, Jomvera AI runs real-time lookups against our
                verified scholarship database and public web/reference sources
                (such as Wikipedia and DuckDuckGo) to return cited facts and
                official links. Signed-in users&apos; AI conversations are synced
                securely to their private account via Row Level Security.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                4. Private Student Document Vault
              </h2>
              <p className="mt-1.5">
                Transcripts, CVs, certificates, and supporting documents you
                upload in <strong>Docs &amp; Studio</strong> are stored in a{" "}
                <strong>private, non-public storage bucket</strong>{" "}
                (<code>student-documents</code>) protected by owner-only access
                rules and short-lived signed download URLs. Your Vault documents
                are <strong>never</strong> shared publicly or exposed to
                scholarship providers, partner organisations, or other users.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                5. Partner Portal &amp; Live Application Status Tracking
              </h2>
              <p className="mt-1.5">
                When verified scholarship bodies, NGOs, or tech companies submit
                opportunities through{" "}
                <Link
                  href="/partners/portal"
                  className="font-bold text-neutral-950 underline"
                >
                  /partners/portal
                </Link>
                , their uploaded organisation logos and cover images are stored
                in our public <code>partner-media</code> bucket for display on
                approved listings inside Jomvera AI and Verified Matches.
              </p>
              <p className="mt-2">
                When a student saves and tracks an approved partner listing, the
                verified provider can view only minimal applicant context for
                their <strong>own</strong> opportunity (name,{" "}
                <code>@handle</code>, campus, course, academic level, CGPA, and
                application status) so they can post live status updates
                (<em>Submitted → Shortlisted / Interview → Awarded / Not Selected</em>)
                and trigger instant in-app notifications. Providers do{" "}
                <strong>not</strong> receive your private email address, phone
                number, or Document Vault files through the Partner Portal.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                6. Direct Messages, Notifications &amp; Expiring Videos
              </h2>
              <p className="mt-1.5">
                Direct messages in Jomvera Inbox unlock only after mutual
                following and use client-side AES-256-GCM encryption. Deadline
                reminders, Auto-Hunt alerts, and live partner status updates are
                delivered via in-app notifications (and optional browser push
                alerts if you enable them). Short MP4 videos uploaded to
                Community expire automatically after your selected window (24
                hours, 3 days, 5 days, or 7 days) and are permanently deleted
                from storage.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                7. Payments &amp; Paystack Processing
              </h2>
              <p className="mt-1.5">
                Campus Business subscriptions, Sponsored Ads, Sponsored Campus
                Events, partner campaigns, and Creator Pro renewals are
                processed securely through <strong>Paystack</strong>. Jomvera
                never stores your card numbers or bank PINs; we keep only
                transaction references, amounts, timestamps, and verification
                status for receipts and platform fulfillment.
              </p>
            </section>

            <section>
              <h2 className="text-base font-black text-neutral-950">
                8. Cookies, Local Storage &amp; Your Rights
              </h2>
              <p className="mt-1.5">
                We use essential cookies and browser storage for sign-in
                sessions (including optional 30-day Remember Me), Light/Dark
                theme preferences, cookie consent, and smooth app performance.
                You may update your email, profile, Vault documents, or AI
                notification settings anytime — or request full account/data
                deletion via Gmail at{" "}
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
