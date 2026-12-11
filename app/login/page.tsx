"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import AuthVividBackdrop from "@/components/jomvera/AuthVividBackdrop";
import JomveraAnimatedSplash, {
  markAccountEntrySplash,
} from "@/components/jomvera/JomveraAnimatedSplash";
import {
  mergeAuthenticatedProfile,
  socialStore,
} from "@/lib/jomvera-store";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  Loader2,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [enteringAccount, setEnteringAccount] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: email.trim(),
          identifierType: "email",
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to sign in");
      }

      if (data.profile) {
        socialStore.saveSettings(
          mergeAuthenticatedProfile(socialStore.getSettings(), data.profile)
        );
      }

      const destination = redirectTarget || data.redirectPath || "/home";
      setEnteringAccount(true);
      markAccountEntrySplash("Opening your account...");
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      router.push(destination);
      router.refresh();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Authentication error occurred";
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col items-center justify-center p-4 sm:p-6 antialiased">
      <AuthVividBackdrop />
      <JomveraAnimatedSplash
        autoDismiss
        durationMs={850}
        subtitle="Welcome back"
      />
      {enteringAccount && (
        <JomveraAnimatedSplash subtitle="Opening your account..." />
      )}
      <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/82 p-6 shadow-[0_24px_80px_rgba(10,10,10,0.2)] backdrop-blur-md sm:p-8">
        <div className="flex justify-center mb-5">
          <JomveraLogo size="md" whiteBg={false} />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-neutral-950 tracking-tight">
            Sign in to Jomvera
          </h1>
          <p className="text-sm text-neutral-700 mt-1">
            Catch up on campus gist, creators, and life-changing opportunities.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-bold text-neutral-800 mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrorMsg("");
                }}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-xl border border-neutral-200 bg-white/95 pl-10 pr-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-xs font-bold text-neutral-800"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-[#C68400] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="w-full rounded-xl border border-neutral-200 bg-white/95 pl-10 pr-11 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Toggle password visibility"
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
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
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>Sign In</span>
                <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-700">
          New to Jomvera?{" "}
          <Link
            href="/register"
            className="font-bold text-neutral-950 underline hover:text-[#C68400]"
          >
            Create your free account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={<JomveraAnimatedSplash subtitle="Welcome back" />}
    >
      <LoginForm />
    </Suspense>
  );
}
