"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Navbar from "@/components/jomvera/Navbar";
import {
  buildSupportGmailUrl,
  JOMVERA_SUPPORT_EMAIL,
} from "@/lib/support";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Megaphone,
  Phone,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";

type BundleId =
  | "campus-launch"
  | "opportunity-drop"
  | "talent-recruitment"
  | "custom";

const PARTNER_BUNDLES: Array<{
  id: BundleId;
  badge: string;
  title: string;
  price: string;
  forWho: string;
  icon: typeof Megaphone;
  accent: string;
  deliverables: string[];
}> = [
  {
    id: "campus-launch",
    badge: "Primary Revenue Engine",
    title: "Tech Company & Employer Pack",
    price: "₦250,000 – ₦1,500,000+",
    forWho: "Tech companies, banks, fintechs, telcos & global employers",
    icon: Megaphone,
    accent: "bg-neutral-950 text-[#FCBC0C]",
    deliverables: [
      "Featured internships, graduate trainee roles & hackathon launches",
      "Targeted student reach by campus, course, level & CGPA tier",
      "On-ground push powered by Jomvera Campus Ambassadors",
      "Official PDF Campaign Report (impressions, clicks & engagement)",
    ],
  },
  {
    id: "opportunity-drop",
    badge: "Credibility & Supply",
    title: "Scholarship Body Partner",
    price: "₦50,000 – ₦250,000+ (NGO rates available)",
    forWho: "Scholarship foundations, NGOs, governments & alumni funds",
    icon: GraduationCap,
    accent: "bg-emerald-100 text-emerald-800",
    deliverables: [
      "Independently Verified badge inside Jomvera AI matched results",
      "Deliver exact eligible applicants (course, level, CGPA & country)",
      "Direct official application link protection (zero spam/scam links)",
      "Push/email drop alerts + reach & applicant-intent summary",
    ],
  },
  {
    id: "talent-recruitment",
    badge: "High-Margin EdTech & Hiring",
    title: "EdTech, Study-Abroad & Recruiting",
    price: "₦100,000 – ₦500,000+ or Affiliate / CPL",
    forWho: "Bootcamps, study-abroad agencies, universities & recruiters",
    icon: Briefcase,
    accent: "bg-amber-100 text-[#A36D00]",
    deliverables: [
      "Featured bootcamp, test-prep & study-abroad drops in Jomvera AI",
      "Cost-per-qualified-lead or enrollment affiliate commission options",
      "Opt-in student builder shortlists matching degree, level & CGPA",
      "Campus webinar, career fair & direct talent pipeline slot",
    ],
  },
];

const BUDGET_RANGES = [
  "₦50,000 – ₦150,000",
  "₦150,000 – ₦350,000",
  "₦350,000 – ₦750,000",
  "₦750,000 – ₦1,500,000",
  "₦1,500,000+ (Enterprise)",
  "Affiliate / Per-Lead Partnership",
] as const;

function PartnersContent() {
  const searchParams = useSearchParams();
  const initialBundleParam = searchParams.get("bundle");
  const resolvedInitialBundle: BundleId =
    initialBundleParam === "campus-launch" ||
    initialBundleParam === "opportunity-drop" ||
    initialBundleParam === "talent-recruitment"
      ? initialBundleParam
      : "campus-launch";

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [bundleId, setBundleId] = useState<BundleId>(resolvedInitialBundle);
  const [targetCampuses, setTargetCampuses] = useState(
    "FUTA, UNILAG, OAU, UI, UNIBEN"
  );
  const [budgetRange, setBudgetRange] = useState<string>(BUDGET_RANGES[1]);
  const [campaignGoal, setCampaignGoal] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmation, setConfirmation] = useState<{
    message: string;
    gmailUrl: string;
    companyName: string;
  } | null>(null);

  const handleSelectBundle = (id: BundleId) => {
    setBundleId(id);
    document
      .getElementById("partner-proposal-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: companyName.trim(),
          contact_name: contactName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          bundle_id: bundleId,
          target_campuses: targetCampuses.trim(),
          budget_range: budgetRange,
          campaign_goal: campaignGoal.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        gmailUrl?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Unable to submit proposal request.");
      }

      setConfirmation({
        message:
          data.message ||
          "Proposal request received! Our partnerships team will follow up shortly.",
        gmailUrl:
          data.gmailUrl ||
          buildSupportGmailUrl({
            subject: `Jomvera B2B Partnership — ${companyName.trim()}`,
          }),
        companyName: companyName.trim(),
      });
      setCompanyName("");
      setContactName("");
      setEmail("");
      setPhone("");
      setCampaignGoal("");
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to submit your request right now."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-neutral-950">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 space-y-12">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-neutral-600 transition hover:text-neutral-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Home</span>
          </Link>

          {/* Hero */}
          <section className="mt-4 overflow-hidden rounded-[32px] border border-neutral-200 bg-neutral-950 p-7 text-white shadow-xl sm:p-12">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-3.5 py-1 text-[11px] font-black uppercase tracking-wider text-neutral-950">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Jomvera B2B Partnerships</span>
              </span>

              <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-5xl sm:leading-[1.1]">
                Reach Ambitious Students &amp; Campuses Across Africa.
              </h1>

              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-neutral-300 sm:text-base">
                Launch targeted campus brand campaigns, promote scholarships &amp;
                programmes inside Jomvera AI, or recruit verified high-performing
                undergraduates and graduates — backed by Campus Ambassadors and
                official campaign reporting.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/partners/portal"
                  className="inline-flex items-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-3 text-xs font-black text-neutral-950 shadow-sm transition hover:bg-[#eab00a] sm:text-sm"
                >
                  <GraduationCap className="h-4 w-4" />
                  <span>Open Partner Portal</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => handleSelectBundle("campus-launch")}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-xs font-extrabold text-white transition hover:border-[#FCBC0C] hover:text-[#FCBC0C] sm:text-sm"
                >
                  <span>Request a Campaign Proposal</span>
                </button>
                <a
                  href={buildSupportGmailUrl({
                    subject: "Jomvera B2B Partnership Inquiry",
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-xs font-extrabold text-neutral-200 transition hover:bg-white/15 sm:text-sm"
                >
                  <Mail className="h-4 w-4 text-[#FCBC0C]" />
                  <span>{JOMVERA_SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>

            <div className="mt-9 grid grid-cols-2 gap-3 border-t border-white/10 pt-6 sm:grid-cols-4">
              {[
                { label: "Flagship Campuses", value: "FUTA · UNILAG · OAU · UI · UNIBEN" },
                { label: "Targeting Engine", value: "Jomvera AI (Course & CGPA)" },
                { label: "Ground Execution", value: "Campus Ambassador Network" },
                { label: "Transparency", value: "PDF Reach & Click Reports" },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#FCBC0C]">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-xs font-bold text-neutral-100 sm:text-sm">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 3 High-Ticket Bundles */}
        <section className="space-y-6">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#A36D00]">
              Partnership Packages
            </p>
            <h2 className="mt-1.5 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
              Built for measurable student reach &amp; results.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {PARTNER_BUNDLES.map((bundle) => {
              const Icon = bundle.icon;
              const isSelected = bundleId === bundle.id;
              return (
                <article
                  key={bundle.id}
                  className={`flex flex-col rounded-3xl border bg-white p-6 shadow-xs transition hover:-translate-y-1 hover:shadow-lg ${
                    isSelected
                      ? "border-[#FCBC0C] ring-2 ring-[#FCBC0C]/35"
                      : "border-neutral-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl ${bundle.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#A36D00]">
                      {bundle.badge}
                    </span>
                  </div>

                  <h3 className="mt-4 text-xl font-black text-neutral-950">
                    {bundle.title}
                  </h3>
                  <p className="mt-1 text-sm font-black text-[#C68400]">
                    {bundle.price}
                  </p>
                  <p className="mt-2 text-xs font-medium text-neutral-500">
                    Best for: {bundle.forWho}
                  </p>

                  <ul className="mt-5 flex-1 space-y-2.5 border-t border-neutral-100 pt-4 text-xs font-semibold text-neutral-700">
                    {bundle.deliverables.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleSelectBundle(bundle.id)}
                    className={`mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full py-3 text-xs font-black transition ${
                      isSelected
                        ? "bg-[#FCBC0C] text-neutral-950 hover:bg-[#eab00a]"
                        : "bg-neutral-950 text-white hover:bg-neutral-800"
                    }`}
                  >
                    <span>
                      {isSelected ? "Selected · Fill Form Below" : "Select Package"}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* Why Partners Choose Jomvera */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            {
              icon: Sparkles,
              title: "AI-Segmented Reach",
              desc: "Reach students by university, course, academic level, CGPA tier, and funding/career goals via Jomvera AI.",
            },
            {
              icon: Award,
              title: "Campus Ambassador Push",
              desc: "Pair digital ads with approved student ambassadors who drive real sign-ups, booth visits, and campus buzz.",
            },
            {
              icon: BarChart3,
              title: "Verified PDF Reporting",
              desc: "Receive clear post-campaign reports covering impressions, clicks, CTR, and verified campus engagement.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-3xl border border-neutral-200 bg-white p-5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEF08A] text-neutral-950">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-sm font-black text-neutral-950">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </section>

        {/* Proposal Request Form */}
        <section
          id="partner-proposal-form"
          className="scroll-mt-20 overflow-hidden rounded-[32px] border border-neutral-200 bg-white shadow-sm"
        >
          <div className="h-1.5 w-full bg-gradient-to-r from-[#FEF08A] via-[#FCBC0C] to-[#E5A00D]" />
          <div className="p-6 sm:p-10">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF08A] px-3 py-1 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                <Building2 className="h-3.5 w-3.5" />
                <span>Book a Campaign</span>
              </span>
              <h2 className="mt-3 text-2xl font-black tracking-tight text-neutral-950 sm:text-3xl">
                Request a Custom Proposal
              </h2>
              <p className="mt-1.5 text-sm text-neutral-600">
                Share your goals and our partnerships team will respond with a
                tailored campus rollout plan and media deck.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-800"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Company / Organisation Name *
                  </span>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. PayGrid Africa"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Contact Name *
                  </span>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Adaobi Okafor"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Work Email *
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    WhatsApp / Phone Number *
                  </span>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234..."
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Partnership Bundle
                  </span>
                  <select
                    value={bundleId}
                    onChange={(e) => setBundleId(e.target.value as BundleId)}
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-3 text-sm font-bold outline-none focus:border-neutral-950 focus:bg-white"
                  >
                    <option value="campus-launch">
                      Tech Company &amp; Employer Pack
                    </option>
                    <option value="opportunity-drop">
                      Scholarship Body Partner
                    </option>
                    <option value="talent-recruitment">
                      EdTech, Study-Abroad &amp; Recruiting
                    </option>
                    <option value="custom">Custom Enterprise</option>
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Estimated Budget
                  </span>
                  <select
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-3 text-sm font-bold outline-none focus:border-neutral-950 focus:bg-white"
                  >
                    {BUDGET_RANGES.map((range) => (
                      <option key={range} value={range}>
                        {range}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Target Campuses
                  </span>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      value={targetCampuses}
                      onChange={(e) => setTargetCampuses(e.target.value)}
                      placeholder="FUTA, UNILAG, OAU, UI..."
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-3 pl-10 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                  Campaign Goal &amp; Timeline *
                </span>
                <textarea
                  required
                  rows={4}
                  minLength={10}
                  value={campaignGoal}
                  onChange={(e) => setCampaignGoal(e.target.value)}
                  placeholder="Tell us about your product, scholarship, bootcamp, or hiring campaign and your preferred launch date..."
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-3 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 py-3.5 text-sm font-black text-[#FCBC0C] shadow-sm transition hover:bg-neutral-800 disabled:opacity-60 sm:w-auto sm:px-10"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending Proposal Request...</span>
                  </>
                ) : (
                  <>
                    <span>Submit Partnership Inquiry</span>
                    <Send className="h-4 w-4" />
                  </>
                )}
              </button>
              <p className="pt-2 text-xs font-medium text-neutral-600">
                Want to launch a self-serve campus business listing or sponsored ad immediately with Paystack?{" "}
                <Link
                  href="/business"
                  className="font-extrabold text-[#A36D00] underline hover:text-neutral-950 dark:text-[#FCBC0C]"
                >
                  Open the Jomvera Business &amp; Ads Portal →
                </Link>
              </p>
            </form>
          </div>
        </section>
      </main>

      {/* Confirmation Popup */}
      {confirmation && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-2xl sm:p-7">
            <button
              type="button"
              onClick={() => setConfirmation(null)}
              aria-label="Close popup"
              className="absolute right-4 top-4 rounded-full bg-neutral-100 p-1.5 text-neutral-500 hover:bg-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF08A]">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            </div>

            <h3 className="mt-4 text-2xl font-black text-neutral-950">
              Thank you, {confirmation.companyName}!
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              {confirmation.message}
            </p>

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <a
                href={confirmation.gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-black text-neutral-950 hover:bg-[#eab00a]"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Send via Gmail</span>
              </a>
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="flex-1 cursor-pointer rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-neutral-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PartnersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <PartnersContent />
    </Suspense>
  );
}
