"use client";

import React, { useCallback, useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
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
  Sparkles,
  Phone,
  CheckCircle2,
  X,
} from "lucide-react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "";

  const [authMethod, setAuthMethod] = useState<"email" | "phone">("email");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [phoneCodeSent, setPhoneCodeSent] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [enteringAccount, setEnteringAccount] = useState(false);
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSplashComplete = useCallback(() => {
    setShowWelcomePopup(true);
  }, []);

  useEffect(() => {
    if (!showWelcomePopup) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowWelcomePopup(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showWelcomePopup]);

  const requestPhoneCode = async () => {
    const response = await fetch("/api/auth/send-phone-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: identifier }),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to send a sign-in code.");
    }

    setPhoneCodeSent(true);
    setSuccessMsg(data.message);
  };

  const handleResendPhoneCode = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);

    try {
      await requestPhoneCode();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to send a sign-in code."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);

    try {
      if (authMethod === "phone") {
        if (!phoneCodeSent) {
          await requestPhoneCode();
          return;
        }

        const response = await fetch("/api/auth/verify-phone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone: identifier, token: verificationCode }),
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Phone sign-in failed.");
        }

        setEnteringAccount(true);
        markAccountEntrySplash("Opening your account...");
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        router.push(data.redirectPath || "/home");
        router.refresh();
        return;
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          identifierType: authMethod,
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

      const destination =
        redirectTarget || data.redirectPath || "/home";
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
    <div className="min-h-screen bg-[#FAFAF8] flex flex-col items-center justify-center p-4 sm:p-6 antialiased">
      <JomveraAnimatedSplash
        autoDismiss
        durationMs={850}
        subtitle="Welcome back"
        onComplete={handleSplashComplete}
      />
      {showWelcomePopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="jomvera-login-welcome-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/70 p-4 backdrop-blur-xs"
          onClick={() => setShowWelcomePopup(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-neutral-950 bg-white shadow-2xl"
          >
            {/* Top Yellow Accent Bar */}
            <div className="h-1.5 w-full bg-[#FCBC0C]" />

            {/* Black Header */}
            <div className="flex items-center justify-between gap-3 bg-neutral-950 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="text-xl font-black tracking-tight leading-none select-none">
                  <span className="text-[#FCBC0C]">Jom</span>
                  <span className="text-white">vera.</span>
                </span>
                <span className="rounded-full border border-neutral-700 bg-neutral-900 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#FCBC0C]">
                  Welcome
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowWelcomePopup(false)}
                aria-label="Close welcome message"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-900 text-neutral-300 transition hover:bg-neutral-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* White Body */}
            <div className="bg-white px-5 py-6 sm:px-6">
              <h2
                id="jomvera-login-welcome-title"
                className="text-lg font-black tracking-tight text-neutral-950 sm:text-xl"
              >
                Welcome to Jomvera
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-neutral-800">
                Jomvera is a campus discovery and social networking platform
                connecting students, content creators, and businesses through
                campus news, entertainment, creator communities, and digital
                advertising. Built to empower campus communities and connect
                local businesses with student audiences.
              </p>

              <button
                type="button"
                onClick={() => setShowWelcomePopup(false)}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-neutral-950 bg-[#FCBC0C] px-5 py-3 text-sm font-black text-neutral-950 transition hover:bg-[#eab008] cursor-pointer"
              >
                <span>Continue to Sign In</span>
                <ArrowRight className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </div>
      )}
      {enteringAccount && (
        <JomveraAnimatedSplash subtitle="Opening your account..." />
      )}
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-neutral-200/70 border border-neutral-200">
        <div className="flex justify-center mb-6">
          <JomveraLogo size="md" whiteBg={false} />
        </div>

        <div className="text-center mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-900 mb-3">
            <Sparkles className="h-3 w-3 text-[#E5A00D]" />
            More than a social network
          </span>
          <h1 className="text-2xl font-extrabold text-neutral-950 tracking-tight">
            Sign in to Jomvera
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Catch up on campus gist, creators, and life-changing opportunities.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-neutral-100 p-1">
            {(["email", "phone"] as const).map((method) => (
              <button
                key={method}
                type="button"
                aria-pressed={authMethod === method}
                onClick={() => {
                  setAuthMethod(method);
                  setIdentifier("");
                  setVerificationCode("");
                  setPhoneCodeSent(false);
                  setErrorMsg("");
                  setSuccessMsg("");
                }}
                className={`rounded-lg px-3 py-2 text-xs font-bold capitalize transition ${
                  authMethod === method
                    ? "bg-white text-neutral-950 shadow-sm"
                    : "text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {method}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-700 mb-1.5">
              {authMethod === "email" ? "Email Address" : "Phone Number"}
            </label>
            <div className="relative">
              {authMethod === "email" ? (
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              ) : (
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              )}
              <input
                type={authMethod === "email" ? "email" : "tel"}
                required
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setPhoneCodeSent(false);
                  setVerificationCode("");
                  setErrorMsg("");
                  setSuccessMsg("");
                }}
                placeholder={
                  authMethod === "email" ? "you@example.com" : "+14155552671"
                }
                autoComplete={
                  authMethod === "email" ? "email" : "tel"
                }
                pattern={authMethod === "phone" ? "\\+[1-9][0-9]{7,14}" : undefined}
                aria-describedby="login-identifier-help"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
            </div>
            {authMethod === "phone" && (
              <p
                id="login-identifier-help"
                className="mt-1.5 text-[11px] text-neutral-500"
              >
                Include your country code, for example +14155552671.
              </p>
            )}
          </div>

          {authMethod === "email" ? (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-xs font-bold text-neutral-700"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#E5A00D] hover:underline"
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
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-11 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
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
          ) : phoneCodeSent ? (
            <div>
              <label
                htmlFor="login-verification-code"
                className="mb-1.5 block text-xs font-bold text-neutral-700"
              >
                SMS verification code
              </label>
              <input
                id="login-verification-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                minLength={6}
                maxLength={8}
                value={verificationCode}
                onChange={(event) =>
                  setVerificationCode(event.target.value.replace(/\D/g, ""))
                }
                placeholder="Enter the code sent to your phone"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-center text-lg tracking-[0.3em] text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white"
              />
              <button
                type="button"
                onClick={handleResendPhoneCode}
                disabled={loading}
                className="mt-2 text-xs font-semibold text-[#A36D00] hover:underline disabled:opacity-60"
              >
                Resend code
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-neutral-500">
              We will text a one-time sign-in code to this number. SMS coverage
              depends on your country and provider.
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <span>
                  {authMethod === "phone"
                    ? phoneCodeSent
                      ? "Verify and Sign In"
                      : "Send Sign-In Code"
                    : "Sign In"}
                </span>
                <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-500">
          New to Jomvera?{" "}
          <Link
            href="/register"
            className="font-bold text-neutral-950 underline hover:text-[#E5A00D]"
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
