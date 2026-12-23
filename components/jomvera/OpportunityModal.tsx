"use client";

import React, { useState } from "react";
import { OpportunityItem } from "@/lib/jomvera-data";
import { resolveOfficialSiteUrl } from "@/lib/opportunities/ai-matcher";
import {
  X,
  MapPin,
  Clock,
  Building2,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";

interface OpportunityModalProps {
  opportunity: OpportunityItem | null;
  onClose: () => void;
}

export default function OpportunityModal({
  opportunity,
  onClose,
}: OpportunityModalProps) {
  const [applied, setApplied] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [campus, setCampus] = useState("");
  const [note, setNote] = useState("");

  if (!opportunity) return null;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setApplied(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 transition hover:bg-neutral-200 hover:text-neutral-950"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Header */}
        <div className="pr-10">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-amber-900">
              <span>{opportunity.emoji}</span>
              <span>{opportunity.categoryLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700">
              <Clock className="h-3.5 w-3.5 text-neutral-500" />
              {opportunity.deadline}
            </span>
          </div>

          <h3 className="text-2xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
            {opportunity.title}
          </h3>

          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-neutral-600">
            <span className="inline-flex items-center gap-1.5 font-semibold text-neutral-900">
              <Sparkles className="h-4 w-4 text-[#E5A00D]" />
              {opportunity.reward}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-neutral-400" />
              {opportunity.location}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-neutral-400" />
              {opportunity.sponsor}
            </span>
          </div>
        </div>

        {/* Summary */}
        <p className="mt-5 text-sm leading-relaxed text-neutral-700 sm:text-base">
          {opportunity.summary}
        </p>

        {/* Source Reliability & Direct Official Site Link */}
        {(() => {
          const officialLink = resolveOfficialSiteUrl({
            sourceUrl: opportunity.sourceUrl,
            title: opportunity.title,
            sponsor: opportunity.sponsor,
          });
          if (!officialLink) return null;
          return (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>
                  {opportunity.verifiedSource
                    ? `Verified Source: ${opportunity.sourceName || opportunity.sponsor}`
                    : `Source: ${opportunity.sourceName || opportunity.sponsor}`}
                </span>
              </span>
              <a
                href={officialLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-extrabold text-emerald-800 underline hover:text-emerald-950"
              >
                <span>
                  {officialLink.isDirect ? "Official Site" : "Find Official Site"}
                </span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          );
        })()}

        {/* Highlights & Eligibility */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              What You Get
            </h4>
            <ul className="mt-3 space-y-2">
              {opportunity.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-sm text-neutral-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Eligibility
            </h4>
            <ul className="mt-3 space-y-2">
              {opportunity.eligibility.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 text-sm text-neutral-800"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5A00D]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Application / Action */}
        <div className="mt-6 border-t border-neutral-200 pt-6">
          {applied ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
              <h4 className="mt-2 text-lg font-bold text-emerald-950">
                Application Express-Submitted!
              </h4>
              <p className="mt-1 text-sm text-emerald-800">
                We&apos;ve logged your interest for{" "}
                <span className="font-semibold">{opportunity.shortTitle}</span>{" "}
                and sent next steps to <span className="font-semibold">{email}</span>.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Back to Opportunities
              </button>
            </div>
          ) : (
            <form onSubmit={handleApply} className="space-y-4">
              <div>
                <h4 className="text-base font-bold text-neutral-950">
                  Express Interest / Quick Apply
                </h4>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name (e.g. Chinedu Okafor)"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-[#E5A00D] focus:bg-white"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-[#E5A00D] focus:bg-white"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  placeholder="University / City (optional)"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-[#E5A00D] focus:bg-white"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Portfolio / LinkedIn / GitHub URL"
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-neutral-900 outline-none focus:border-[#E5A00D] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-6 py-3 text-sm font-bold text-white transition hover:bg-neutral-800"
              >
                <span>Submit Express Application</span>
                <ArrowRight className="h-4 w-4 text-[#FCBC0C]" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
