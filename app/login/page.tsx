"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import AuthVividBackdrop from "@/components/jomvera/AuthVividBackdrop";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import JomveraAnimatedSplash, {
  markAccountEntrySplash,
} from "@/components/jomvera/JomveraAnimatedSplash";
import NewUserCreatorsStep from "@/components/jomvera/NewUserCreatorsStep";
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
  Check,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Only allow same-site relative paths (blocks open redirects like ?redirect=https://evil.com or //evil.com)
  const rawRedirect = (searchParams.get("redirect") || "").trim();
  const redirectTarget =
    rawRedirect.startsWith("/") &&
    !rawRedirect.startsWith("//") &&
    !rawRedirect.startsWith("/\\")
      ? rawRedirect
      : "";
  const urlError = searchParams.get("error") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [enteringAccount, setEnteringAccount] = useState(false);
  const [showCreatorOnboarding, setShowCreatorOnboarding] = useState(false);
  const [pendingDestination, setPendingDestination] = useState("/opportunities");
  const [onboardingUserKey, setOnboardingUserKey] = useState("");
  const [currentHandle, setCurrentHandle] = useState("");
  const [errorMsg, setErrorMsg] = useState(() =>
    urlError === "VerificationFailed"
      ? "That verification link expired or was already used. Sign in below or request a fresh email link."
      : ""
  );

  const proceedWithSplash = async (
    destination: string,
    userKeyOverride?: string
  ) => {
    const resolvedKey = userKeyOverride ?? onboardingUserKey;
    if (resolvedKey) {
      try {
        window.localStorage.setItem(
          `jomvera_creator_onboarding_done_${resolvedKey}`,
          "1"
        );
      } catch {
        // Ignore storage restrictions
      }
    }

    setShowCreatorOnboarding(false);
    setEnteringAccount(true);
    markAccountEntrySplash("Opening your account...");
    await new Promise((resolve) => window.setTimeout(resolve, 700));
    router.push(destination);
    router.refresh();
  };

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
          rememberMe,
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

      try {
        window.localStorage.setItem(
          "jomvera_remember_me",
          rememberMe ? "1" : "0"
        );
        window.sessionStorage.removeItem(
          "jomvera_verified_creator_banner_dismissed"
        );
        window.sessionStorage.removeItem(
          "jomvera_whats_new_popup_v4_dismissed"
        );
        window.sessionStorage.removeItem("jomvera_campus_prompt_dismissed");
        window.sessionStorage.removeItem("jomvera_whatsapp_prompt_dismissed");
        window.sessionStorage.removeItem("jomvera_dob_prompt_dismissed");
      } catch {
        // Ignore storage restrictions
      }

      const destination = redirectTarget || data.redirectPath || "/opportunities";
      const userKey = String(
        data.user?.id || data.profile?.handle || email.trim().toLowerCase()
      );
      let alreadyOnboarded = false;
      try {
        alreadyOnboarded =
          window.localStorage.getItem(
            `jomvera_creator_onboarding_done_${userKey}`
          ) === "1";
      } catch {
        alreadyOnboarded = false;
      }

      if (Boolean(data.isNewUser) && !alreadyOnboarded) {
        setPendingDestination(destination);
        setOnboardingUserKey(userKey);
        setCurrentHandle(data.profile?.handle || "");
        setShowCreatorOnboarding(true);
        return;
      }

      await proceedWithSplash(destination, userKey);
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
      {showCreatorOnboarding && !enteringAccount ? (
        <NewUserCreatorsStep
          currentHandle={currentHandle}
          onContinue={() => void proceedWithSplash(pendingDestination)}
          onSkip={() => void proceedWithSplash(pendingDestination)}
        />
      ) : (
      <div className="jomvera-auth-card relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/82 p-6 shadow-[0_24px_80px_rgba(10,10,10,0.2)] backdrop-blur-md sm:p-8">
        <div className="absolute right-4 top-4 sm:right-5 sm:top-5">
          <ThemeToggle variant="compact" />
        </div>
        <div className="flex justify-center mb-5">
          <JomveraLogo size="md" whiteBg={false} />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-neutral-950 tracking-tight">
            Sign in to Jomvera
          </h1>
          <p className="text-sm text-neutral-700 mt-1">
            Discover more. Connect everywhere.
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
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-white/95 pl-10 pr-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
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
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-white/95 pl-10 pr-11 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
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

          <div className="flex items-center justify-between pt-0.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={rememberMe}
              onClick={() => setRememberMe((prev) => !prev)}
              className="jomvera-auth-pill group inline-flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white/90 px-3 py-1.5 text-[11px] font-bold text-neutral-800 transition hover:border-neutral-400"
            >
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-md border transition ${
                  rememberMe
                    ? "border-neutral-950 bg-[#FCBC0C] text-neutral-950"
                    : "border-neutral-300 bg-white text-transparent"
                }`}
              >
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
              <span>Remember me for 30 days</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="jomvera-auth-submit w-full inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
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
      )}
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
