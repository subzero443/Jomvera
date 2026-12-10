"use client";

import React, { useState } from "react";
import Link from "next/link";
import JomveraLogo from "@/components/JomveraLogo";
import { Mail, ArrowRight, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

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
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send reset link");
      setSuccess(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error sending reset email";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center p-3 sm:p-6 font-typewriter antialiased">
      <div className="w-full max-w-md bg-white rounded-3xl p-5 sm:p-8 shadow-xl shadow-neutral-200/70 border-2 border-neutral-200">
        <div className="flex justify-center mb-6">
          <JomveraLogo size="md" whiteBg={true} />
        </div>

        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">
            Reset your password
          </h1>
          <p className="text-xs sm:text-sm text-neutral-700 mt-1 font-bold">
            Enter your email and we will send you a secure recovery link
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border-2 border-rose-200 text-rose-800 text-xs sm:text-sm font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 stroke-[2.5]" />
            <span>{errorMsg}</span>
          </div>
        )}

        {success ? (
          <div className="p-6 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2 stroke-[2.5]" />
            <p className="text-sm sm:text-base font-black text-emerald-950">Recovery Email Sent</p>
            <p className="text-xs sm:text-sm text-emerald-800 mt-1.5 font-bold">
              Please check your Inbox/Spam folder for instructions to reset your password.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-block text-xs sm:text-sm font-black text-neutral-950 hover:text-[#D97706] underline"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative flex items-center">
              <Mail className="w-5 h-5 text-neutral-500 absolute left-4 pointer-events-none stroke-[2]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                className="w-full bg-white border-2 border-neutral-300 rounded-2xl pl-12 pr-4 py-3 sm:py-3.5 text-sm sm:text-base text-neutral-950 font-bold placeholder:text-neutral-400 placeholder:font-medium outline-none focus:border-neutral-950 focus:ring-2 focus:ring-neutral-950/10 transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 sm:py-4 rounded-2xl bg-[#FFB800] hover:bg-[#e6a600] active:scale-[0.99] disabled:opacity-60 text-neutral-950 font-black text-base flex items-center justify-center gap-2 transition shadow-lg shadow-amber-300/40 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Sending link...</span>
                </>
              ) : (
                <>
                  <span>Send Recovery Link</span>
                  <ArrowRight className="w-5 h-5 stroke-[2.5]" />
                </>
              )}
            </button>

            <div className="text-center pt-2">
              <Link
                href="/login"
                className="text-xs sm:text-sm font-black text-neutral-950 hover:text-[#D97706] underline"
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
