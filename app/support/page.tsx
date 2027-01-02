"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import {
  buildSupportGmailUrl,
  buildSupportMailtoUrl,
  JOMVERA_SUPPORT_EMAIL,
} from "@/lib/support";
import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  Building2,
  CreditCard,
  GraduationCap,
  Mail,
  MessageSquareHeart,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";

const QUICK_TOPICS = [
  {
    id: "ai-scholarships",
    title: "Jomvera AI, Scholarships & Vault",
    description:
      "Help with Verified Matches, WAEC/IELTS/Duolingo eligibility checks, A4 SOP drafts, SOP Grader, quizzes, or Deadline Reminders.",
    subject: "Jomvera AI & Scholarships Support",
    body: "Hi Jomvera Team,\n\nMy Jomvera @username:\nScholarship / Tool (AI Chat, Verified Matches, Tracker, Docs & Studio):\n\nHow we can help:\n",
    icon: GraduationCap,
  },
  {
    id: "partners",
    title: "Partner Portal & Verified Listings",
    description:
      "For scholarship bodies, NGOs, and tech companies posting opportunities (/partners/portal), logo/cover uploads, or updating applicant statuses.",
    subject: "Jomvera Partner Portal & Campaigns Support",
    body: "Hi Jomvera Partnerships Team,\n\nOrganisation Name:\nOfficial Email:\nOpportunity Title (if submitted):\n\nHow we can help:\n",
    icon: Building2,
  },
  {
    id: "billing",
    title: "Business Portal, Ads & Paystack",
    description:
      "Receipts or help with Campus Business plans (₦8k–₦12k/mo), Sponsored Ads (₦2k–₦35k), Sponsored Events (₦50k–₦500k), or Creator Pro.",
    subject: "Jomvera Billing & Paystack Support",
    body: "Hi Jomvera Billing Team,\n\nMy Jomvera @username:\nPaystack Reference (if any):\nPlan / Ad / Event Campaign:\n\nIssue details:\n",
    icon: CreditCard,
  },
  {
    id: "account",
    title: "Account, Email & Verification Help",
    description:
      "Assistance with email updates, password recovery, Student Profile completion, or Verified Badge access.",
    subject: "Jomvera Account & Verification Help",
    body: "Hi Jomvera Support,\n\nMy registered email:\nMy Jomvera @username:\n\nHow we can help:\n",
    icon: UserCheck,
  },
  {
    id: "safety",
    title: "Report Fake Scholarship or Safety Issue",
    description:
      "Urgently flag broken/expired links, scam scholarship portals, impersonation, harassment, or policy violations.",
    subject: "URGENT: Jomvera Trust, Safety & Scam Report",
    body: "Hi Jomvera Trust & Safety,\n\nSuspicious link, listing, or @username:\nWhat happened:\n",
    icon: ShieldAlert,
  },
  {
    id: "review",
    title: "Feedback, Reviews & Bug Reports",
    description:
      "Share a feature idea, report a mobile/desktop bug, or tell us how Jomvera helped with your application.",
    subject: "Jomvera Review, Feedback & Bug Report",
    body: "Hi Jomvera Team,\n\nDevice & Browser (if bug):\nMy Jomvera @username:\n\nMy feedback or bug details:\n",
    icon: MessageSquareHeart,
  },
] as const;

export default function SupportPage() {
  const [topic, setTopic] = useState("Jomvera AI & Scholarships");
  const [username, setUsername] = useState("");
  const [campus, setCampus] = useState("");
  const [message, setMessage] = useState("");

  const handleOpenGmail = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = `Jomvera Support — ${topic}`;
    const bodyLines = [
      "Hi Jomvera Team,",
      "",
      username.trim()
        ? `Jomvera Handle: @${username.trim().replace(/^@/, "")}`
        : "",
      campus.trim() ? `Campus / Organisation: ${campus.trim()}` : "",
      "",
      message.trim() || "Please type your inquiry, review, or complaint here:",
    ].filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""));

    const gmailUrl = buildSupportGmailUrl({
      subject,
      body: bodyLines.join("\n"),
    });
    window.open(gmailUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-[30px] border border-neutral-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Contact &amp; Support</span>
              </span>
              <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-4xl">
                How can we help you today?
              </h1>
              <p className="mt-2 max-w-2xl text-sm font-bold text-neutral-950">
                Verified Scholarships. Live-Tracked.
              </p>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-600">
                Africa&apos;s AI opportunity pipeline — zero fake links, zero
                radio silence. Free for students — funded by scholarship bodies,
                tech companies &amp; employers reaching verified talent. Match
                with verified Nigerian and global scholarships by CGPA, WAEC
                &amp; IELTS/Duolingo, grade your A4 SOP with{" "}
                <strong>Jomvera AI</strong>, and track real provider updates
                (Submitted → Shortlisted → Awarded).
              </p>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-neutral-500">
                Dedicated help for students, plus organisations on our{" "}
                <Link
                  href="/partners/portal"
                  className="font-bold text-neutral-950 underline"
                >
                  Partner Portal
                </Link>{" "}
                and{" "}
                <Link
                  href="/business"
                  className="font-bold text-neutral-950 underline"
                >
                  Business Portal
                </Link>
                . Direct email:{" "}
                <a
                  href={buildSupportGmailUrl({
                    subject: "Hello Jomvera Support",
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="font-extrabold text-[#CA8A04] underline"
                >
                  {JOMVERA_SUPPORT_EMAIL}
                </a>
                .
              </p>
            </div>

            <a
              href={buildSupportGmailUrl({
                subject: "Jomvera Contact & Support",
                body: "Hi Jomvera Team,\n\n",
              })}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#FEF08A] px-5 py-3 text-xs font-black text-neutral-950 shadow-xs ring-1 ring-[#EAB308]/50 transition hover:bg-[#FDE047]"
            >
              <Mail className="h-4 w-4" />
              <span>Compose in Gmail</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>

          {/* Direct Gmail Topic Cards */}
          <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_TOPICS.map((item) => {
              const Icon = item.icon;
              const gmailHref = buildSupportGmailUrl({
                subject: item.subject,
                body: item.body,
              });
              return (
                <a
                  key={item.id}
                  href={gmailHref}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex flex-col justify-between rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 transition hover:border-neutral-300 hover:bg-neutral-50"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-950 text-[#FDE047]">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-neutral-400 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-neutral-950" />
                    </div>
                    <h2 className="mt-3 text-sm font-extrabold text-neutral-950">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600">
                      {item.description}
                    </p>
                  </div>
                  <span className="mt-3.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#CA8A04]">
                    <span>Open in Gmail</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </a>
              );
            })}
          </div>

          {/* Quick Platform Links */}
          <div className="mt-7 grid gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 text-xs sm:grid-cols-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C98E00]" />
              <div>
                <p className="font-extrabold text-neutral-950">
                  Live Status Updates
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-600">
                  Check your <strong>Applications</strong> tab for{" "}
                  <em>Partner-Verified Live Status</em> updates from approved
                  scholarship bodies &amp; tech brands.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Bug className="mt-0.5 h-4 w-4 shrink-0 text-[#C98E00]" />
              <div>
                <p className="font-extrabold text-neutral-950">
                  Official WhatsApp Support
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-600">
                  <a
                    href="https://wa.me/2348126401707"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-neutral-950 underline"
                  >
                    +234 812 640 1707
                  </a>{" "}
                  · X: @JomveraHQ · IG: @jomvera_
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C98E00]" />
              <div>
                <p className="font-extrabold text-neutral-950">
                  Organisations &amp; Sponsors
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-600">
                  Post verified awards via{" "}
                  <Link
                    href="/partners/portal"
                    className="font-bold text-neutral-950 underline"
                  >
                    /partners/portal
                  </Link>{" "}
                  or run self-serve ads on{" "}
                  <Link
                    href="/business"
                    className="font-bold text-neutral-950 underline"
                  >
                    /business
                  </Link>
                  .
                </p>
              </div>
            </div>
          </div>

          {/* Quick Gmail Message Launcher */}
          <form
            onSubmit={handleOpenGmail}
            className="mt-8 space-y-4 rounded-3xl border border-neutral-200 bg-[#FAFAF8] p-5 sm:p-6"
          >
            <div>
              <h2 className="text-base font-black text-neutral-950">
                Write a Support Request, Review or Complaint via Gmail
              </h2>
              <p className="mt-0.5 text-xs text-neutral-600">
                Pre-fill your details below and click the button to launch Gmail
                addressed to <strong>{JOMVERA_SUPPORT_EMAIL}</strong>.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                aria-label="Support topic"
                className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-bold text-neutral-950 outline-none focus:border-neutral-950"
              >
                <option value="Jomvera AI & Scholarships">
                  Jomvera AI &amp; Scholarships
                </option>
                <option value="Partner Portal & Verified Listings">
                  Partner Portal &amp; Listings
                </option>
                <option value="Business Portal, Ads & Paystack">
                  Business Portal, Ads &amp; Paystack
                </option>
                <option value="Account, Email & Verification">
                  Account, Email &amp; Verification
                </option>
                <option value="Fake Scholarship / Safety Report">
                  Fake Scholarship / Safety Report
                </option>
                <option value="Review, Feedback or Bug Report">
                  Review, Feedback or Bug Report
                </option>
              </select>

              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Your @username (optional)"
                className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
              />

              <input
                type="text"
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                placeholder="Campus or Organisation"
                className="rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs text-neutral-950 outline-none focus:border-neutral-950"
              />
            </div>

            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write a brief summary (you can also finish typing directly inside Gmail)..."
              className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-950 outline-none focus:border-neutral-950"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <a
                href={buildSupportMailtoUrl({
                  subject: `Jomvera Support — ${topic}`,
                  body: message,
                })}
                className="text-xs font-bold text-neutral-600 underline hover:text-neutral-950"
              >
                Or open default email app ({JOMVERA_SUPPORT_EMAIL})
              </a>

              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#FEF08A] px-6 py-3 text-xs font-black text-neutral-950 shadow-xs ring-1 ring-[#EAB308]/50 transition hover:bg-[#FDE047]"
              >
                <Mail className="h-4 w-4" />
                <span>Continue to Gmail</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5 text-xs text-neutral-600">
            <div className="flex flex-wrap items-center gap-4 font-bold">
              <Link href="/privacy" className="hover:underline">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:underline">
                Terms of Service
              </Link>
              <Link href="/opportunities" className="hover:underline">
                Jomvera AI
              </Link>
              <Link href="/partners" className="hover:underline">
                Partners
              </Link>
              <Link href="/business" className="hover:underline">
                Business Portal
              </Link>
            </div>
            <span>Direct email: {JOMVERA_SUPPORT_EMAIL}</span>
          </div>
        </div>
      </main>
    </div>
  );
}
