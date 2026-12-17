"use client";

import React, { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import AuthVividBackdrop from "@/components/jomvera/AuthVividBackdrop";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import JomveraAnimatedSplash, {
  markAccountEntrySplash,
} from "@/components/jomvera/JomveraAnimatedSplash";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from "lucide-react";

export default function AdminLoginClient({
  initialError = "",
}: {
  initialError?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [enteringAdmin, setEnteringAdmin] = useState(false);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to sign in to admin.");
      }

      setEnteringAdmin(true);
      markAccountEntrySplash("Opening Control Room...");
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      router.replace(result.redirectPath || "/auth/admin-room");
      router.refresh();
    } catch (error: unknown) {
      setEnteringAdmin(false);
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to sign in to admin."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 antialiased sm:p-6">
      <AuthVividBackdrop />
      <JomveraAnimatedSplash
        autoDismiss
        durationMs={850}
        subtitle="Admin Control Room"
      />
      {enteringAdmin && (
        <JomveraAnimatedSplash subtitle="Opening Control Room..." />
      )}

      <div className="jomvera-auth-card relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/82 p-6 shadow-[0_24px_80px_rgba(10,10,10,0.2)] backdrop-blur-md sm:p-8">
        <div className="absolute right-4 top-4 sm:right-5 sm:top-5">
          <ThemeToggle variant="compact" />
        </div>

        <div className="mb-4 flex justify-center">
          <JomveraLogo size="md" whiteBg={false} />
        </div>

        <div className="mb-6 text-center">
          <span className="jomvera-auth-pill mb-3 inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50/90 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#A36D00]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#E5A00D]" />
            <span>Admin Control Room</span>
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-neutral-950">
            Sign in to Admin
          </h1>
          <p className="mt-1 text-sm text-neutral-700">
            Restricted access for Jomvera administrators.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={signIn} className="space-y-4">
          <div>
            <label
              htmlFor="admin-login-email"
              className="mb-1.5 block text-xs font-bold text-neutral-800"
            >
              Admin Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="admin-login-email"
                type="email"
                required
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrorMessage("");
                }}
                placeholder="admin@jomvera.com"
                autoComplete="username"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-white/95 py-3 pl-10 pr-4 text-sm text-neutral-900 outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="admin-login-password"
                className="block text-xs font-bold text-neutral-800"
              >
                Password
              </label>
              <span className="text-[11px] font-semibold text-neutral-500">
                Superadmin only
              </span>
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="admin-login-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrorMessage("");
                }}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-white/95 py-3 pl-10 pr-11 text-sm text-neutral-900 outline-none transition focus:border-neutral-950 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-neutral-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || enteringAdmin}
            className="jomvera-auth-submit inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60"
          >
            {loading || enteringAdmin ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Enter Control Room</span>
                <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
              </>
            )}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] text-neutral-500">
          Isolated superadmin session — your regular user session stays separate.
        </p>

        <p className="mt-3 text-center text-xs text-neutral-700">
          Looking for member sign in?{" "}
          <Link
            href="/login"
            className="font-bold text-neutral-950 underline hover:text-[#C68400]"
          >
            Go to User Login
          </Link>
        </p>
      </div>
    </main>
  );
}
