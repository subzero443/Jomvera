"use client";

import React, { useState } from "react";
import Link from "next/link";
import JomveraLogo from "@/components/JomveraLogo";
import AuthVividBackdrop from "@/components/jomvera/AuthVividBackdrop";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import {
  Mail,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reset link");
      setSuccess(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error sending reset email";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 antialiased sm:p-6">
      <AuthVividBackdrop />

      <div className="jomvera-auth-card relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/82 p-6 shadow-[0_24px_80px_rgba(10,10,10,0.2)] backdrop-blur-md sm:p-8">
        <div className="absolute right-4 top-4 sm:right-5 sm:top-5">
          <ThemeToggle variant="compact" />
        </div>

        <div className="mb-5 flex justify-center">
          <JomveraLogo size="md" whiteBg={false} />
        </div>

        <div className="mb-6 text-center">
          <h1 className="text-2xl font-black tracking-tight text-neutral-950">
            Reset your password
          </h1>
          <p className="mt-1 text-sm text-neutral-700">
            Enter your email and we&apos;ll send you a secure recovery link.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {success ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-emerald-600" />
            <p className="text-base font-black text-emerald-950">
              Recovery Email Sent
            </p>
            <p className="mt-1.5 text-xs font-semibold text-emerald-800">
              Please check your Gmail Inbox or Spam folder for your password
              reset link.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-5 py-2 text-xs font-black text-neutral-950 hover:bg-[#FDE047]"
            >
              <span>Back to Sign In</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative flex items-center">
              <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-neutral-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                autoComplete="email"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-white/95 py-3 pl-10 pr-4 text-sm text-neutral-900 outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="jomvera-auth-submit inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-black text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Sending link...</span>
                </>
              ) : (
                <>
                  <span>Send Recovery Link</span>
                  <ArrowRight className="h-4 w-4 text-[#FDE047]" />
                </>
              )}
            </button>

            <div className="pt-1 text-center">
              <Link
                href="/login"
                className="text-xs font-bold text-neutral-800 underline hover:text-neutral-950"
              >
                Back to Sign In
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
