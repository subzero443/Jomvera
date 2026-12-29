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
  // Optional secondary / undergraduate entry details (graduates can skip)
  studentStage: string;
  secondarySchool: string;
  ss3GraduationYear: number | null;
  olevelExamType: string;
  olevelResults: string;
  utmeScore: string;
  stateOfOrigin: string;
  // Optional English proficiency test details (for international awards)
  englishTestType: string;
  englishTestScore: string;
  englishTestDate: string;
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
  studentStage: "",
  secondarySchool: "",
  ss3GraduationYear: null,
  olevelExamType: "",
  olevelResults: "",
  utmeScore: "",
  stateOfOrigin: "",
  englishTestType: "",
  englishTestScore: "",
  englishTestDate: "",
  completionPct: 0,
};

export const STUDENT_STAGE_OPTIONS = [
  { value: "", label: "Select stage (optional)" },
  { value: "secondary_ss3", label: "Secondary / SS3 Student (Pre-Uni)" },
  { value: "undergraduate", label: "Undergraduate Student" },
  { value: "graduate_nysc", label: "Graduate / NYSC" },
  { value: "postgraduate", label: "Postgraduate (Masters / PhD)" },
] as const;

export const OLEVEL_EXAM_OPTIONS = [
  "",
  "WAEC",
  "NECO",
  "WAEC + NECO",
  "GCE",
  "IGCSE",
  "Other",
] as const;

export const ENGLISH_TEST_OPTIONS = [
  { value: "", label: "Select test (optional)", placeholder: "e.g. 7.5" },
  { value: "IELTS", label: "IELTS Academic / General", placeholder: "e.g. 7.5 (out of 9.0)" },
  { value: "TOEFL iBT", label: "TOEFL iBT", placeholder: "e.g. 102 (out of 120)" },
  { value: "Duolingo English Test", label: "Duolingo English Test (DET)", placeholder: "e.g. 125 (out of 160)" },
  { value: "PTE Academic", label: "PTE Academic", placeholder: "e.g. 68 (out of 90)" },
  { value: "Cambridge English", label: "Cambridge (C1 / C2)", placeholder: "e.g. 185 (C1 Advanced)" },
  { value: "MOI / Exempt", label: "Medium of Instruction (MOI) / Exempt", placeholder: "e.g. Degree taught in English" },
  { value: "Other", label: "Other English Test", placeholder: "e.g. Test name & score" },
] as const;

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
    studentStage: String(row.student_stage || ""),
    secondarySchool: String(row.secondary_school || ""),
    ss3GraduationYear:
      typeof row.ss3_graduation_year === "number"
        ? row.ss3_graduation_year
        : null,
    olevelExamType: String(row.olevel_exam_type || ""),
    olevelResults: String(row.olevel_results || ""),
    utmeScore: String(row.utme_score || ""),
    stateOfOrigin: String(row.state_of_origin || ""),
    englishTestType: String(row.english_test_type || ""),
    englishTestScore: String(row.english_test_score || ""),
    englishTestDate: String(row.english_test_date || ""),
    completionPct:
      typeof row.completion_pct === "number" ? row.completion_pct : 0,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
  profile.completionPct = calculateProfileCompletion(profile);
  return profile;
}
