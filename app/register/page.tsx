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
  MailCheck,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Loader2,
  MapPin,
  Phone,
  Inbox,
  X,
} from "lucide-react";

function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [campus, setCampus] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [enteringAccount, setEnteringAccount] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [verificationModalOpen, setVerificationModalOpen] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [postRegisterRedirect, setPostRegisterRedirect] = useState("/login");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match. Please re-enter your password.");
      return;
    }

    if (!agreedToTerms) {
      setErrorMsg(
        "Please tick the box to agree to our Terms and Conditions before registering."
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          campus: campus.trim(),
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to register account");
      }

      const submittedEmail = email.trim();
      setRegisteredEmail(submittedEmail);
      setPostRegisterRedirect(data.redirectPath || "/login");
      setSuccessMsg(
        data.message ||
          "Account created! Check your Gmail inbox or spam folder for your verification link."
      );
      setVerificationModalOpen(true);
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
              htmlFor="registration-phone"
              className="block text-xs font-bold text-neutral-700 mb-1.5"
            >
              Phone Number
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="registration-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="WhatsApp"
                autoComplete="tel"
                className="jomvera-auth-input w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 py-3 text-sm text-neutral-900 outline-none focus:border-neutral-950 focus:bg-white transition"
              />
            </div>
            <p className="mt-1 text-[11px] font-medium text-neutral-500">
              Kept private — only visible to you in Settings, never on your public profile.
            </p>
          </div>

          <div>
            <label
              htmlFor="registration-campus"
              className="block text-xs font-bold text-neutral-700 mb-1.5"
            >
              Campus{" "}
              <span className="font-semibold text-neutral-400">(Optional)</span>
            </label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="registration-campus"
                type="text"
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                placeholder="e.g. FUTA, OAU, UNILAG, UI, UNIBEN (Optional)"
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

          <div>
            <label
              htmlFor="registration-confirm-password"
              className="block text-xs font-bold text-neutral-700 mb-1.5"
            >
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
              <input
                id="registration-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                className={`jomvera-auth-input w-full rounded-xl border bg-neutral-50 pl-10 pr-11 py-3 text-sm text-neutral-900 outline-none focus:bg-white transition ${
                  confirmPassword.length > 0 && password !== confirmPassword
                    ? "border-rose-400 focus:border-rose-600"
                    : "border-neutral-200 focus:border-neutral-950"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-neutral-400 hover:text-neutral-700"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {confirmPassword.length > 0 && password !== confirmPassword && (
              <p className="mt-1 text-[11px] font-semibold text-rose-600">
                Passwords do not match.
              </p>
            )}
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl px-1 py-0.5 text-xs text-neutral-600">
            <input
              id="registration-agree-terms"
              type="checkbox"
              required
              checked={agreedToTerms}
              onChange={(e) => {
                setAgreedToTerms(e.target.checked);
                if (e.target.checked && errorMsg.includes("Terms and Conditions")) {
                  setErrorMsg("");
                }
              }}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-neutral-300 accent-[#F5B800]"
            />
            <span className="leading-snug">
              I agree to our{" "}
              <Link
                href="/terms"
                onClick={(e) => e.stopPropagation()}
                className="font-extrabold text-neutral-950 underline decoration-[#F5B800] underline-offset-2 hover:text-[#CA8A04]"
              >
                Terms and Conditions
              </Link>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="jomvera-auth-submit w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F5B800] px-5 py-3.5 text-sm font-extrabold text-neutral-950 shadow-sm transition hover:bg-[#e0a700] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <>
                <span>Create Jomvera Account</span>
                <ArrowRight className="h-4 w-4 text-neutral-950" />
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

      {/* Post-Registration Email Verification Popup Card */}
      {verificationModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-email-popup-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/70 p-4 backdrop-blur-sm"
        >
          <div className="jomvera-auth-card relative w-full max-w-md overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl">
            <div
              aria-hidden="true"
              className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FDE047] to-[#FCBC0C]"
            />

            <button
              type="button"
              onClick={() => setVerificationModalOpen(false)}
              aria-label="Close popup"
              className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-neutral-200 bg-[#FAFAF8] text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-950"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="p-6 text-center sm:p-7">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-950 text-[#FEF08A] shadow-[0_12px_30px_rgba(252,188,12,0.3)] ring-2 ring-[#FEF08A]/70">
                <MailCheck className="h-7 w-7" />
              </div>

              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
                <Inbox className="h-3.5 w-3.5" />
                <span>Verify Your Email</span>
              </span>

              <h2
                id="verify-email-popup-title"
                className="mt-3 text-xl font-black tracking-tight text-neutral-950 sm:text-2xl"
              >
                Check Your Gmail Inbox or Spam Folder
              </h2>

              <p className="mt-2 text-xs leading-relaxed text-neutral-600 sm:text-sm">
                We&apos;ve sent your email verification link to{" "}
                <strong className="font-extrabold text-neutral-950 break-all">
                  {registeredEmail}
                </strong>
                . Open the email and click the verification button to activate
                your Jomvera account.
              </p>

              <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-left text-xs leading-relaxed text-neutral-800">
                <p className="font-extrabold text-neutral-950">
                  Can&apos;t find the email right away?
                </p>
                <p className="mt-1 text-[11px] text-neutral-600">
                  Please check your <strong>Gmail Spam / Junk</strong> or{" "}
                  <strong>Promotions</strong> folder and mark Jomvera as{" "}
                  <strong>Not Spam</strong> so you never miss account alerts.
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setVerificationModalOpen(false)}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center rounded-full border border-neutral-300 bg-white px-4 py-2.5 text-xs font-extrabold text-neutral-900 transition hover:bg-neutral-100"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerificationModalOpen(false);
                    setEnteringAccount(true);
                    markAccountEntrySplash("Opening sign in...");
                    window.setTimeout(() => {
                      router.push(postRegisterRedirect);
                    }, 550);
                  }}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FEF08A] px-4 py-2.5 text-xs font-black text-neutral-950 shadow-xs ring-1 ring-[#EAB308]/50 transition hover:bg-[#FDE047]"
                >
                  <span>Go to Sign In</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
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
