"use client";

import jsPDF from "jspdf";
import type {
  AiOpportunityMatch,
  StudentAiProfile,
} from "@/lib/opportunities/ai-matcher";

interface LoadedNunitoFonts {
  regular: string;
  bold: string;
  extraBold: string;
}

let cachedNunitoFontsPromise: Promise<LoadedNunitoFonts | null> | null = null;

async function fetchFontBase64(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to fetch font: ${path}`);
  const buffer = await res.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

async function loadNunitoFonts(): Promise<LoadedNunitoFonts | null> {
  if (!cachedNunitoFontsPromise) {
    cachedNunitoFontsPromise = Promise.all([
      fetchFontBase64("/fonts/Nunito-Regular.ttf"),
      fetchFontBase64("/fonts/Nunito-Bold.ttf"),
      fetchFontBase64("/fonts/Nunito-ExtraBold.ttf"),
    ])
      .then(([regular, bold, extraBold]) => ({ regular, bold, extraBold }))
      .catch(() => null);
  }
  return cachedNunitoFontsPromise;
}

function safePdfText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "-";
  const text = String(value)
    .replace(/\u20A6/g, "NGN ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text || "-";
}

/**
 * Generates a white-theme printable Jomvera AI Application Checklist PDF
 * styled to match the official Campus Ambassador & Partner Agreement PDFs.
 */
export async function exportOpportunityChecklistPdf(
  match: AiOpportunityMatch,
  profile: StudentAiProfile
): Promise<void> {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const fonts = await loadNunitoFonts();
  let bodyFont = "helvetica";
  let logoFont = "helvetica";

  if (fonts) {
    doc.addFileToVFS("Nunito-Regular.ttf", fonts.regular);
    doc.addFont("Nunito-Regular.ttf", "Nunito", "normal");

    doc.addFileToVFS("Nunito-Bold.ttf", fonts.bold);
    doc.addFont("Nunito-Bold.ttf", "Nunito", "bold");

    doc.addFileToVFS("Nunito-ExtraBold.ttf", fonts.extraBold);
    doc.addFont("Nunito-ExtraBold.ttf", "NunitoExtraBold", "bold");

    bodyFont = "Nunito";
    logoFont = "NunitoExtraBold";
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 52;
  const contentWidth = pageWidth - marginX * 2;
  const opp = match.opportunity;

  // White background + gold top rule
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  doc.setFillColor(252, 188, 12);
  doc.rect(0, 0, pageWidth, 8, "F");

  // Wordmark
  const logoY = 58;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(26);
  doc.setTextColor(229, 160, 13);
  doc.text("Jom", marginX, logoY);
  const jomWidth = doc.getTextWidth("Jom");
  doc.setTextColor(9, 9, 11);
  doc.text("vera.", marginX + jomWidth, logoY);

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 100, 100);
  doc.text("jomvera.com · Jomvera AI", marginX, logoY + 16);

  // Upper-right label
  const today = new Date().toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  doc.setFont(bodyFont, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(9, 9, 11);
  doc.text("APPLICATION CHECKLIST", pageWidth - marginX, logoY - 4, {
    align: "right",
  });
  doc.setFont(bodyFont, "normal");
  doc.setTextColor(100, 100, 100);
  doc.text(`Generated: ${today}`, pageWidth - marginX, logoY + 13, {
    align: "right",
  });

  doc.setDrawColor(229, 229, 229);
  doc.setLineWidth(1);
  doc.line(marginX, 94, pageWidth - marginX, 94);

  // Title + Match badge
  let cursorY = 128;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(16);
  doc.setTextColor(9, 9, 11);
  const titleLines = doc.splitTextToSize(
    safePdfText(opp.title),
    contentWidth - 88
  ) as string[];
  doc.text(titleLines.slice(0, 2), marginX, cursorY);

  doc.setFillColor(252, 188, 12);
  doc.roundedRect(pageWidth - marginX - 78, cursorY - 16, 78, 24, 12, 12, "F");
  doc.setFont(bodyFont, "bold");
  doc.setFontSize(10);
  doc.setTextColor(9, 9, 11);
  doc.text(`${match.matchScore}% Match`, pageWidth - marginX - 39, cursorY, {
    align: "center",
  });

  cursorY += Math.min(2, titleLines.length) * 19 + 4;
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  doc.text(
    safePdfText(`${opp.sponsor} · ${opp.location} · ${opp.deadline}`),
    marginX,
    cursorY
  );
  cursorY += 16;

  // Snapshot box
  doc.setFillColor(250, 250, 248);
  doc.setDrawColor(232, 232, 228);
  doc.roundedRect(marginX, cursorY, contentWidth, 68, 8, 8, "FD");
  doc.setFont(bodyFont, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(115, 115, 115);
  doc.text("YOUR PROFILE & AWARD SNAPSHOT", marginX + 14, cursorY + 18);

  doc.setFontSize(9.5);
  doc.setTextColor(9, 9, 11);
  doc.setFont(bodyFont, "normal");
  doc.text(
    safePdfText(
      `Student: ${profile.academicLevel} · ${profile.course || "General"} · ${profile.institution || profile.country} · CGPA ${profile.cgpa || "N/A"}/${profile.cgpaScale}`
    ),
    marginX + 14,
    cursorY + 36
  );
  doc.text(
    safePdfText(`Funding / Reward: ${opp.reward}`),
    marginX + 14,
    cursorY + 53
  );
  cursorY += 86;

  // Eligibility explanation
  doc.setFont(bodyFont, "bold");
  doc.setFontSize(11);
  doc.setTextColor(9, 9, 11);
  doc.text("Why You Match", marginX, cursorY);
  cursorY += 15;

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9.8);
  doc.setTextColor(40, 40, 44);
  const expLines = doc.splitTextToSize(
    safePdfText(match.eligibilityExplanation),
    contentWidth
  ) as string[];
  doc.text(expLines.slice(0, 4), marginX, cursorY);
  cursorY += Math.min(4, expLines.length) * 14 + 14;

  // Checklist section helper
  const drawChecklistSection = (heading: string, items: string[]) => {
    if (cursorY > pageHeight - 130) return;
    doc.setFont(bodyFont, "bold");
    doc.setFontSize(11);
    doc.setTextColor(9, 9, 11);
    doc.text(heading, marginX, cursorY);
    cursorY += 15;

    doc.setFont(bodyFont, "normal");
    doc.setFontSize(9.6);
    doc.setTextColor(32, 32, 36);

    for (const rawItem of items) {
      if (cursorY > pageHeight - 90) break;
      doc.setDrawColor(160, 160, 160);
      doc.setLineWidth(0.9);
      doc.rect(marginX, cursorY - 8, 10, 10);

      const lines = doc.splitTextToSize(
        safePdfText(rawItem),
        contentWidth - 20
      ) as string[];
      doc.text(lines.slice(0, 2), marginX + 18, cursorY);
      cursorY += Math.min(2, lines.length) * 13.5 + 6;
    }
    cursorY += 10;
  };

  drawChecklistSection(
    "Required Documents Checklist",
    [
      `Updated Academic CV (1-2 pages PDF) highlighting ${profile.course || "academic"} projects and leadership.`,
      `Official academic transcript or semester result sheet (${profile.cgpa || "latest"}/${profile.cgpaScale} CGPA).`,
      `Proof of enrollment / student ID confirming ${profile.academicLevel} at ${profile.institution || "your institution"}.`,
      `Tailored Statement of Purpose (1-2 pages) connecting your goals to ${opp.sponsor}.`,
      "2 referee recommendation letters from lecturers or supervisors (request 2 weeks early).",
      /nigeria|all public universities/i.test(opp.location)
        ? `Valid National ID (NIN / Voter's Card / Passport) and recent passport photo.`
        : "Valid International Passport and English proficiency proof (if required by provider).",
    ]
  );

  drawChecklistSection(
    "Provider Eligibility Checks",
    opp.eligibility.slice(0, 5)
  );

  drawChecklistSection("Final Submission Steps", [
    "Name every PDF clearly (e.g., FirstName_LastName_Transcript.pdf) under the portal size limit.",
    "Proofread all essay prompts and verify official provider deadlines directly on the portal.",
    "Submit at least 48 hours early and save your confirmation receipt or screenshot.",
  ]);

  if (opp.sourceUrl && /^https?:\/\//i.test(opp.sourceUrl) && cursorY < pageHeight - 78) {
    doc.setFont(bodyFont, "bold");
    doc.setFontSize(9);
    doc.setTextColor(163, 109, 0);
    doc.text(
      safePdfText(`Official Link: ${opp.sourceUrl}`),
      marginX,
      Math.min(cursorY + 2, pageHeight - 76),
      { maxWidth: contentWidth }
    );
  }

  // Footer
  doc.setDrawColor(235, 235, 235);
  doc.line(marginX, pageHeight - 54, pageWidth - marginX, pageHeight - 54);
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(140, 140, 140);
  doc.text(
    "Jomvera AI · jomvera.com · Discover Opportunities. Build Connections. Grow Together.",
    pageWidth / 2,
    pageHeight - 36,
    { align: "center" }
  );

  const safeSlug =
    safePdfText(opp.shortTitle || opp.title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "scholarship";
  doc.save(`Jomvera-Checklist-${safeSlug}.pdf`);
}
