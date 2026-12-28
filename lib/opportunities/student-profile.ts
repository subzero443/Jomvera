import type { StudentAiProfile } from "@/lib/opportunities/ai-matcher";

export interface FullStudentProfile {
  fullName: string;
  country: string;
  nationality: string;
  institution: string;
  course: string;
  academicLevel: string;
  cgpa: string;
  cgpaScale: "5.00" | "4.00" | "100";
  graduationYear: number | null;
  academicAchievements: string;
  skillsExtracurriculars: string;
  careerInterests: string;
  preferredDestinations: string[];
  preferredFunding: string;
  preferredDegreeLevel: string;
  completionPct: number;
  updatedAt?: string;
}

export const EMPTY_FULL_STUDENT_PROFILE: FullStudentProfile = {
  fullName: "",
  country: "",
  nationality: "",
  institution: "",
  course: "",
  academicLevel: "",
  cgpa: "",
  cgpaScale: "5.00",
  graduationYear: null,
  academicAchievements: "",
  skillsExtracurriculars: "",
  careerInterests: "",
  preferredDestinations: [],
  preferredFunding: "",
  preferredDegreeLevel: "",
  completionPct: 0,
};

export const DEGREE_LEVEL_OPTIONS = [
  "Undergraduate",
  "Postgraduate Diploma",
  "Masters (MSc / MA / MBA)",
  "Doctoral (PhD)",
  "Fellowship / Bootcamp",
  "Internship / Graduate Role",
] as const;

export const STUDY_DESTINATION_OPTIONS = [
  "Nigeria",
  "United Kingdom",
  "United States",
  "Canada",
  "Germany",
  "Europe (Erasmus+)",
  "Australia",
  "Japan",
  "China",
  "South Africa",
  "Rwanda / Africa",
  "Remote / Global",
] as const;

export function calculateProfileCompletion(
  p: Partial<FullStudentProfile>
): number {
  const checks: boolean[] = [
    Boolean(p.fullName?.trim()),
    Boolean(p.country?.trim() || p.nationality?.trim()),
    Boolean(p.institution?.trim()),
    Boolean(p.course?.trim()),
    Boolean(p.academicLevel?.trim()),
    Boolean(p.cgpa?.trim()),
    Boolean(p.graduationYear),
    Boolean(p.academicAchievements?.trim()),
    Boolean(p.skillsExtracurriculars?.trim()),
    Boolean(p.careerInterests?.trim()),
    Boolean(p.preferredDestinations && p.preferredDestinations.length > 0),
    Boolean(p.preferredFunding?.trim()),
    Boolean(p.preferredDegreeLevel?.trim()),
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}

export function toBasicStudentAiProfile(
  p: FullStudentProfile
): StudentAiProfile {
  return {
    country: p.country || p.nationality || "",
    institution: p.institution || "",
    academicLevel: p.academicLevel || "",
    course: p.course || "",
    cgpa: p.cgpa || "",
    cgpaScale: p.cgpaScale === "4.00" ? "4.00" : "5.00",
    interests: [p.careerInterests, p.skillsExtracurriculars]
      .filter(Boolean)
      .join(" | "),
    preferredFunding: p.preferredFunding || "",
  };
}

export function mapDbRowToFullProfile(
  row: Record<string, unknown>
): FullStudentProfile {
  const profile: FullStudentProfile = {
    fullName: String(row.full_name || ""),
    country: String(row.country || ""),
    nationality: String(row.nationality || ""),
    institution: String(row.institution || ""),
    course: String(row.course || ""),
    academicLevel: String(row.academic_level || ""),
    cgpa: String(row.cgpa || ""),
    cgpaScale:
      row.cgpa_scale === "4.00"
        ? "4.00"
        : row.cgpa_scale === "100"
          ? "100"
          : "5.00",
    graduationYear:
      typeof row.graduation_year === "number" ? row.graduation_year : null,
    academicAchievements: String(row.academic_achievements || ""),
    skillsExtracurriculars: String(row.skills_extracurriculars || ""),
    careerInterests: String(row.career_interests || ""),
    preferredDestinations: Array.isArray(row.preferred_destinations)
      ? row.preferred_destinations.map(String).filter(Boolean)
      : [],
    preferredFunding: String(row.preferred_funding || ""),
    preferredDegreeLevel: String(row.preferred_degree_level || ""),
    completionPct:
      typeof row.completion_pct === "number" ? row.completion_pct : 0,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
  profile.completionPct = calculateProfileCompletion(profile);
  return profile;
}
