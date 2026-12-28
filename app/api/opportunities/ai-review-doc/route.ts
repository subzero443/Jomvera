import { NextRequest, NextResponse } from "next/server";
import type { StudentAiProfile } from "@/lib/opportunities/ai-matcher";
import {
  reviewStudentDocumentWithGemini,
  type DocumentReviewResult,
} from "@/lib/opportunities/gemini-client";
import { logAiDemandEvent } from "@/lib/opportunities/ai-analytics";
import { enforceAiRateLimit } from "@/lib/opportunities/rate-limit";
import { createClient } from "@/lib/supabase/server";

const NO_STORE_HEADERS = { "Cache-Control": "no-store" };
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4MB cap for CV/statement PDFs

function sanitize(value: unknown, maxLen: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLen) : "";
}

function buildFallbackReview(
  docType: "cv" | "statement",
  text: string,
  profile: StudentAiProfile
): DocumentReviewResult {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const hasMetrics = /\d+%|\$\d+|₦\d+|\b\d+\s*(students|users|projects|awards|hours|people)/i.test(
    text
  );
  const hasCgpa = Boolean(
    profile.cgpa || /\bcgpa\b|\bgpa\b|first class|second class/i.test(text)
  );
  const hasLeadership = /led|founded|coordinated|president|volunteer|mentor|organized|built/i.test(
    text
  );

  let score = 62;
  if (words >= 120) score += 8;
  if (words >= 250) score += 6;
  if (hasMetrics) score += 10;
  if (hasCgpa) score += 6;
  if (hasLeadership) score += 6;
  score = Math.min(92, score);

  return {
    overallScore: score,
    summary: `Your ${docType === "cv" ? "CV" : "personal statement"} (${words || "uploaded"} words) shows a solid base for ${profile.course || "scholarship"} applications. Sharpening measurable results and tailoring your story to the sponsor's mission will push it into top-tier range.`,
    strengths: [
      hasCgpa
        ? "Academic standing is clearly reflected — keep it prominent near the top."
        : "Clear baseline structure — add your exact CGPA/honours near the header.",
      hasLeadership
        ? "Action/leadership vocabulary is present, which scholarship panels prioritize."
        : "Good foundation; add concrete leadership, research, or project roles.",
      hasMetrics
        ? "Quantified results help reviewers remember your real-world impact."
        : "Ready to strengthen with concrete numbers (users reached, grades, rankings, awards).",
    ],
    improvements: [
      "Open every CV bullet with a strong action verb followed by the measurable outcome.",
      `Link your ${profile.course || "academic"} coursework directly to a real problem in ${profile.country || "Nigeria"}.`,
      "Cut filler phrases ('hardworking team player') and replace with verifiable proof of work.",
      "Mirror 3–4 keywords directly from the target scholarship's official mission statement.",
    ],
    keywordGaps: [
      "Measurable Impact",
      "Leadership & Service",
      "Community Outcomes",
      profile.interests.split(",")[0]?.trim() || "Innovation",
    ],
    rewrittenSample:
      docType === "cv"
        ? `• Spearheaded a student-led ${profile.course || "campus"} project at ${profile.institution || "university"}, delivering measurable results for 100+ peers.\n• Maintained ${profile.cgpa ? `${profile.cgpa}/${profile.cgpaScale}` : "strong"} academic standing while mentoring junior students in ${profile.interests.split(",")[0]?.trim() || "core subjects"}.\n• Recognized for combining technical problem-solving with community-focused execution.`
        : `Growing up and studying ${profile.course || "my discipline"} at ${profile.institution || "my university"}, I saw firsthand how targeted innovation can solve urgent local challenges. Maintaining a ${profile.cgpa ? `${profile.cgpa}/${profile.cgpaScale}` : "strong"} academic record while pursuing ${profile.interests || "impactful campus work"} prepared me to turn this scholarship into measurable value for my community.`,
    poweredBy: "builtin",
  };
}

export async function POST(request: NextRequest) {
  try {
    let userId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id || null;
    } catch {
      userId = null;
    }
    const limited = await enforceAiRateLimit({
      request,
      routeKey: "ai-review-doc",
      userId,
      maxHits: userId ? 12 : 4,
      windowSeconds: 60,
    });
    if (limited) return limited;

    const contentType = request.headers.get("content-type") || "";
    let docType: "cv" | "statement" = "cv";
    let text = "";
    let pdfBase64: string | undefined;
    let fileMimeType: string | undefined;
    let targetOpportunity = "";
    let profile: StudentAiProfile = {
      country: "Nigeria",
      institution: "",
      academicLevel: "300 level",
      course: "",
      cgpa: "",
      cgpaScale: "5.00",
      interests: "",
      preferredFunding: "Fully funded scholarships and grants",
    };

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      docType = formData.get("docType") === "statement" ? "statement" : "cv";
      text = sanitize(formData.get("text"), 12000);
      targetOpportunity = sanitize(formData.get("targetOpportunity"), 180);

      const profileRaw = sanitize(formData.get("profile"), 2000);
      if (profileRaw) {
        try {
          const parsed = JSON.parse(profileRaw) as Record<string, unknown>;
          profile = {
            country: sanitize(parsed.country, 80) || "Nigeria",
            institution: sanitize(parsed.institution, 160),
            academicLevel: sanitize(parsed.academicLevel, 60) || "300 level",
            course: sanitize(parsed.course, 140),
            cgpa: sanitize(parsed.cgpa, 12),
            cgpaScale: parsed.cgpaScale === "4.00" ? "4.00" : "5.00",
            interests: sanitize(parsed.interests, 320),
            preferredFunding:
              sanitize(parsed.preferredFunding, 140) ||
              "Fully funded scholarships and grants",
          };
        } catch {
          // Keep default profile
        }
      }

      const file = formData.get("file");
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_UPLOAD_BYTES) {
          return NextResponse.json(
            { error: "Please upload a file smaller than 4 MB." },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        const mime = (file.type || "").toLowerCase();
        const name = (file.name || "").toLowerCase();
        const buf = Buffer.from(await file.arrayBuffer());

        if (mime === "application/pdf" || name.endsWith(".pdf")) {
          pdfBase64 = buf.toString("base64");
          fileMimeType = "application/pdf";
        } else if (
          mime === "image/png" ||
          mime === "image/jpeg" ||
          mime === "image/webp" ||
          /\.(png|jpe?g|webp)$/i.test(name)
        ) {
          pdfBase64 = buf.toString("base64");
          fileMimeType =
            mime === "image/png" || name.endsWith(".png")
              ? "image/png"
              : mime === "image/webp" || name.endsWith(".webp")
                ? "image/webp"
                : "image/jpeg";
        } else if (
          mime.startsWith("text/") ||
          name.endsWith(".txt") ||
          name.endsWith(".md")
        ) {
          text = `${text}\n${buf.toString("utf8")}`.trim().slice(0, 12000);
        } else {
          return NextResponse.json(
            {
              error:
                "Upload a PDF, image (PNG/JPG/WEBP), TXT, or Markdown file — or paste your text directly.",
            },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
      }
    } else {
      const body = (await request.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (!body) {
        return NextResponse.json(
          { error: "Please paste your CV or personal statement text." },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      docType = body.docType === "statement" ? "statement" : "cv";
      text = sanitize(body.text, 12000);
      targetOpportunity = sanitize(body.targetOpportunity, 180);
      const p = (body.profile || {}) as Record<string, unknown>;
      profile = {
        country: sanitize(p.country, 80) || "Nigeria",
        institution: sanitize(p.institution, 160),
        academicLevel: sanitize(p.academicLevel, 60) || "300 level",
        course: sanitize(p.course, 140),
        cgpa: sanitize(p.cgpa, 12),
        cgpaScale: p.cgpaScale === "4.00" ? "4.00" : "5.00",
        interests: sanitize(p.interests, 320),
        preferredFunding:
          sanitize(p.preferredFunding, 140) ||
          "Fully funded scholarships and grants",
      };
    }

    if (!pdfBase64 && text.length < 40) {
      return NextResponse.json(
        {
          error:
            "Please paste at least 40 characters of your CV or statement (or attach a PDF/TXT file).",
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    void logAiDemandEvent({
      eventType: "review",
      topic: `${docType === "cv" ? "CV Review" : "Statement Review"}${targetOpportunity ? ` · ${targetOpportunity}` : ""}`,
      course: profile.course,
      country: profile.country,
      academicLevel: profile.academicLevel,
      cgpa: profile.cgpa,
      cgpaScale: profile.cgpaScale,
    });

    const geminiReview = await reviewStudentDocumentWithGemini({
      docType,
      text: text || undefined,
      pdfBase64,
      fileMimeType,
      targetOpportunity: targetOpportunity || undefined,
      profile,
    });

    const review =
      geminiReview || buildFallbackReview(docType, text, profile);

    return NextResponse.json(
      { ok: true, docType, review },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to review document right now.",
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
