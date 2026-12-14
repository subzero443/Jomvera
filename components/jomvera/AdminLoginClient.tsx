"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MessageSquareLock,
  ShieldCheck,
  Users,
  Video,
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
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#09090C] px-4 py-8 sm:px-6">
      {/* Subtle Architectural Grid & Gold Ambient Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:24px_24px] opacity-40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-8 h-96 w-96 rounded-full bg-[#F5B800]/16 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-8 h-96 w-96 rounded-full bg-[#FFD23F]/10 blur-3xl"
      />

      {/* Top Navigation Return Bar */}
      <div className="relative z-10 mb-5 flex w-full max-w-4xl items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-xs font-bold text-white/90 backdrop-blur-xl transition hover:border-[#F5B800]/60 hover:bg-[#F5B800]/15 hover:text-[#FFD23F]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Jomvera</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B800]/35 bg-[#F5B800]/12 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FFD23F]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Restricted Access</span>
        </span>
      </div>

      {/* Executive Split Card: Obsidian Black & Gold Left + Crisp White Right */}
      <section className="relative z-10 w-full max-w-4xl overflow-hidden rounded-[28px] border border-white/15 bg-[#0B0B0F] shadow-[0_32px_90px_rgba(0,0,0,0.68)]">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#C98E00] via-[#F5B800] to-[#FFD23F]" />

        <div className="grid lg:grid-cols-12">
          {/* Left Brand & Oversight Column */}
          <div className="relative flex flex-col justify-between overflow-hidden bg-[#0B0B0F] px-7 py-8 text-white sm:px-9 sm:py-10 lg:col-span-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full bg-[#F5B800]/10 blur-2xl"
            />

            <div>
              <div className="text-3xl font-black tracking-tight leading-none">
                <span className="text-[#F5B800]">Jom</span>
                <span className="jomvera-logo-vera-light text-white">vera.</span>
              </div>

              <span className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#F5B800]/40 bg-[#F5B800]/14 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FFD23F]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin Control Room</span>
              </span>

              <h1 className="mt-4 text-2xl font-black tracking-tight text-white">
                Platform Oversight &amp; Control
              </h1>
              <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                Central executive workspace for reviewing accounts, media,
                direct messages, sponsored ads, and campus safety.
              </p>

              <div className="mt-6 space-y-3">
                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5B800]/16 text-[#FFD23F]">
                    <Users className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">
                      Users &amp; Verification
                    </p>
                    <p className="truncate text-[11px] text-neutral-400">
                      Profiles, badges &amp; business listings
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5B800]/16 text-[#FFD23F]">
                    <Video className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">
                      Posts, Videos &amp; Ads
                    </p>
                    <p className="truncate text-[11px] text-neutral-400">
                      Feed moderation &amp; sponsored campaigns
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5B800]/16 text-[#FFD23F]">
                    <MessageSquareLock className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white">
                      Direct Messages &amp; Reports
                    </p>
                    <p className="truncate text-[11px] text-neutral-400">
                      Audit logs, chats &amp; safety actions
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-7 flex items-center gap-2 border-t border-white/10 pt-4 text-[11px] font-bold text-neutral-400">
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
              <span>Encrypted Superadmin Session</span>
            </div>
          </div>

          {/* Right White Sign-In Form Column */}
          <div className="jomvera-admin-panel-light flex flex-col justify-center bg-white p-7 sm:p-10 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-[#F8F8FA] px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-neutral-700">
                <Lock className="h-3 w-3 text-[#C98E00]" />
                <span>Superadmin Authentication</span>
              </span>
              <h2 className="jomvera-admin-heading mt-3 text-2xl font-black tracking-tight text-neutral-950">
                Superadmin Sign In
              </h2>
              <p className="jomvera-admin-muted mt-1 text-xs leading-relaxed text-neutral-500">
                Enter your administrator credentials to access the Jomvera Control
                Room.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={signIn} className="mt-6 space-y-4">
              <label className="block">
                <span className="jomvera-admin-heading mb-1.5 block text-xs font-bold text-neutral-900">
                  Admin Email
                </span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="admin@jomvera.com"
                    className="jomvera-admin-input w-full rounded-2xl border border-neutral-200 bg-[#F8F8FA] py-3 pl-10 pr-4 text-sm text-neutral-950 outline-none transition focus:border-[#F5B800] focus:bg-white focus:ring-2 focus:ring-[#F5B800]/25"
                  />
                </span>
              </label>

              <label className="block">
                <span className="jomvera-admin-heading mb-1.5 block text-xs font-bold text-neutral-900">
                  Password
                </span>
                <span className="relative block">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="jomvera-admin-input w-full rounded-2xl border border-neutral-200 bg-[#F8F8FA] py-3 pl-10 pr-11 text-sm text-neutral-950 outline-none transition focus:border-[#F5B800] focus:bg-white focus:ring-2 focus:ring-[#F5B800]/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute right-3.5 top-1/2 cursor-pointer -translate-y-1/2 text-neutral-400 transition hover:text-neutral-950"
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
                className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#C98E00] bg-[#F5B800] px-5 py-3.5 text-sm font-black text-neutral-950 shadow-lg shadow-[#F5B800]/25 transition hover:bg-[#FFD23F] disabled:cursor-wait disabled:opacity-60"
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

            <p className="jomvera-admin-muted mt-5 text-center text-[11px] font-medium text-neutral-500">
              Isolated superadmin session — your regular Jomvera user session
              stays separate.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
