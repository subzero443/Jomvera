"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Mail,
  Monitor,
  Palette,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import JomveraLogo from "@/components/JomveraLogo";
import {
  SUPABASE_AUTH_EMAIL_TEMPLATES,
  getSamplePreviewHtml,
  type SupabaseAuthEmailTemplate,
  type SupabaseAuthEmailTemplateId,
} from "@/lib/email-templates/supabase-auth-templates";

type ViewMode = "tailwind" | "html-preview" | "source";
type ViewportMode = "desktop" | "mobile";

/**
 * Pure Next.js + Tailwind CSS representation of the Jomvera Supabase Auth email design.
 * Mirrors the exact Gmail- and Outlook-compatible HTML structure rendered by Supabase Auth.
 */
function TailwindEmailCard({
  template,
  viewport,
}: {
  template: SupabaseAuthEmailTemplate;
  viewport: ViewportMode;
}) {
  const sampleEmail = "student@jomvera.vercel.app";
  const sampleOldEmail = "old.student@jomvera.vercel.app";
  const sampleNewEmail = "new.student@jomvera.vercel.app";
  const sampleConfirmationUrl = template.ctaUrl.replaceAll(
    "{{ .TokenHash }}",
    "supabase_generated_token"
  );
  const isAlert = template.badgeTone === "alert";
  const isDarkCta = template.ctaTone === "dark";

  const hydrate = (text: string) =>
    text
      .replaceAll("{{ .Email }}", sampleEmail)
      .replaceAll("{{ .OldEmail }}", sampleOldEmail)
      .replaceAll("{{ .NewEmail }}", sampleNewEmail)
      .replaceAll("{{ .TokenHash }}", "supabase_generated_token")
      .replaceAll("{{ .SiteURL }}", "https://jomvera.vercel.app");

  return (
    <div className="w-full rounded-2xl bg-[#F5F5F1] p-4 sm:p-8 flex justify-center">
      <div
        className={`w-full overflow-hidden rounded-[22px] border border-[#E9E9E2] bg-white shadow-[0_16px_40px_rgba(10,10,13,0.06)] transition-all ${
          viewport === "mobile" ? "max-w-[375px]" : "max-w-[560px]"
        }`}
      >
        {/* Top Sleek Jomvera Gold Accent Bar */}
        <div className="h-[4px] w-full bg-[#F5B800]" />

        {/* Minimalist Pure White Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#F1F1EC] bg-white px-6 py-5 sm:px-9 sm:py-6">
          <span className="text-2xl font-black tracking-tight leading-none select-none">
            <span className="text-[#F5B800]">Jom</span>
            <span className="text-[#0A0A0D]">vera.</span>
          </span>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider ${
              isAlert
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-amber-200 bg-[#FEF9E7] text-[#9A6700]"
            }`}
          >
            {template.badge}
          </span>
        </div>

        {/* Main Body */}
        <div className="px-6 pt-8 pb-6 sm:px-9">
          <h2 className="text-2xl sm:text-[26px] font-black tracking-tight text-[#0A0A0D] leading-tight">
            {template.heading}
          </h2>
          <p className="mt-3 text-[15px] font-bold leading-relaxed text-neutral-800">
            {hydrate(template.intro)}
          </p>
          <div className="mt-3 space-y-3 text-[14.5px] leading-relaxed text-neutral-600">
            {template.bodyParagraphs.map((paragraph, idx) => (
              <p key={idx}>{hydrate(paragraph)}</p>
            ))}
          </div>

          {/* Optional Structured Account Summary Card */}
          {template.summaryRows && template.summaryRows.length > 0 && (
            <div className="mt-5 overflow-hidden rounded-2xl border border-[#EFEFE9] bg-[#FAFAF8] divide-y divide-[#EFEFE9]">
              {template.summaryRows.map((row) => (
                <div key={row.label} className="px-4 py-3">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-neutral-500">
                    {row.label}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[#0A0A0D] break-all">
                    {hydrate(row.value)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Primary Bulletproof CTA Button */}
          <div className="mt-6">
            <span
              className={`inline-flex items-center justify-center rounded-xl px-7 py-3.5 text-[15px] font-extrabold ${
                isDarkCta
                  ? "bg-[#0A0A0D] text-white"
                  : "bg-[#F5B800] text-[#0A0A0D]"
              } ${viewport === "mobile" ? "w-full" : ""}`}
            >
              {template.ctaLabel} &rarr;
            </span>
            {template.ctaHelper && (
              <p className="mt-2.5 text-xs text-neutral-500">
                {template.ctaHelper}
              </p>
            )}
          </div>

          {/* Optional Feature Highlights (Confirm Signup) */}
          {template.highlights && template.highlights.length > 0 && (
            <div className="mt-6 rounded-2xl border border-[#EFEFE9] bg-[#FAFAF8] p-5">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#9A6700]">
                Inside Jomvera
              </p>
              <ul className="mt-3.5 space-y-3 text-[13.5px] leading-relaxed text-neutral-600">
                {template.highlights.map((item, idx) => (
                  <li key={item.label} className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md bg-amber-100 text-[10px] font-black text-[#9A6700]">
                      0{idx + 1}
                    </span>
                    <span>
                      <strong className="font-extrabold text-[#0A0A0D]">
                        {item.label}
                      </strong>{" "}
                      &mdash; {item.value}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Refined Security Notice */}
          <div
            className={`mt-6 rounded-xl border px-4 py-3 text-[13px] leading-relaxed text-neutral-600 ${
              isAlert
                ? "border-rose-200 bg-rose-50"
                : "border-[#EFEFE9] bg-[#FAFAF8]"
            }`}
          >
            <strong className="font-extrabold text-[#0A0A0D]">
              {template.securityNoteTitle}:
            </strong>{" "}
            {template.securityNoteBody}
          </div>

          {/* Minimal Fallback URL */}
          {template.showFallbackUrl !== false && (
            <div className="mt-6 border-t border-[#F1F1EC] pt-4">
              <p className="text-xs text-neutral-500">
                Button not working? Copy and paste this secure link into your
                browser:
              </p>
              <div className="mt-2 rounded-xl border border-[#EFEFE9] bg-[#FAFAF8] px-3.5 py-2.5 font-mono text-[11.5px] break-all text-neutral-800">
                {sampleConfirmationUrl}
              </div>
            </div>
          )}
        </div>

        {/* Clean Modern Light Footer */}
        <div className="border-t border-[#F1F1EC] bg-[#FAFAF8] px-6 py-6 sm:px-9">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-black tracking-tight">
              <span className="text-[#F5B800]">Jom</span>
              <span className="text-[#0A0A0D]">vera.</span>
            </span>
            <span className="text-xs font-semibold text-neutral-500">
              Discover more. Connect everywhere.
            </span>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {["X", "Instagram", "WhatsApp"].map((network) => (
              <span
                key={network}
                className="inline-flex items-center rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-bold text-neutral-900"
              >
                {network}
              </span>
            ))}
          </div>

          <p className="mt-4 text-[11.5px] leading-relaxed text-neutral-500">
            Need help? Contact{" "}
            <span className="font-bold text-neutral-900 underline">
              jomverasocial@gmail.com
            </span>{" "}
            &middot;{" "}
            <span className="font-bold text-[#9A6700] underline">
              jomvera.vercel.app
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function AuthEmailTemplatesPreview() {
  const [selectedId, setSelectedId] =
    useState<SupabaseAuthEmailTemplateId>("confirmation");
  const [viewMode, setViewMode] = useState<ViewMode>("html-preview");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedTemplate = useMemo(
    () =>
      SUPABASE_AUTH_EMAIL_TEMPLATES.find((t) => t.id === selectedId) ??
      SUPABASE_AUTH_EMAIL_TEMPLATES[0],
    [selectedId]
  );

  const previewHtml = useMemo(
    () => getSamplePreviewHtml(selectedTemplate),
    [selectedTemplate]
  );

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <JomveraLogo size="sm" whiteBg={false} />
            <span className="hidden h-5 w-px bg-neutral-200 sm:inline-block" />
            <div className="flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-950 px-3 py-1 text-[11px] font-extrabold text-[#FCBC0C]">
              <Mail className="h-3.5 w-3.5" />
              <span>Supabase Auth Email Templates</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-800 hover:bg-neutral-50 transition"
            >
              <span>Sign Up Page</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-extrabold text-[#FCBC0C] hover:bg-neutral-800 transition"
            >
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        {/* Hero Summary */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-extrabold text-neutral-950">
                <ShieldCheck className="h-3.5 w-3.5 text-[#E5A00D]" />
                <span>Native Supabase Auth · Zero External Email Providers</span>
              </div>
              <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-neutral-950">
                Jomvera Authentication Email System
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">
                Responsive, Gmail- and Outlook-compatible authentication emails
                styled in Jomvera&apos;s white, yellow, and black palette. Every
                template preserves official Supabase variables such as{" "}
                <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-neutral-950">
                  {"{{ .TokenHash }}"}
                </code>{" "}
                without hardcoded tokens or external mail services.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => copyText("subject", selectedTemplate.subject)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-bold text-neutral-900 hover:bg-neutral-50 transition cursor-pointer"
              >
                {copiedKey === "subject" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedKey === "subject" ? "Subject Copied" : "Copy Subject"}
                </span>
              </button>
              <button
                type="button"
                onClick={() => copyText("html", selectedTemplate.html)}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-neutral-950 bg-[#FCBC0C] px-4 py-2 text-xs font-black text-neutral-950 hover:bg-[#eab008] transition cursor-pointer"
              >
                {copiedKey === "html" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedKey === "html"
                    ? "Supabase HTML Copied"
                    : "Copy Supabase HTML"}
                </span>
              </button>
            </div>
          </div>

          {/* Template Selector Tabs */}
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SUPABASE_AUTH_EMAIL_TEMPLATES.map((tpl) => {
              const active = tpl.id === selectedTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className={`rounded-2xl border px-4 py-3 text-left transition cursor-pointer ${
                    active
                      ? "border-neutral-950 bg-neutral-950 text-white shadow-xs"
                      : "border-neutral-200 bg-[#FAFAF8] text-neutral-800 hover:border-neutral-300 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-wider ${
                        active ? "text-[#FCBC0C]" : "text-neutral-500"
                      }`}
                    >
                      {tpl.badge}
                    </span>
                    {active && (
                      <Sparkles className="h-3.5 w-3.5 text-[#FCBC0C]" />
                    )}
                  </div>
                  <div className="mt-1 text-sm font-black">{tpl.name}</div>
                  <div
                    className={`mt-0.5 truncate text-[11px] ${
                      active ? "text-neutral-300" : "text-neutral-500"
                    }`}
                  >
                    {tpl.templatePath}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Preview Pane */}
          <section className="lg:col-span-8 rounded-3xl border border-neutral-200 bg-white overflow-hidden">
            {/* Controls Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3.5 sm:px-6">
              <div className="inline-flex rounded-xl border border-neutral-200 bg-[#FAFAF8] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("html-preview")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    viewMode === "html-preview"
                      ? "bg-neutral-950 text-white"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Gmail / Outlook HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("tailwind")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    viewMode === "tailwind"
                      ? "bg-neutral-950 text-white"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>Tailwind Component</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("source")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    viewMode === "source"
                      ? "bg-neutral-950 text-white"
                      : "text-neutral-600 hover:text-neutral-950"
                  }`}
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Supabase Source</span>
                </button>
              </div>

              {viewMode !== "source" && (
                <div className="inline-flex rounded-xl border border-neutral-200 bg-[#FAFAF8] p-1">
                  <button
                    type="button"
                    onClick={() => setViewport("desktop")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                      viewport === "desktop"
                        ? "bg-white text-neutral-950 shadow-xs"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewport("mobile")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                      viewport === "mobile"
                        ? "bg-white text-neutral-950 shadow-xs"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>
              )}
            </div>

            {/* Simulated Email Header */}
            <div className="border-b border-neutral-100 bg-[#FAFAF8] px-4 py-3 text-xs sm:px-6 space-y-1">
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 font-bold text-neutral-500">
                  Subject:
                </span>
                <span className="font-extrabold text-neutral-950">
                  {selectedTemplate.subject}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-16 shrink-0 font-bold text-neutral-500">
                  Preview:
                </span>
                <span className="truncate text-neutral-600">
                  {selectedTemplate.preheader}
                </span>
              </div>
            </div>

            {/* Preview Content */}
            <div className="p-4 sm:p-6">
              {viewMode === "tailwind" ? (
                <TailwindEmailCard
                  template={selectedTemplate}
                  viewport={viewport}
                />
              ) : viewMode === "html-preview" ? (
                <div className="flex justify-center rounded-2xl bg-[#F4F4F0] p-3 sm:p-5">
                  <iframe
                    title={`${selectedTemplate.name} Preview`}
                    srcDoc={previewHtml}
                    sandbox=""
                    className={`h-[780px] rounded-xl border border-neutral-200 bg-[#F4F4F0] transition-all ${
                      viewport === "mobile"
                        ? "w-full max-w-[390px]"
                        : "w-full max-w-[660px]"
                    }`}
                  />
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950 text-neutral-100">
                  <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-2.5 text-xs">
                    <span className="font-mono text-[#FCBC0C]">
                      {selectedTemplate.templatePath}
                    </span>
                    <span className="text-neutral-400">
                      {selectedTemplate.html.length.toLocaleString()} bytes
                    </span>
                  </div>
                  <pre className="max-h-[680px] overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-neutral-200">
                    <code>{selectedTemplate.html}</code>
                  </pre>
                </div>
              )}
            </div>
          </section>

          {/* Details & Dashboard Instructions */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Template Metadata */}
            <div className="rounded-3xl border border-neutral-200 bg-white p-5">
              <h2 className="text-sm font-black uppercase tracking-wider text-neutral-950">
                Supabase Template Variables
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                Dynamically injected by Supabase Auth at send time. No tokens or
                confirmation links are hardcoded.
              </p>
              <div className="mt-3.5 flex flex-wrap gap-1.5">
                {selectedTemplate.variablesUsed.map((variable) => (
                  <code
                    key={variable}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-xs font-bold text-neutral-950"
                  >
                    {variable}
                  </code>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-neutral-200 bg-[#FAFAF8] p-3 text-xs space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Dashboard tab</span>
                  <span className="font-bold text-neutral-950">
                    {selectedTemplate.dashboardLabel}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">Email client support</span>
                  <span className="font-bold text-neutral-950">
                    Gmail · Outlook · Apple Mail
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-neutral-500">CLI Sync command</span>
                  <code className="font-mono font-bold text-neutral-950">
                    pnpm run auth:emails:push
                  </code>
                </div>
              </div>
            </div>

            {/* Dashboard Instructions */}
            <div className="rounded-3xl border border-neutral-200 bg-white p-5">
              <h2 className="text-sm font-black uppercase tracking-wider text-neutral-950">
                Applying in Supabase Dashboard
              </h2>
              <ol className="mt-3 space-y-3 text-xs leading-relaxed text-neutral-700 list-decimal pl-4">
                <li>
                  Open your project in{" "}
                  <strong className="text-neutral-950">
                    Supabase Dashboard
                  </strong>{" "}
                  and go to{" "}
                  <strong className="text-neutral-950">
                    Authentication &rarr; Emails (Email Templates)
                  </strong>
                  .
                </li>
                <li>
                  Select{" "}
                  <strong className="text-neutral-950">
                    {selectedTemplate.dashboardLabel}
                  </strong>
                  .
                </li>
                <li>
                  Paste the{" "}
                  <strong className="text-neutral-950">Subject heading</strong>:{" "}
                  <span className="font-semibold text-neutral-950">
                    {selectedTemplate.subject}
                  </span>
                </li>
                <li>
                  Click{" "}
                  <strong className="text-neutral-950">
                    Copy Supabase HTML
                  </strong>{" "}
                  above and paste it into the{" "}
                  <strong className="text-neutral-950">Message body</strong>{" "}
                  editor, then click{" "}
                  <strong className="text-neutral-950">Save</strong>.
                </li>
                <li>
                  Or sync all 4 templates automatically anytime by running{" "}
                  <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono font-semibold text-neutral-950">
                    pnpm run auth:emails:push
                  </code>
                  .
                </li>
              </ol>

              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] leading-relaxed text-neutral-700">
                <strong className="font-bold text-neutral-950">
                  Supabase Plan Note:
                </strong>{" "}
                On the Supabase Free plan using the default built-in mailer,
                Supabase restricts modifying hosted email templates until you
                either configure custom SMTP under{" "}
                <strong className="text-neutral-950">
                  Authentication &rarr; SMTP Settings
                </strong>{" "}
                or upgrade your Supabase project plan. Existing authentication
                continues to work without interruption.
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
