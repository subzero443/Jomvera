"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldAlert,
  ArrowRight,
  Loader2,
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

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to sign in to admin.");
      }

      router.replace(result.redirectPath || "/auth/admin-room");
      router.refresh();
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to sign in to admin."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0B0B0D] px-4 py-10">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#FCBC0C]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-10 h-80 w-80 rounded-full bg-[#FCBC0C]/10 blur-3xl"
      />

      <section className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl">
        <div className="h-1.5 w-full bg-[#FCBC0C]" />
        <div className="bg-neutral-950 px-7 py-6 text-center text-white">
          <div className="text-3xl font-black tracking-tight leading-none">
            <span className="text-[#FCBC0C]">Jom</span>
            <span className="text-white">vera.</span>
          </div>
          <span className="mt-3.5 inline-flex items-center gap-1.5 rounded-full border border-[#FCBC0C]/30 bg-[#FCBC0C]/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FCBC0C]">
            <ShieldAlert className="h-3.5 w-3.5" />
            Admin Control Room
          </span>
          <h1 className="mt-3 text-xl font-black tracking-tight">
            Superadmin Sign In
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Sign in with your superadmin email and password to oversee Jomvera.
          </p>
        </div>

        <div className="p-7 sm:p-8">
          {errorMessage && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={signIn} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-neutral-800">
                Admin Email
              </span>
              <span className="relative block">
                <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@jomvera.com"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-4 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-neutral-800">
                Password
              </span>
              <span className="relative block">
                <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-11 text-sm text-neutral-950 outline-none transition focus:border-neutral-950 focus:bg-white"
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
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-neutral-950 bg-[#FCBC0C] px-5 py-3.5 text-sm font-black text-neutral-950 transition hover:bg-[#eab008] disabled:cursor-wait disabled:opacity-60 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Entering Control Room...</span>
                </>
              ) : (
                <>
                  <span>Enter Admin Control Room</span>
                  <ArrowRight className="h-4 w-4 stroke-[2.5]" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-[11px] text-neutral-500">
            Isolated superadmin session — your regular Jomvera user session stays
            separate.
          </p>
        </div>
      </section>
    </main>
  );
}
