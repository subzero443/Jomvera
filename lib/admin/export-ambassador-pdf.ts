"use client";

import jsPDF from "jspdf";

export interface AmbassadorPdfApplication {
  id: string;
  full_name: string;
  username: string;
  email: string;
  phone: string;
  campus: string;
  social_link?: string | null;
  motivation: string;
  status: "pending" | "approved" | "rejected";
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
 * Generates a white-theme printable Jomvera Campus Ambassador Appointment Letter PDF.
 *  - Font: Nunito (Regular, Bold, ExtraBold)
 *  - Upper-left logo: "Jom" (yellow-gold) + "vera." (black) with "jomvera.com" directly below
 *  - Letter body starting with: "I, <Full Name> (@<username>),"
 *  - Left signature: blank printable line for Jomvera representative
 *  - Right signature: blank printable line for the Ambassador to sign
 */
export async function exportAmbassadorLetterPdf(
  app: AmbassadorPdfApplication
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

  // Date & title on upper-right (no Ref ID)
  const approvalDate = app.reviewed_at
    ? new Date(app.reviewed_at)
    : new Date();
  const formattedDate = approvalDate.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(9, 9, 11);
  doc.text("OFFICIAL APPOINTMENT LETTER", pageWidth - marginX, logoY - 4, {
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

  // Title (no Campus Assignment / Status line)
  let cursorY = 138;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(18);
  doc.setTextColor(9, 9, 11);
  doc.text("Jomvera Campus Ambassador Agreement", marginX, cursorY);

  // Formal Opening Line: "I, <Full Name> (@<username>),"
  cursorY += 28;
  const cleanUsername = app.username.replace(/^@+/, "");
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(24, 24, 27);

  const openingParagraph = `I, ${app.full_name} (@${cleanUsername}), hereby accept my official appointment as a Jomvera Campus Ambassador representing ${app.campus}. I am honoured to join Jomvera — Africa's AI-powered platform helping students and young people discover verified scholarships, grants, and career opportunities, build profiles to collaborate across universities, and connect directly with scholarship bodies, NGOs, tech companies, and employers.`;
  const openingLines = doc.splitTextToSize(openingParagraph, contentWidth);
  doc.text(openingLines, marginX, cursorY);
  cursorY += openingLines.length * 14.5 + 10;

  // Body paragraphs (updated to reflect Vera AI, Business Promotions & B2B Partner Campaigns)
  const bodyParagraphs = [
    "1. Vera AI & Student Opportunity Growth: I commit to introducing students, youth, and graduates across my campus to Vera (by Jomvera) — our AI-powered assistant for verified scholarship and grant matching, scam-link checking, private document vault analysis, grounded A4 SOP/CV drafting (PDF & Word), application checklists, deadline reminders, and cross-university networking.",
    "2. Verified Business & Event Promotions (/business): I agree to promote Jomvera's self-serve Business Portal (jomvera.com/business) to credible campus brands, student founders, startups, and event organisers looking to reach students through verified Business Profiles, Sponsored Campaign Ads, and Promoted Campus Events.",
    "3. B2B Partnerships & Institutional Campaigns (/partners): I will actively support Jomvera's B2B revenue growth by identifying, introducing, and helping onboard scholarship bodies, foundations, NGOs, EdTechs, study-abroad agencies, and tech companies interested in verified opportunity listings, graduate recruitment cohorts, and targeted campus campaign ads via jomvera.com/partners.",
    "4. Integrity & Community Standards: I pledge to share accurate, verified information, never misrepresent official deadlines or fees, and uphold Jomvera's safety policies, brand reputation, and Terms of Service at all times. Core scholarship discovery remains free for students.",
    "This appointment remains valid while I continue to actively support the Jomvera community in good standing. By signing below, I acknowledge and accept the responsibilities and values of being a Jomvera Campus Ambassador.",
  ];

  doc.setFontSize(9.8);
  for (const para of bodyParagraphs) {
    const lines = doc.splitTextToSize(para, contentWidth);
    doc.text(lines, marginX, cursorY);
    cursorY += lines.length * 13.8 + 9;
  }

  // Ambassador Summary Box
  cursorY += 10;
  const boxHeight = 86;
  doc.setFillColor(250, 250, 248);
  doc.setDrawColor(232, 232, 228);
  doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 10, 10, "FD");

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(115, 115, 115);
  doc.text("AMBASSADOR DETAILS", marginX + 18, cursorY + 22);

  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.setFont(bodyFont, "bold");
  doc.text("Full Name:", marginX + 18, cursorY + 44);
  doc.setFont(bodyFont, "normal");
  doc.text(app.full_name, marginX + 86, cursorY + 44);

  doc.setFont(bodyFont, "bold");
  doc.text("Username:", marginX + 18, cursorY + 62);
  doc.setFont(bodyFont, "normal");
  doc.text(`@${cleanUsername}`, marginX + 86, cursorY + 62);

  doc.setFont(bodyFont, "bold");
  doc.text("Email:", marginX + 18, cursorY + 80);
  doc.setFont(bodyFont, "normal");
  doc.text(app.email, marginX + 86, cursorY + 80);

  doc.setFont(bodyFont, "bold");
  doc.text("Campus:", marginX + contentWidth / 2 + 12, cursorY + 44);
  doc.setFont(bodyFont, "normal");
  doc.text(app.campus, marginX + contentWidth / 2 + 72, cursorY + 44);

  doc.setFont(bodyFont, "bold");
  doc.text("WhatsApp:", marginX + contentWidth / 2 + 12, cursorY + 62);
  doc.setFont(bodyFont, "normal");
  doc.text(app.phone, marginX + contentWidth / 2 + 72, cursorY + 62);

  doc.setFont(bodyFont, "bold");
  doc.text("Date:", marginX + contentWidth / 2 + 12, cursorY + 80);
  doc.setFont(bodyFont, "normal");
  doc.text(formattedDate, marginX + contentWidth / 2 + 72, cursorY + 80);

  // Signatures Section (Bottom of page — dynamically clear of box with generous signing space)
  const sigBaseY = Math.max(pageHeight - 148, cursorY + boxHeight + 52);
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

  // RIGHT-HAND SIDE: Blank Ambassador Signature Line
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(1);
  doc.line(rightLineX1, sigBaseY, rightLineX2, sigBaseY);

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.text("Ambassador Signature", rightLineX1, sigBaseY + 18);
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text(`${app.full_name} (@${cleanUsername})`, rightLineX1, sigBaseY + 33);
  doc.text("Date Signed: _____________________", rightLineX1, sigBaseY + 48);

  // Footer
  doc.setDrawColor(235, 235, 235);
  doc.line(marginX, pageHeight - 62, pageWidth - marginX, pageHeight - 62);
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(140, 140, 140);
  doc.text(
    "Jomvera · jomvera.com · Official Campus Ambassador Appointment Letter",
    pageWidth / 2,
    pageHeight - 44,
    { align: "center" }
  );

  const safeSlug = cleanUsername.replace(/[^a-z0-9_-]/gi, "_") || "ambassador";
  doc.save(`Jomvera-Ambassador-${safeSlug}.pdf`);
}
