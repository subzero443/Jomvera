"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import AuthVividBackdrop from "@/components/jomvera/AuthVividBackdrop";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import JomveraAnimatedSplash, {
  markAccountEntrySplash,
} from "@/components/jomvera/JomveraAnimatedSplash";
import {
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
} from "lucide-react";

function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [campus, setCampus] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [enteringAccount, setEnteringAccount] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          campus: campus.trim(),
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to register account");
      }

      setSuccessMsg(data.message || "Registration successful! Redirecting...");
      setEnteringAccount(true);
      markAccountEntrySplash("Setting up your account...");
      setTimeout(() => {
        router.push(data.redirectPath || "/login");
      }, 900);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Registration error";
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
        subtitle="You are welcome!"
      />
      {enteringAccount && (
        <JomveraAnimatedSplash subtitle="Setting up your account..." />
      )}
      <div className="jomvera-auth-card relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/82 p-6 shadow-[0_24px_80px_rgba(10,10,10,0.2)] backdrop-blur-md sm:p-8">
        <div className="absolute right-4 top-4 sm:right-5 sm:top-5">
          <ThemeToggle variant="compact" />
        </div>
        <div className="flex justify-center mb-5">
          <JomveraLogo size="md" whiteBg={false} />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-extrabold text-neutral-950 tracking-tight">
            You are welcome!
          </h1>
          <p className="text-sm text-neutral-600 mt-1">
            Discover more. Connect everywhere.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs font-medium text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="registration-full-name"
              className="block text-xs font-bold text-neutral-700 mb-1.5"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="registration-full-name"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Tobi Adeyemi"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="registration-email"
              className="mb-1.5 block text-xs font-bold text-neutral-700"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                id="registration-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-neutral-50 py-3 pl-10 pr-4 text-sm text-neutral-900 outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="registration-campus"
              className="block text-xs font-bold text-neutral-700 mb-1.5"
            >
              Campus
            </label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="registration-campus"
                type="text"
                required
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                placeholder="e.g. FUTA, UNILAG, FUOYE"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="registration-password"
              className="block text-xs font-bold text-neutral-700 mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="registration-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-11 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-neutral-400 hover:text-neutral-700"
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
            className="jomvera-auth-submit w-full inline-flex items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Create Jomvera Account</span>
                <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-500">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-bold text-neutral-950 underline hover:text-[#E5A00D]"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={<JomveraAnimatedSplash subtitle="You are welcome!" />}
    >
      <RegisterForm />
    </Suspense>
  );
}
