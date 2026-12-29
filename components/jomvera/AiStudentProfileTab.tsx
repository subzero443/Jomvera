"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Save,
  BellRing,
  GraduationCap,
} from "lucide-react";
import {
  ACADEMIC_LEVEL_OPTIONS,
  FUNDING_PREFERENCE_OPTIONS,
} from "@/lib/opportunities/ai-matcher";
import {
  calculateProfileCompletion,
  DEGREE_LEVEL_OPTIONS,
  EMPTY_FULL_STUDENT_PROFILE,
  ENGLISH_TEST_OPTIONS,
  OLEVEL_EXAM_OPTIONS,
  STUDENT_STAGE_OPTIONS,
  STUDY_DESTINATION_OPTIONS,
  type FullStudentProfile,
} from "@/lib/opportunities/student-profile";

export default function AiStudentProfileTab({
  onProfileSaved,
}: {
  onProfileSaved?: (profile: FullStudentProfile) => void;
}) {
  const [profile, setProfile] = useState<FullStudentProfile>(
    EMPTY_FULL_STUDENT_PROFILE
  );
  const [prefs, setPrefs] = useState({
    deadline7d: true,
    deadline48h: true,
    deadline24h: true,
    autoHuntEnabled: false,
    autoHuntMinScore: 80,
    pushEnabled: true,
    emailEnabled: true,
  });
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [pRes, nRes] = await Promise.all([
          fetch("/api/ai/profile", { cache: "no-store" }),
          fetch("/api/ai/notifications", { cache: "no-store" }),
        ]);
        const pData = await pRes.json().catch(() => null);
        const nData = await nRes.json().catch(() => null);
        if (!active) return;
        if (pData) {
          setAuthenticated(Boolean(pData.authenticated));
          if (pData.profile) setProfile(pData.profile);
        }
        if (nData?.preferences) {
          setPrefs(nData.preferences);
        }
      } catch {
        if (active) setError("Unable to load your profile right now.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const completionPct = calculateProfileCompletion(profile);

  const toggleDestination = (dest: string) => {
    setProfile((prev) => {
      const exists = prev.preferredDestinations.includes(dest);
      return {
        ...prev,
        preferredDestinations: exists
          ? prev.preferredDestinations.filter((d) => d !== dest)
          : [...prev.preferredDestinations, dest],
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback("");
    setError("");
    try {
      const [pRes, nRes] = await Promise.all([
        fetch("/api/ai/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(profile),
        }),
        fetch("/api/ai/notifications", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(prefs),
        }),
      ]);
      const pData = await pRes.json().catch(() => ({}));
      if (!pRes.ok) {
        setError(pData.error || "Sign in to save your Student Profile.");
        return;
      }
      if (!nRes.ok) {
        setFeedback("Profile saved! (Sign in again to sync alert settings.)");
      } else {
        setFeedback("Student profile & alert preferences saved to Jomvera.");
      }
      if (pData.profile) {
        setProfile(pData.profile);
        onProfileSaved?.(pData.profile);
      }
    } catch {
      setError("Network error while saving. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-neutral-200 bg-white py-14 text-xs font-semibold text-neutral-500 dark:border-neutral-800 dark:bg-[#141418]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#E5A00D]" />
        Loading your Student Profile...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Completion Header */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-black text-neutral-950 dark:text-white">
              <GraduationCap className="h-5 w-5 text-[#E5A00D]" />
              <span>Student Profile Intelligence</span>
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
              Used for verified scholarship matching &amp; personalized drafts only when you choose. Casual AI chats stay fresh.
            </p>
          </div>
          <div className="text-right">
            <span className="text-lg font-black text-neutral-950 dark:text-white">
              {completionPct}%
            </span>
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Complete
            </p>
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
          <div
            className="h-full rounded-full bg-[#FCBC0C] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
        {authenticated === false && (
          <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            Sign in to save your profile securely in your private account and unlock personalized scholarship matching.
          </p>
        )}
      </div>

      {/* Form Fields */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Full Name
            </span>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
              placeholder="e.g. Adebayo Oluwaseun"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Country of Residence
            </span>
            <input
              type="text"
              value={profile.country}
              onChange={(e) => setProfile((p) => ({ ...p, country: e.target.value }))}
              placeholder="e.g. Nigeria"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Nationality
            </span>
            <input
              type="text"
              value={profile.nationality}
              onChange={(e) => setProfile((p) => ({ ...p, nationality: e.target.value }))}
              placeholder="e.g. Nigerian"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              University / Institution
            </span>
            <input
              type="text"
              value={profile.institution}
              onChange={(e) => setProfile((p) => ({ ...p, institution: e.target.value }))}
              placeholder="e.g. Federal University of Technology, Akure"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Graduation Year
            </span>
            <input
              type="number"
              min={1990}
              max={2045}
              value={profile.graduationYear ?? ""}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  graduationYear: e.target.value ? Number(e.target.value) : null,
                }))
              }
              placeholder="e.g. 2027"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Course of Study
            </span>
            <input
              type="text"
              value={profile.course}
              onChange={(e) => setProfile((p) => ({ ...p, course: e.target.value }))}
              placeholder="e.g. Computer Science"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Current Academic Level
            </span>
            <select
              value={profile.academicLevel}
              onChange={(e) => setProfile((p) => ({ ...p, academicLevel: e.target.value }))}
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <option value="">Select level</option>
              {ACADEMIC_LEVEL_OPTIONS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </label>
          <div className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              CGPA &amp; Scale
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={profile.cgpa}
                onChange={(e) => setProfile((p) => ({ ...p, cgpa: e.target.value }))}
                placeholder="e.g. 4.65"
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              />
              <select
                value={profile.cgpaScale}
                onChange={(e) =>
                  setProfile((p) => ({
                    ...p,
                    cgpaScale: e.target.value as "5.00" | "4.00" | "100",
                  }))
                }
                className="w-24 rounded-xl border border-neutral-200 bg-neutral-50 px-2 py-2 text-xs font-bold outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
              >
                <option value="5.00">/ 5.00</option>
                <option value="4.00">/ 4.00</option>
                <option value="100">/ 100</option>
              </select>
            </div>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Preferred Degree Level
            </span>
            <select
              value={profile.preferredDegreeLevel}
              onChange={(e) =>
                setProfile((p) => ({ ...p, preferredDegreeLevel: e.target.value }))
              }
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <option value="">Select degree level</option>
              {DEGREE_LEVEL_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Funding Preference
            </span>
            <select
              value={profile.preferredFunding}
              onChange={(e) =>
                setProfile((p) => ({ ...p, preferredFunding: e.target.value }))
              }
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <option value="">Select preference</option>
              {FUNDING_PREFERENCE_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Academic Achievements (real awards, dean&apos;s list, publications, prizes)
            </span>
            <textarea
              rows={2}
              value={profile.academicAchievements}
              onChange={(e) =>
                setProfile((p) => ({ ...p, academicAchievements: e.target.value }))
              }
              placeholder="List only real achievements — Jomvera AI will never invent stories or grades."
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Skills &amp; Extracurricular Activities
            </span>
            <textarea
              rows={2}
              value={profile.skillsExtracurriculars}
              onChange={(e) =>
                setProfile((p) => ({ ...p, skillsExtracurriculars: e.target.value }))
              }
              placeholder="e.g. Python, GIS, campus tech lead, volunteering, debate society"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
          <label className="block sm:col-span-2 lg:col-span-3">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Career Interests &amp; Goals
            </span>
            <input
              type="text"
              value={profile.careerInterests}
              onChange={(e) =>
                setProfile((p) => ({ ...p, careerInterests: e.target.value }))
              }
              placeholder="e.g. Renewable energy, AI engineering, sustainable urban development"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
        </div>

        <div className="mt-4">
          <span className="mb-2 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
            Preferred Study Destinations
          </span>
          <div className="flex flex-wrap gap-1.5">
            {STUDY_DESTINATION_OPTIONS.map((dest) => {
              const active = profile.preferredDestinations.includes(dest);
              return (
                <button
                  key={dest}
                  type="button"
                  onClick={() => toggleDestination(dest)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border-neutral-950 bg-neutral-950 text-[#FCBC0C]"
                      : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
                  }`}
                >
                  {dest}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Optional Secondary / Undergraduate Entry Details (Skippable for Graduates) */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-neutral-950 dark:text-white">
              Secondary &amp; Undergraduate Entry Details
            </h3>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              Helpful for SS3 leavers &amp; Nigerian undergraduate scholarships (e.g. NDDC, state bursaries, freshers awards). <strong>Completely optional — skip if you are already a graduate.</strong>
            </p>
          </div>
          <span className="rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            Optional
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Current Stage
            </span>
            <select
              value={profile.studentStage}
              onChange={(e) =>
                setProfile((p) => ({ ...p, studentStage: e.target.value }))
              }
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              {STUDENT_STAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Secondary School Attended (optional)
            </span>
            <input
              type="text"
              value={profile.secondarySchool}
              onChange={(e) =>
                setProfile((p) => ({ ...p, secondarySchool: e.target.value }))
              }
              placeholder="e.g. Federal Government College, Akure"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              SS3 Graduation Year (optional)
            </span>
            <input
              type="number"
              min={1990}
              max={2045}
              value={profile.ss3GraduationYear ?? ""}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  ss3GraduationYear: e.target.value ? Number(e.target.value) : null,
                }))
              }
              placeholder="e.g. 2024"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              O&apos;Level Exam Type (optional)
            </span>
            <select
              value={profile.olevelExamType}
              onChange={(e) =>
                setProfile((p) => ({ ...p, olevelExamType: e.target.value }))
              }
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              <option value="">Select exam (optional)</option>
              {OLEVEL_EXAM_OPTIONS.filter(Boolean).map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              JAMB / UTME Score (optional)
            </span>
            <input
              type="text"
              value={profile.utmeScore}
              onChange={(e) =>
                setProfile((p) => ({ ...p, utmeScore: e.target.value }))
              }
              placeholder="e.g. 298 / 400"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              State of Origin / LGA (optional)
            </span>
            <input
              type="text"
              value={profile.stateOfOrigin}
              onChange={(e) =>
                setProfile((p) => ({ ...p, stateOfOrigin: e.target.value }))
              }
              placeholder="e.g. Ondo State, Akure South"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              WAEC / NECO Results Summary (optional)
            </span>
            <textarea
              rows={2}
              value={profile.olevelResults}
              onChange={(e) =>
                setProfile((p) => ({ ...p, olevelResults: e.target.value }))
              }
              placeholder="e.g. Maths: A1, English: B2, Physics: B3, Chemistry: A1, Biology: B2, Further Maths: B2..."
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
        </div>
      </div>

      {/* Optional English Proficiency Test Section */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-neutral-950 dark:text-white">
              English Proficiency Test Score
            </h3>
            <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
              Add IELTS, TOEFL iBT, Duolingo (DET), PTE Academic, Cambridge, or MOI waiver so Jomvera AI checks your international scholarship eligibility accurately.
            </p>
          </div>
          <span className="rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-neutral-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
            Optional
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Test Type
            </span>
            <select
              value={profile.englishTestType}
              onChange={(e) =>
                setProfile((p) => ({ ...p, englishTestType: e.target.value }))
              }
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            >
              {ENGLISH_TEST_OPTIONS.map((opt) => (
                <option key={opt.value || "none"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Overall Score / Band
            </span>
            <input
              type="text"
              value={profile.englishTestScore}
              onChange={(e) =>
                setProfile((p) => ({ ...p, englishTestScore: e.target.value }))
              }
              placeholder={
                ENGLISH_TEST_OPTIONS.find((o) => o.value === profile.englishTestType)
                  ?.placeholder || "e.g. 7.5"
              }
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-neutral-700 dark:text-neutral-300">
              Test Date / Year (optional)
            </span>
            <input
              type="text"
              value={profile.englishTestDate}
              onChange={(e) =>
                setProfile((p) => ({ ...p, englishTestDate: e.target.value }))
              }
              placeholder="e.g. Aug 2026"
              className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs outline-none focus:border-[#FCBC0C] dark:border-neutral-700 dark:bg-neutral-900 dark:text-white"
            />
          </label>
        </div>
      </div>

      {/* Notification Preferences */}
      <div className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xs dark:border-neutral-800 dark:bg-[#141418]">
        <h3 className="flex items-center gap-2 text-sm font-black text-neutral-950 dark:text-white">
          <BellRing className="h-4 w-4 text-[#E5A00D]" />
          <span>Deadline Reminders &amp; Auto-Hunt Alerts</span>
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {[
            { key: "deadline7d", label: "7 days before deadline" },
            { key: "deadline48h", label: "48 hours before deadline" },
            { key: "deadline24h", label: "24 hours before deadline" },
            { key: "autoHuntEnabled", label: "Proactive Auto-Hunt matches" },
            { key: "pushEnabled", label: "Browser / mobile push alerts" },
            { key: "emailEnabled", label: "Email notifications" },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-neutral-200/80 bg-neutral-50 px-3 py-2 font-semibold text-neutral-800 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
            >
              <input
                type="checkbox"
                checked={Boolean(prefs[item.key as keyof typeof prefs])}
                onChange={(e) =>
                  setPrefs((prev) => ({
                    ...prev,
                    [item.key]: e.target.checked,
                  }))
                }
                className="accent-[#E5A00D]"
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-800">
          {error}
        </p>
      )}
      {feedback && (
        <p className="flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </p>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-neutral-950 px-6 py-2.5 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          <span>{saving ? "Saving..." : "Save Profile & Preferences"}</span>
        </button>
      </div>
    </form>
  );
}
