import { createAdminClient } from "@/lib/supabase/admin";

export type AiDemandEventType =
  | "match"
  | "assistant"
  | "review"
  | "draft"
  | "share";

export function bucketCgpaTier(
  cgpaRaw?: string | null,
  scaleRaw?: string | null
): string {
  const value = Number.parseFloat((cgpaRaw || "").trim());
  if (!Number.isFinite(value) || value <= 0) return "Not specified";
  const scale = scaleRaw === "4.00" ? 4.0 : 5.0;
  const normalized5 = (value / scale) * 5.0;
  if (normalized5 >= 4.5) return "First Class (4.5-5.0)";
  if (normalized5 >= 3.5) return "Second Class Upper (3.5-4.49)";
  if (normalized5 >= 2.5) return "Second Class Lower (2.5-3.49)";
  return "Below 2.5";
}

function cleanShort(value: string | null | undefined, maxLen: number): string {
  return (value || "").replace(/\s+/g, " ").trim().slice(0, maxLen);
}

/**
 * Logs strictly anonymous aggregate AI usage insights for B2B demand reporting.
 * Never stores user IDs, names, emails, or CV/essay text. Fails silently.
 */
export async function logAiDemandEvent(params: {
  eventType: AiDemandEventType;
  topic?: string | null;
  course?: string | null;
  country?: string | null;
  academicLevel?: string | null;
  cgpa?: string | null;
  cgpaScale?: string | null;
  providerDomain?: string | null;
}): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("ai_demand_events").insert({
      event_type: params.eventType,
      topic: cleanShort(params.topic, 120),
      course: cleanShort(params.course, 100),
      country: cleanShort(params.country, 60) || "Nigeria",
      academic_level: cleanShort(params.academicLevel, 40),
      cgpa_tier: bucketCgpaTier(params.cgpa, params.cgpaScale),
      provider_domain: cleanShort(params.providerDomain, 80).toLowerCase(),
    });
  } catch {
    // Non-fatal analytics write
  }
}
