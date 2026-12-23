"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/jomvera/Navbar";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  User,
  AtSign,
  Globe,
  X,
} from "lucide-react";

export default function AmbassadorApplicationPage() {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [campus, setCampus] = useState("");
  const [socialLink, setSocialLink] = useState("");
  const [motivation, setMotivation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [submittedModalOpen, setSubmittedModalOpen] = useState(false);
  const [submittedName, setSubmittedName] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/ambassadors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          campus: campus.trim(),
          social_link: socialLink.trim(),
          motivation: motivation.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit application right now.");
      }

      setSubmittedName(fullName.trim());
      setSubmittedModalOpen(true);
      setFullName("");
      setUsername("");
      setEmail("");
      setPhone("");
      setCampus("");
      setSocialLink("");
      setMotivation("");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to submit application. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <Navbar />

      <main className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-600 transition hover:text-neutral-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Home</span>
        </Link>

        <section className="mt-4 overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]" />

          <div className="p-6 sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
              <Award className="h-3.5 w-3.5" />
              <span>Campus Ambassador Program</span>
            </span>

            <h1 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
              Become a Jomvera Ambassador
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Represent Jomvera on your campus and help students discover
              verified scholarships, grants, internships, and career pathways
              with Jomvera AI, connect with collaborators across universities,
              and grow campus businesses &amp; events. Approved ambassadors
              receive an official printable appointment letter.
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="amb-full-name"
                    className="mb-1.5 block text-xs font-bold text-neutral-700"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="amb-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Tobi Adeyemi"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="amb-username"
                    className="mb-1.5 block text-xs font-bold text-neutral-700"
                  >
                    Jomvera Username
                  </label>
                  <div className="relative">
                    <AtSign className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="amb-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. tobi_adeyemi"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="amb-email"
                    className="mb-1.5 block text-xs font-bold text-neutral-700"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="amb-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="amb-phone"
                    className="mb-1.5 block text-xs font-bold text-neutral-700"
                  >
                    WhatsApp Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="amb-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="WhatsApp"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="amb-campus"
                    className="mb-1.5 block text-xs font-bold text-neutral-700"
                  >
                    Campus / University
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="amb-campus"
                      type="text"
                      required
                      value={campus}
                      onChange={(e) => setCampus(e.target.value)}
                      placeholder="e.g. FUTA, OAU, UNILAG, UI"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="amb-social"
                    className="mb-1.5 block text-xs font-bold text-neutral-700"
                  >
                    Social Media Link{" "}
                    <span className="font-semibold text-neutral-400">
                      (Optional)
                    </span>
                  </label>
                  <div className="relative">
                    <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      id="amb-social"
                      type="text"
                      value={socialLink}
                      onChange={(e) => setSocialLink(e.target.value)}
                      placeholder="Instagram / X / TikTok handle"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="amb-motivation"
                  className="mb-1.5 block text-xs font-bold text-neutral-700"
                >
                  Why do you want to be a Jomvera Ambassador?
                </label>
                <textarea
                  id="amb-motivation"
                  required
                  rows={4}
                  minLength={15}
                  value={motivation}
                  onChange={(e) => setMotivation(e.target.value)}
                  placeholder="Tell us about your campus reach, ideas, and how you plan to grow Jomvera..."
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-3 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3.5 text-sm font-black text-neutral-950 shadow-sm transition hover:bg-[#e5aa06] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Submitting Application...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Ambassador Application</span>
                    <Send className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* Congratulations Popup Card */}
      {submittedModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="amb-submitted-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-2xl sm:p-7">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF08A] text-neutral-950">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>

            <button
              type="button"
              onClick={() => setSubmittedModalOpen(false)}
              aria-label="Close popup"
              className="absolute right-4 top-4 rounded-full bg-neutral-100 p-1.5 text-neutral-500 transition hover:bg-neutral-200 hover:text-neutral-950"
            >
              <X className="h-4 w-4" />
            </button>

            <h2
              id="amb-submitted-title"
              className="mt-4 text-2xl font-black tracking-tight text-neutral-950"
            >
              Application submitted 🎉
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Congratulations{submittedName ? `, ${submittedName}` : ""}! We have
              received your Jomvera Campus Ambassador application. Our team will
              review it and send an email update once a decision is made.
            </p>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setSubmittedModalOpen(false)}
                className="flex-1 cursor-pointer rounded-full border border-neutral-200 px-4 py-2.5 text-xs font-extrabold text-neutral-800 transition hover:bg-neutral-100"
              >
                Close
              </button>
              <Link
                href="/"
                className="flex-1 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
