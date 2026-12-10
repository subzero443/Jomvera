"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Lock, Mail, ShieldAlert } from "lucide-react";
import JomveraLogo from "@/components/JomveraLogo";

export default function AdminLoginClient({
  initialError = "",
}: {
  initialError?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <main className="flex min-h-screen items-center justify-center bg-[#FAFAF8] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-7 shadow-xl shadow-neutral-200/60 sm:p-9">
        <div className="mb-7 flex flex-col items-center text-center">
          <JomveraLogo size="md" whiteBg={false} />
          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-neutral-950 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FCBC0C]">
            <ShieldAlert className="h-3.5 w-3.5" />
            Separate admin session
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
            Admin sign in
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-500">
            Use an active superadmin account. This session is separate from your
            Jomvera user login.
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
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-neutral-700">
              Admin email
            </span>
            <span className="relative block">
              <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-neutral-700">
              Password
            </span>
            <span className="relative block">
              <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-neutral-950 focus:bg-white"
              />
            </span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-neutral-950 px-5 py-3.5 text-sm font-bold text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in to admin"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-neutral-500">
          Your regular user session will remain unchanged.
        </p>
      </section>
    </main>
  );
}
