"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ExternalLink, Monitor, Smartphone } from "lucide-react";
import JomveraLogo from "@/components/JomveraLogo";
import {
  SUPABASE_AUTH_EMAIL_TEMPLATES,
  getSamplePreviewHtml,
  type SupabaseAuthEmailTemplateId,
} from "@/lib/email-templates/supabase-auth-templates";

type ViewportMode = "desktop" | "mobile";

export default function AuthEmailTemplatesPreview() {
  const [selectedId, setSelectedId] =
    useState<SupabaseAuthEmailTemplateId>("confirmation");
  const [viewport, setViewport] = useState<ViewportMode>("desktop");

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

  return (
    <div className="min-h-screen bg-[#F5F5F1] text-neutral-950">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-20 border-b border-neutral-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <JomveraLogo size="sm" whiteBg={false} />

          <div className="flex items-center gap-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-bold text-neutral-800 transition hover:bg-neutral-50"
            >
              <span>Sign Up</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800"
            >
              <span>Sign In</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Clean Template Switcher + Viewport Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {SUPABASE_AUTH_EMAIL_TEMPLATES.map((tpl) => {
              const active = tpl.id === selectedId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className={`cursor-pointer rounded-full px-4 py-2 text-xs font-extrabold transition ${
                    active
                      ? "bg-neutral-950 text-[#FCBC0C] shadow-xs"
                      : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:text-neutral-950"
                  }`}
                >
                  {tpl.name}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-full border border-neutral-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                viewport === "desktop"
                  ? "bg-[#FCBC0C] text-neutral-950"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                viewport === "mobile"
                  ? "bg-[#FCBC0C] text-neutral-950"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>

        {/* Clean Live HTML Email Preview */}
        <div className="overflow-hidden rounded-3xl border border-neutral-200/90 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 bg-[#FAFAF8] px-5 py-3 text-xs">
            <p className="font-bold text-neutral-900">
              <span className="font-semibold text-neutral-500">Subject: </span>
              {selectedTemplate.subject}
            </p>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-[#9A6700]">
              {selectedTemplate.badge}
            </span>
          </div>

          <div className="flex justify-center bg-[#F5F5F1] p-3 sm:p-6">
            <iframe
              title={`${selectedTemplate.name} email preview`}
              srcDoc={previewHtml}
              sandbox=""
              className={`w-full rounded-2xl border border-neutral-200/80 bg-[#F5F5F1] transition-all duration-200 ${
                viewport === "mobile"
                  ? "h-[820px] max-w-[390px]"
                  : "h-[780px] max-w-[660px]"
              }`}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
