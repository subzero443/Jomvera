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

/**
 * Generates a white-theme printable Jomvera Campus Ambassador Appointment Letter PDF.
 *  - Upper-left logo: "Jom" (yellow-gold) + "vera." (black)
 *  - Letter body starting with: "I, <Full Name> (@<username>),"
 *  - Left signature: Jomvera official italic "J"
 *  - Right signature: Blank line for the Ambassador to print and sign
 */
export function exportAmbassadorLetterPdf(app: AmbassadorPdfApplication): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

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

  // Upper-left Jomvera. wordmark: "Jom" in yellow-gold, "vera." in black
  const logoY = 66;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  doc.setTextColor(229, 160, 13); // yellow-gold #E5A00D
  const jomText = "Jom";
  doc.text(jomText, marginX, logoY);
  const jomWidth = doc.getTextWidth(jomText);

  doc.setTextColor(9, 9, 11); // black #09090B
  doc.text("vera.", marginX + jomWidth, logoY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(115, 115, 115);
  doc.text("Discover more and Connect  ·  https://jomvera.vercel.app", marginX, logoY + 18);

  // Date & Reference on upper-right
  const approvalDate = app.reviewed_at
    ? new Date(app.reviewed_at)
    : new Date();
  const formattedDate = approvalDate.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(9, 9, 11);
  doc.text("OFFICIAL APPOINTMENT LETTER", pageWidth - marginX, logoY - 6, {
    align: "right",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 100, 100);
  doc.text(`Date: ${formattedDate}`, pageWidth - marginX, logoY + 10, {
    align: "right",
  });
  doc.text(
    `Ref: JMV-AMB-${app.id.slice(0, 8).toUpperCase()}`,
    pageWidth - marginX,
    logoY + 24,
    { align: "right" }
  );

  // Divider line
  doc.setDrawColor(229, 229, 229);
  doc.setLineWidth(1);
  doc.line(marginX, 108, pageWidth - marginX, 108);

  // Title
  let cursorY = 152;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(9, 9, 11);
  doc.text("Jomvera Campus Ambassador Agreement", marginX, cursorY);

  cursorY += 18;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(202, 138, 4); // deep gold
  doc.text(
    `Campus Assignment: ${app.campus}  ·  Status: APPROVED`,
    marginX,
    cursorY
  );

  // Formal Opening Line: "I, <Full Name> (@<username>),"
  cursorY += 42;
  const cleanUsername = app.username.replace(/^@+/, "");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.setTextColor(24, 24, 27);

  const openingParagraph = `I, ${app.full_name} (@${cleanUsername}), hereby accept my official appointment as a Jomvera Campus Ambassador representing ${app.campus}. I am honoured to join the Jomvera community and pledge to uphold the platform's mission to Discover more and Connect.`;
  const openingLines = doc.splitTextToSize(openingParagraph, contentWidth);
  doc.text(openingLines, marginX, cursorY);
  cursorY += openingLines.length * 19 + 14;

  // Body paragraphs
  const bodyParagraphs = [
    "As an approved Jomvera Campus Ambassador, I agree to represent Jomvera positively across my campus community, introduce students, creators, and local businesses to the platform, and encourage authentic, respectful engagement on Jomvera.",
    "I commit to sharing accurate information about Jomvera opportunities, Creator Pro memberships, Campus Business listings, and Sponsored Ads, while following Jomvera's community standards, safety policies, and Terms of Service at all times.",
    "This appointment remains valid while I continue to actively support the Jomvera campus community in good standing. By signing below, I acknowledge and accept the responsibilities and values of being a Jomvera Campus Ambassador.",
  ];

  for (const para of bodyParagraphs) {
    const lines = doc.splitTextToSize(para, contentWidth);
    doc.text(lines, marginX, cursorY);
    cursorY += lines.length * 18 + 14;
  }

  // Ambassador Summary Box
  cursorY += 6;
  doc.setFillColor(250, 250, 248);
  doc.setDrawColor(232, 232, 228);
  doc.roundedRect(marginX, cursorY, contentWidth, 92, 10, 10, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(115, 115, 115);
  doc.text("AMBASSADOR DETAILS", marginX + 18, cursorY + 22);

  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.setFont("helvetica", "bold");
  doc.text("Full Name:", marginX + 18, cursorY + 44);
  doc.setFont("helvetica", "normal");
  doc.text(app.full_name, marginX + 86, cursorY + 44);

  doc.setFont("helvetica", "bold");
  doc.text("Username:", marginX + 18, cursorY + 62);
  doc.setFont("helvetica", "normal");
  doc.text(`@${cleanUsername}`, marginX + 86, cursorY + 62);

  doc.setFont("helvetica", "bold");
  doc.text("Email:", marginX + 18, cursorY + 80);
  doc.setFont("helvetica", "normal");
  doc.text(app.email, marginX + 86, cursorY + 80);

  doc.setFont("helvetica", "bold");
  doc.text("Campus:", marginX + contentWidth / 2 + 12, cursorY + 44);
  doc.setFont("helvetica", "normal");
  doc.text(app.campus, marginX + contentWidth / 2 + 72, cursorY + 44);

  doc.setFont("helvetica", "bold");
  doc.text("WhatsApp:", marginX + contentWidth / 2 + 12, cursorY + 62);
  doc.setFont("helvetica", "normal");
  doc.text(app.phone, marginX + contentWidth / 2 + 72, cursorY + 62);

  doc.setFont("helvetica", "bold");
  doc.text("Approved:", marginX + contentWidth / 2 + 12, cursorY + 80);
  doc.setFont("helvetica", "normal");
  doc.text(formattedDate, marginX + contentWidth / 2 + 72, cursorY + 80);

  // Signatures Section (Bottom of page)
  const sigBaseY = pageHeight - 175;
  const leftLineX1 = marginX;
  const leftLineX2 = marginX + 205;
  const rightLineX1 = pageWidth - marginX - 205;
  const rightLineX2 = pageWidth - marginX;

  // LEFT-HAND SIDE: Jomvera Official Signature — Italic "J"
  doc.setFont("times", "bolditalic");
  doc.setFontSize(46);
  doc.setTextColor(9, 9, 11);
  doc.text("J", leftLineX1 + 78, sigBaseY - 12);

  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(1);
  doc.line(leftLineX1, sigBaseY, leftLineX2, sigBaseY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.text("Jomvera Official Signature", leftLineX1, sigBaseY + 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text("Authorized Representative · Jomvera", leftLineX1, sigBaseY + 33);
  doc.text(`Date: ${formattedDate}`, leftLineX1, sigBaseY + 48);

  // RIGHT-HAND SIDE: Ambassador Printable Signature Area (blank to sign)
  doc.setDrawColor(24, 24, 27);
  doc.setLineWidth(1);
  doc.line(rightLineX1, sigBaseY, rightLineX2, sigBaseY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(9, 9, 11);
  doc.text("Ambassador Signature", rightLineX1, sigBaseY + 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text(`${app.full_name} (@${cleanUsername})`, rightLineX1, sigBaseY + 33);
  doc.text("Date Signed: _____________________", rightLineX1, sigBaseY + 48);

  // Footer
  doc.setDrawColor(235, 235, 235);
  doc.line(marginX, pageHeight - 62, pageWidth - marginX, pageHeight - 62);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(140, 140, 140);
  doc.text(
    "Jomvera · Discover more and Connect · Official Campus Ambassador Appointment Letter",
    pageWidth / 2,
    pageHeight - 44,
    { align: "center" }
  );

  const safeSlug = cleanUsername.replace(/[^a-z0-9_-]/gi, "_") || "ambassador";
  doc.save(`Jomvera-Ambassador-${safeSlug}.pdf`);
}
