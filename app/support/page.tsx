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
  CreditCard,
  Mail,
  MessageSquareHeart,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";

const QUICK_TOPICS = [
  {
    id: "review",
    title: "Share a Review or Feedback",
    description:
      "Tell us what you love about Jomvera or suggest features for your campus.",
    subject: "Jomvera Review & Product Feedback",
    body: "Hi Jomvera Team,\n\nCampus / School:\nMy Jomvera @username:\n\nMy review or feedback:\n",
    icon: MessageSquareHeart,
  },
  {
    id: "complaint",
    title: "File a Complaint",
    description:
      "Have a concern about an experience, account issue, or service? Reach us directly.",
    subject: "Jomvera User Complaint",
    body: "Hi Jomvera Support,\n\nMy Jomvera @username:\nCampus:\n\nComplaint details:\n",
    icon: AlertTriangle,
  },
  {
    id: "billing",
    title: "Paystack, Subscriptions & Ads Help",
    description:
      "Need help with Creator Pro (₦1,500), Campus Business Plans, or Sponsored Ads receipts?",
    subject: "Jomvera Billing & Paystack Support",
    body: "Hi Jomvera Billing Team,\n\nMy Jomvera @username:\nPaystack Reference (if any):\nPlan / Ad Campaign:\n\nIssue details:\n",
    icon: CreditCard,
  },
  {
    id: "account",
    title: "Account & Verification Support",
    description:
      "Help with email verification, password recovery, Light Yellow badge, or profile access.",
    subject: "Jomvera Account & Verification Help",
    body: "Hi Jomvera Support,\n\nMy registered email:\nMy Jomvera @username:\n\nHow we can help:\n",
    icon: UserCheck,
  },
  {
    id: "safety",
    title: "Report Abuse or Safety Issue",
    description:
      "Flag harassment, impersonation, scam posts, or policy violations urgently.",
    subject: "URGENT: Jomvera Safety & Moderation Report",
    body: "Hi Jomvera Trust & Safety,\n\nLink or @username involved:\nWhat happened:\n",
    icon: ShieldAlert,
  },
  {
    id: "bug",
    title: "Report a Technical Bug",
    description:
      "Spotted something glitchy on mobile, tablet, or desktop? Let our engineers know.",
    subject: "Jomvera Bug Report",
    body: "Hi Jomvera Engineering,\n\nDevice & Browser:\nPage URL:\nWhat happened:\n",
    icon: Bug,
  },
] as const;

export default function SupportPage() {
  const [topic, setTopic] = useState("Review / Feedback");
  const [username, setUsername] = useState("");
  const [campus, setCampus] = useState("");
  const [message, setMessage] = useState("");

  const handleOpenGmail = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = `Jomvera Support — ${topic}`;
    const bodyLines = [
      "Hi Jomvera Team,",
      "",
      username.trim() ? `Jomvera Handle: @${username.trim().replace(/^@/, "")}` : "",
      campus.trim() ? `Campus: ${campus.trim()}` : "",
      "",
      message.trim() || "Please type your review, complaint, or inquiry here:",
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
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-neutral-600">
                Choose any topic below or start your message — every action
                opens Gmail directly to{" "}
                <a
                  href={buildSupportGmailUrl({
                    subject: "Hello Jomvera Support",
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="font-extrabold text-[#CA8A04] underline"
                >
                  {JOMVERA_SUPPORT_EMAIL}
                </a>{" "}
                so you can send your review, complaint, or support request right
                away.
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

          {/* Quick Gmail Message Launcher */}
          <form
            onSubmit={handleOpenGmail}
            className="mt-8 space-y-4 rounded-3xl border border-neutral-200 bg-[#FAFAF8] p-5 sm:p-6"
          >
            <div>
              <h2 className="text-base font-black text-neutral-950">
                Write a Review or Complaint Directly via Gmail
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
                <option value="Review / Feedback">Review / Feedback</option>
                <option value="Complaint">Complaint</option>
                <option value="Paystack & Billing">Paystack &amp; Billing</option>
                <option value="Account & Verification">
                  Account &amp; Verification
                </option>
                <option value="Safety / Abuse Report">
                  Safety / Abuse Report
                </option>
                <option value="Bug Report">Bug Report</option>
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
                placeholder="Campus (e.g. FUTA, UNILAG)"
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
              <Link href="/home" className="hover:underline">
                Back to Feed
              </Link>
            </div>
            <span>Direct email: {JOMVERA_SUPPORT_EMAIL}</span>
          </div>
        </div>
      </main>
    </div>
  );
}
