"use client";

import React, { useState } from "react";
import { Check, Copy, GraduationCap, Loader2, Mail, Send } from "lucide-react";

export default function AiOutreachToolsCard() {
  const [tab, setTab] = useState<"financial_aid" | "cold_email">("financial_aid");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  // Financial Aid state
  const [platform, setPlatform] = useState("Coursera");
  const [courseName, setCourseName] = useState("");
  const [background, setBackground] = useState("");
  const [goal, setGoal] = useState("");
  const [aidResult, setAidResult] = useState<{
    reasonApplying: string;
    careerGoals: string;
    contribution: string;
  } | null>(null);

  // Cold Email state
  const [recipientType, setRecipientType] = useState("professor");
  const [recipientName, setRecipientName] = useState("");
  const [topic, setTopic] = useState("");
  const [emailResult, setEmailResult] = useState<{
    subject: string;
    body: string;
    tip: string;
  } | null>(null);

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(""), 1600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/ai/outreach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          tab === "financial_aid"
            ? { mode: "financial_aid", platform, courseName, background, goal }
            : { mode: "cold_email", recipientType, recipientName, topic, background }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to draft right now.");
        return;
      }
      if (tab === "financial_aid") setAidResult(data.result);
      else setEmailResult(data.result);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-neutral-950 dark:text-white">
            Financial Aid &amp; Outreach Studio
          </h3>
          <p className="mt-0.5 text-xs text-neutral-500">
            Draft honest Coursera/edX Financial Aid essays or high-reply cold emails to professors, labs, founders &amp; hackathon teams.
          </p>
        </div>

        <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-100 p-0.5 dark:border-neutral-700 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => setTab("financial_aid")}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
              tab === "financial_aid"
                ? "bg-neutral-950 text-[#FCBC0C]"
                : "text-neutral-600 dark:text-neutral-300"
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Financial Aid</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("cold_email")}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
              tab === "cold_email"
                ? "bg-neutral-950 text-[#FCBC0C]"
                : "text-neutral-600 dark:text-neutral-300"
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Cold Email</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {tab === "financial_aid" ? (
          <>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-bold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              >
                <option value="Coursera">Coursera</option>
                <option value="edX">edX</option>
                <option value="DataCamp">DataCamp</option>
                <option value="Tech Bootcamp">Tech Bootcamp / Cert</option>
              </select>
              <input
                type="text"
                required
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Course name (e.g. Google Data Analytics)"
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none sm:col-span-2 dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                placeholder="Your current level/background (e.g. 300L CS student)"
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Your goal (e.g. land a data internship)"
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
            </div>
          </>
        ) : (
          <>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <select
                value={recipientType}
                onChange={(e) => setRecipientType(e.target.value)}
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-bold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              >
                <option value="professor">Professor (MSc / PhD Supervision)</option>
                <option value="lab_lead">Research Lab Lead</option>
                <option value="hackathon_teammate">Hackathon Teammate</option>
                <option value="startup_founder">Startup Founder / Hiring Lead</option>
              </select>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Recipient name (optional, e.g. Dr. Adeyemi)"
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Specific topic, paper, hackathon, or role"
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
              <input
                type="text"
                value={background}
                onChange={(e) => setBackground(e.target.value)}
                placeholder="Your brief background (course, school, real skill)"
                className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
            </div>
          </>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-[#FCBC0C] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            <span>
              {tab === "financial_aid"
                ? "Generate Financial Aid Answers"
                : "Draft Cold Email"}
            </span>
          </button>
        </div>
      </form>

      {tab === "financial_aid" && aidResult && (
        <div className="mt-4 space-y-2.5">
          {[
            { key: "reason", label: "Why Are You Applying for Financial Aid?", text: aidResult.reasonApplying },
            { key: "goals", label: "How Will This Course Help Your Career Goals?", text: aidResult.careerGoals },
            { key: "contrib", label: "How Will You Complete & Share Impact?", text: aidResult.contribution },
          ].map((item) => (
            <div key={item.key} className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-xs dark:border-neutral-800 dark:bg-neutral-900/70">
              <div className="flex items-center justify-between gap-2">
                <p className="font-black text-neutral-950 dark:text-white">{item.label}</p>
                <button
                  type="button"
                  onClick={() => copyText(item.key, item.text)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-bold dark:border-neutral-700 dark:bg-neutral-800"
                >
                  {copiedKey === item.key ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedKey === item.key ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-neutral-700 dark:text-neutral-300">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === "cold_email" && emailResult && (
        <div className="mt-4 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 text-xs dark:border-neutral-800 dark:bg-neutral-900/70">
          <div className="flex items-center justify-between gap-2">
            <p className="font-black text-neutral-950 dark:text-white">
              Subject: {emailResult.subject}
            </p>
            <button
              type="button"
              onClick={() => copyText("email", `Subject: ${emailResult.subject}\n\n${emailResult.body}`)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-bold dark:border-neutral-700 dark:bg-neutral-800"
            >
              {copiedKey === "email" ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
              <span>{copiedKey === "email" ? "Copied" : "Copy Email"}</span>
            </button>
          </div>
          <p className="mt-2 whitespace-pre-wrap leading-relaxed text-neutral-700 dark:text-neutral-300">
            {emailResult.body}
          </p>
          {emailResult.tip && (
            <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-[#FCBC0C]">
              Tip: {emailResult.tip}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
