import { z } from "zod";

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_DOC_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/markdown",
]);

export const studentProfileSchema = z.object({
  fullName: z.string().trim().max(120).optional().default(""),
  country: z.string().trim().max(80).optional().default(""),
  nationality: z.string().trim().max(80).optional().default(""),
  institution: z.string().trim().max(160).optional().default(""),
  course: z.string().trim().max(140).optional().default(""),
  academicLevel: z.string().trim().max(60).optional().default(""),
  cgpa: z
    .string()
    .trim()
    .max(12)
    .optional()
    .default("")
    .refine(
      (v) => v === "" || (/^\d{1,3}(\.\d{1,2})?$/.test(v) && Number(v) >= 0 && Number(v) <= 100),
      "Enter a valid numeric CGPA."
    ),
  cgpaScale: z.enum(["5.00", "4.00", "100"]).optional().default("5.00"),
  graduationYear: z
    .union([z.number().int().min(1990).max(2045), z.string().trim(), z.null()])
    .optional()
    .transform((v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number.parseInt(v, 10);
      return Number.isInteger(n) && n >= 1990 && n <= 2045 ? n : null;
    }),
  academicAchievements: z.string().trim().max(1200).optional().default(""),
  skillsExtracurriculars: z.string().trim().max(1200).optional().default(""),
  careerInterests: z.string().trim().max(500).optional().default(""),
  preferredDestinations: z
    .union([z.array(z.string().trim().max(60)).max(15), z.string().max(400)])
    .optional()
    .transform((v) => {
      if (Array.isArray(v)) return v.filter(Boolean);
      if (typeof v === "string") {
        return v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 15);
      }
      return [];
    }),
  preferredFunding: z.string().trim().max(140).optional().default(""),
  preferredDegreeLevel: z.string().trim().max(80).optional().default(""),
  // Optional secondary / undergraduate entry fields (graduates can skip)
  studentStage: z.string().trim().max(40).optional().default(""),
  secondarySchool: z.string().trim().max(160).optional().default(""),
  ss3GraduationYear: z
    .union([z.number().int().min(1990).max(2045), z.string().trim(), z.null()])
    .optional()
    .transform((v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number.parseInt(v, 10);
      return Number.isInteger(n) && n >= 1990 && n <= 2045 ? n : null;
    }),
  olevelExamType: z.string().trim().max(40).optional().default(""),
  olevelResults: z.string().trim().max(600).optional().default(""),
  utmeScore: z.string().trim().max(40).optional().default(""),
  stateOfOrigin: z.string().trim().max(80).optional().default(""),
  // Optional English proficiency test fields
  englishTestType: z.string().trim().max(60).optional().default(""),
  englishTestScore: z.string().trim().max(60).optional().default(""),
  englishTestDate: z.string().trim().max(30).optional().default(""),
});

export const applicationUpsertSchema = z.object({
  opportunityId: z.string().trim().min(1).max(160),
  opportunityDbId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  sponsor: z.string().trim().max(140).optional().default(""),
  status: z.enum([
    "saved",
    "in_progress",
    "ready_to_submit",
    "submitted",
    "interview",
    "awarded",
    "rejected",
    "withdrawn",
  ]),
  progressPct: z.number().int().min(0).max(100).optional(),
  checklistState: z
    .array(
      z.object({
        id: z.string().trim().max(80),
        label: z.string().trim().max(180),
        done: z.boolean(),
        required: z.boolean().optional(),
      })
    )
    .max(30)
    .optional(),
  interviewNotes: z.string().trim().max(4000).optional(),
  userNotes: z.string().trim().max(3000).optional(),
  sourceUrl: z.string().trim().max(400).nullable().optional(),
  deadline: z.string().trim().max(120).optional().default(""),
  deadlineAt: z.string().trim().nullable().optional(),
});

export const scholarshipReportSchema = z.object({
  opportunityId: z.string().trim().min(1).max(160),
  opportunityDbId: z.string().uuid().nullable().optional(),
  reason: z.enum([
    "expired",
    "broken_link",
    "wrong_eligibility",
    "wrong_deadline",
    "scam_or_fake",
    "duplicate",
    "other",
  ]),
  details: z.string().trim().max(1000).optional().default(""),
});

export const adminScholarshipSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(4).max(200),
  shortTitle: z.string().trim().max(80).optional().default(""),
  sponsor: z.string().trim().min(2).max(140),
  pillar: z.enum(["education", "careers", "earnings"]).default("education"),
  category: z.string().trim().min(2).max(60).default("Scholarship"),
  emoji: z.string().trim().max(10).optional().default("🎓"),
  summary: z.string().trim().min(10).max(1500),
  reward: z.string().trim().min(2).max(160),
  fundingType: z
    .enum([
      "fully_funded",
      "partially_funded",
      "grant",
      "paid_internship",
      "prize",
      "unknown",
    ])
    .optional()
    .default("unknown"),
  degreeLevels: z.array(z.string().trim().max(40)).max(8).optional().default([]),
  eligibleCountries: z.array(z.string().trim().max(60)).max(25).optional().default([]),
  studyDestinations: z.array(z.string().trim().max(60)).max(15).optional().default([]),
  location: z.string().trim().min(2).max(160),
  deadline: z.string().trim().max(120).optional().default("Check official portal"),
  deadlineAt: z.string().trim().nullable().optional(),
  externalUrl: z.string().trim().url().max(400),
  sourceName: z.string().trim().max(140).optional().default(""),
  verifiedSource: z.boolean().optional().default(true),
  minCgpa5: z.number().min(0).max(5).nullable().optional(),
  highlights: z.array(z.string().trim().max(240)).max(10).optional().default([]),
  eligibility: z.array(z.string().trim().max(240)).max(12).optional().default([]),
  tags: z.array(z.string().trim().max(40)).max(10).optional().default([]),
  featured: z.boolean().optional().default(false),
  status: z.enum(["open", "closed", "draft"]).optional().default("open"),
  requiredDocuments: z
    .array(
      z.object({
        docType: z.string().trim().max(40).default("other"),
        label: z.string().trim().min(2).max(180),
        required: z.boolean().default(true),
        guidance: z.string().trim().max(300).optional().default(""),
      })
    )
    .max(15)
    .optional(),
});

export const notificationPrefsSchema = z.object({
  deadline7d: z.boolean().optional(),
  deadline48h: z.boolean().optional(),
  deadline24h: z.boolean().optional(),
  autoHuntEnabled: z.boolean().optional(),
  autoHuntMinScore: z.number().int().min(50).max(95).optional(),
  pushEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
});

/**
 * Verifies uploaded file magic bytes match claimed MIME type so renamed
 * executables/scripts cannot be uploaded to student-documents storage.
 */
export function validateUploadedFileBytes(params: {
  buffer: Buffer;
  claimedMime: string;
  fileName: string;
}): { ok: true; resolvedMime: string; safeName: string } | { ok: false; error: string } {
  const { buffer, claimedMime, fileName } = params;
  if (buffer.length === 0) {
    return { ok: false, error: "The uploaded file is empty." };
  }
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    return { ok: false, error: "Please upload a file smaller than 5 MB." };
  }

  const safeName = fileName
    .replace(/[^A-Za-z0-9._ -]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120) || "document";
  const lower = safeName.toLowerCase();
  const mime = claimedMime.toLowerCase().split(";")[0].trim();

  // Magic byte checks
  const isPdf =
    buffer.length >= 4 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46; // %PDF
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";

  if (mime === "application/pdf" || lower.endsWith(".pdf")) {
    if (!isPdf) return { ok: false, error: "Invalid PDF file signature." };
    return { ok: true, resolvedMime: "application/pdf", safeName };
  }
  if (mime === "image/png" || lower.endsWith(".png")) {
    if (!isPng) return { ok: false, error: "Invalid PNG image signature." };
    return { ok: true, resolvedMime: "image/png", safeName };
  }
  if (mime === "image/jpeg" || lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    if (!isJpeg) return { ok: false, error: "Invalid JPEG image signature." };
    return { ok: true, resolvedMime: "image/jpeg", safeName };
  }
  if (mime === "image/webp" || lower.endsWith(".webp")) {
    if (!isWebp) return { ok: false, error: "Invalid WEBP image signature." };
    return { ok: true, resolvedMime: "image/webp", safeName };
  }
  if (mime === "text/plain" || mime === "text/markdown" || lower.endsWith(".txt") || lower.endsWith(".md")) {
    return { ok: true, resolvedMime: "text/plain", safeName };
  }

  return {
    ok: false,
    error: "Only PDF, PNG, JPG, WEBP, TXT, or MD documents are supported.",
  };
}

export function normalizeOfficialUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !parsed.hostname.includes(".")
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
