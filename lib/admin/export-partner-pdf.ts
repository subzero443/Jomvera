"use client";

import jsPDF from "jspdf";

export interface PartnerPdfInquiry {
  id: string;
  company_name: string;
  contact_name: string;
  email: string;
  phone: string;
  bundle_id: string;
  bundle_label: string;
  target_campuses: string;
  budget_range: string;
  campaign_goal: string;
  status: "new" | "contacted" | "closed";
  reviewed_at?: string | null;
  created_at: string;
}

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

/**
 * Sanitizes text for reliable rendering in Latin Nunito TTF fonts
 * (replaces symbols outside the Latin subset such as ₦ with crisp ASCII equivalents).
 */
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

function fitSingleLine(doc: jsPDF, text: string, maxWidth: number): string {
  const clean = safePdfText(text);
  if (doc.getTextWidth(clean) <= maxWidth) return clean;
  let trimmed = clean;
  while (trimmed.length > 1 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1).trimEnd();
  }
  return `${trimmed}...`;
}

function getBundleDeliverablesText(bundleId: string): string {
  switch (bundleId) {
    case "campus-launch":
      return "Under this partnership, Jomvera agrees to deliver featured placement for internships, graduate trainee roles, or hackathon launches; targeted student reach by campus, course, academic level, and CGPA tier; coordinated awareness via Jomvera Campus Ambassadors; and an official PDF Campaign Report covering impressions, clicks, and engagement.";
    case "opportunity-drop":
      return "Under this partnership, Jomvera agrees to grant an Independently Verified badge within Jomvera AI matched results, connect verified scholarship and grant calls with eligible applicants (by course, level, CGPA, and country), protect direct official application links against spam or misrepresentation, and provide push/email drop alerts with reach and applicant-intent reporting.";
    case "talent-recruitment":
      return "Under this partnership, Jomvera agrees to feature approved bootcamp, test-prep, study-abroad, or recruitment opportunities inside Jomvera AI recommendations, support agreed opt-in student builder shortlists or lead/affiliate tracking, and coordinate agreed campus webinar, career fair, or talent pipeline activation slots.";
    default:
      return "Under this partnership, Jomvera agrees to deliver the mutually approved scope of verified opportunity placement, targeted student audience reach, Campus Ambassador activation, and official campaign reporting detailed in the campaign summary below.";
  }
}

/**
 * Generates a white-theme printable Jomvera B2B Partnership Agreement PDF
 * styled to match the official Campus Ambassador Appointment Letter PDF.
 *  - Font: Nunito (Regular, Bold, ExtraBold)
 *  - Upper-left logo: "Jom" (yellow-gold) + "vera." (black) with "jomvera.com" directly below
 *  - Rounded PARTNER & CAMPAIGN DETAILS summary box
 *  - Left signature: blank printable line for Jomvera representative
 *  - Right signature: blank printable line for the Partner representative to sign
 */
export async function exportPartnerAgreementPdf(
  inq: PartnerPdfInquiry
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
  const marginX = 56;
  const contentWidth = pageWidth - marginX * 2;

  // Crisp pure white background
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // Top subtle gold brand rule
  doc.setFillColor(252, 188, 12); // #FCBC0C
  doc.rect(0, 0, pageWidth, 8, "F");

  // Upper-left Jomvera. wordmark: "Jom" in yellow-gold, "vera." in black + "jomvera.com" below
  const logoY = 66;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(30);
  doc.setTextColor(229, 160, 13); // yellow-gold #E5A00D
  const jomText = "Jom";
  doc.text(jomText, marginX, logoY);
  const jomWidth = doc.getTextWidth(jomText);

  doc.setTextColor(9, 9, 11); // black #09090B
  doc.text("vera.", marginX + jomWidth, logoY);

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(100, 100, 100);
  doc.text("jomvera.com", marginX, logoY + 18);

  // Date & title on upper-right
  const agreementDate = inq.reviewed_at
    ? new Date(inq.reviewed_at)
    : inq.created_at
      ? new Date(inq.created_at)
      : new Date();
  const safeDate = Number.isNaN(agreementDate.getTime())
    ? new Date()
    : agreementDate;
  const formattedDate = safeDate.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(9, 9, 11);
  doc.text("OFFICIAL PARTNERSHIP AGREEMENT", pageWidth - marginX, logoY - 4, {
    align: "right",
  });
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 100, 100);
  doc.text(`Date: ${formattedDate}`, pageWidth - marginX, logoY + 14, {
    align: "right",
  });

  // Divider line
  doc.setDrawColor(229, 229, 229);
  doc.setLineWidth(1);
  doc.line(marginX, 108, pageWidth - marginX, 108);

  // Title
  let cursorY = 148;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(19);
  doc.setTextColor(9, 9, 11);
  doc.text("Jomvera B2B Partnership Agreement", marginX, cursorY);

  const companyName = safePdfText(inq.company_name);
  const contactName = safePdfText(inq.contact_name);
  const bundleLabel = safePdfText(inq.bundle_label);

  // Formal Opening Paragraph
  cursorY += 34;
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(11.2);
  doc.setTextColor(24, 24, 27);

  const openingParagraph = `This Official Partnership Agreement is entered into between Jomvera (jomvera.com) and ${companyName}, represented by ${contactName}, for the ${bundleLabel} partnership. Both parties share a commitment to Jomvera's mission to Discover Opportunities, Build Connections, and Grow Together.`;
  const openingLines = doc.splitTextToSize(openingParagraph, contentWidth);
  doc.text(openingLines, marginX, cursorY);
  cursorY += openingLines.length * 16.5 + 12;

  // Body paragraphs
  const bodyParagraphs = [
    getBundleDeliverablesText(inq.bundle_id),
    `All opportunity listings, links, scholarship details, and campaign materials supplied by ${companyName} must be accurate, lawful, and free of misleading fees or spam. Jomvera will clearly distinguish independently verified opportunities and sponsored partner placements in accordance with Jomvera's Terms of Service, Privacy Policy, and student-safety standards.`,
    "Final campaign dates, billing schedule, payment terms, and creative assets are confirmed upon execution by both parties below or written approval via official email. By signing below, each representative confirms authority to execute this Partnership Agreement on behalf of their respective organization.",
  ];

  for (const para of bodyParagraphs) {
    const lines = doc.splitTextToSize(para, contentWidth);
    doc.text(lines, marginX, cursorY);
    cursorY += lines.length * 16 + 12;
  }

  // Partner & Campaign Summary Box
  const sigBaseY = pageHeight - 175;
  const maxBoxBottom = sigBaseY - 40;
  const boxHeight = 142;
  const boxY = Math.min(cursorY + 6, maxBoxBottom - boxHeight);

  doc.setFillColor(250, 250, 248);
  doc.setDrawColor(232, 232, 228);
  doc.roundedRect(marginX, boxY, contentWidth, boxHeight, 10, 10, "FD");

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(115, 115, 115);
  doc.text("PARTNER & CAMPAIGN DETAILS", marginX + 18, boxY + 21);

  const colLeftX = marginX + 18;
  const colLeftValueX = marginX + 74;
  const colRightX = marginX + contentWidth / 2 + 12;
  const colRightValueX = colRightX + 60;
  const leftMaxWidth = colRightX - 12 - colLeftValueX;
  const rightMaxWidth = marginX + contentWidth - 18 - colRightValueX;

  doc.setFontSize(9.8);
  doc.setTextColor(9, 9, 11);

  // Left column
  const leftRows: Array<[string, string]> = [
    ["Company:", companyName],
    ["Contact:", contactName],
    ["Email:", safePdfText(inq.email)],
    ["Phone:", safePdfText(inq.phone)],
  ];
  leftRows.forEach(([label, val], idx) => {
    const rowY = boxY + 41 + idx * 16.5;
    doc.setFont(bodyFont, "bold");
    doc.text(label, colLeftX, rowY);
    doc.setFont(bodyFont, "normal");
    doc.text(fitSingleLine(doc, val, leftMaxWidth), colLeftValueX, rowY);
  });

  // Right column
  const rightRows: Array<[string, string]> = [
    ["Package:", bundleLabel],
    ["Budget:", safePdfText(inq.budget_range)],
    ["Campuses:", safePdfText(inq.target_campuses)],
    ["Date:", formattedDate],
  ];
  rightRows.forEach(([label, val], idx) => {
    const rowY = boxY + 41 + idx * 16.5;
    doc.setFont(bodyFont, "bold");
    doc.text(label, colRightX, rowY);
    doc.setFont(bodyFont, "normal");
    doc.text(fitSingleLine(doc, val, rightMaxWidth), colRightValueX, rowY);
  });

  // Campaign Goal footer strip inside box
  const goalDividerY = boxY + 101;
  doc.setDrawColor(232, 232, 228);
  doc.setLineWidth(0.75);
  doc.line(marginX + 18, goalDividerY, pageWidth - marginX - 18, goalDividerY);

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(8.8);
  doc.setTextColor(115, 115, 115);
  doc.text("OBJECTIVE:", marginX + 18, goalDividerY + 15);

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9.2);
  doc.setTextColor(24, 24, 27);
  const goalText = safePdfText(inq.campaign_goal);
  const goalWrapped = doc.splitTextToSize(goalText, contentWidth - 94) as string[];
  const clampedGoal = goalWrapped.slice(0, 2);
  if (goalWrapped.length > 2 && clampedGoal[1]) {
    clampedGoal[1] = fitSingleLine(
      doc,
      `${clampedGoal[1].replace(/\.{3}$/, "")}...`,
      contentWidth - 94
    );
  }
  doc.text(clampedGoal, marginX + 76, goalDividerY + 15);

  // Signatures Section (Bottom of page — both left & right blank for printing/signing)
  const leftLineX1 = marginX;
  const leftLineX2 = marginX + 205;
  const rightLineX1 = pageWidth - marginX - 205;
  const rightLineX2 = pageWidth - marginX;

  // LEFT-HAND SIDE: Blank Jomvera Official Signature Line
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(1);
  doc.line(leftLineX1, sigBaseY, leftLineX2, sigBaseY);

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.text("Jomvera Official Signature", leftLineX1, sigBaseY + 18);
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text("Authorized Representative · Jomvera", leftLineX1, sigBaseY + 33);
  doc.text(`Date: ${formattedDate}`, leftLineX1, sigBaseY + 48);

  // RIGHT-HAND SIDE: Blank Partner Representative Signature Line
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(1);
  doc.line(rightLineX1, sigBaseY, rightLineX2, sigBaseY);

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.text("Partner Representative Signature", rightLineX1, sigBaseY + 18);
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text(
    fitSingleLine(doc, `${contactName} · ${companyName}`, 205),
    rightLineX1,
    sigBaseY + 33
  );
  doc.text("Date Signed: _____________________", rightLineX1, sigBaseY + 48);

  // Footer
  doc.setDrawColor(235, 235, 235);
  doc.line(marginX, pageHeight - 62, pageWidth - marginX, pageHeight - 62);
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(140, 140, 140);
  doc.text(
    "Jomvera · jomvera.com · Official Partnership Agreement",
    pageWidth / 2,
    pageHeight - 44,
    { align: "center" }
  );

  const safeSlug =
    companyName.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") ||
    "partner";
  doc.save(`Jomvera-Partner-${safeSlug}.pdf`);
}
