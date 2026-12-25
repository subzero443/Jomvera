"use client";

import jsPDF from "jspdf";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import type { StudentAiProfile } from "@/lib/opportunities/ai-matcher";

export interface DraftDocPayload {
  kind: "sop" | "referee_email";
  subject: string;
  body: string;
  opportunityTitle: string;
  sponsor: string;
  deadline?: string;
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

function safePdfText(value: string | null | undefined): string {
  if (!value) return "";
  return String(value)
    .replace(/\u20A6/g, "NGN ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function buildSlug(draft: DraftDocPayload): string {
  const base = `${draft.kind === "sop" ? "SOP" : "Referee-Email"}-${draft.opportunityTitle}`;
  return (
    base
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "document"
  );
}

/**
 * Exports a drafted Statement of Purpose or Referee Request Email as a crisp
 * white A4 PDF using Nunito font and subtle Jomvera letterhead.
 */
export async function exportDraftPdf(
  draft: DraftDocPayload,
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
  const marginX = 56;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 70;

  const paintPageHeader = (isFirst: boolean) => {
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
    doc.setFillColor(252, 188, 12);
    doc.rect(0, 0, pageWidth, 6, "F");

    if (isFirst) {
      const logoY = 50;
      doc.setFont(logoFont, "bold");
      doc.setFontSize(22);
      doc.setTextColor(229, 160, 13);
      doc.text("Jom", marginX, logoY);
      const jomWidth = doc.getTextWidth("Jom");
      doc.setTextColor(9, 9, 11);
      doc.text("vera.", marginX + jomWidth, logoY);

      doc.setFont(bodyFont, "bold");
      doc.setFontSize(8.8);
      doc.setTextColor(120, 120, 125);
      doc.text(
        draft.kind === "sop"
          ? "STATEMENT OF PURPOSE DRAFT"
          : "REFEREE RECOMMENDATION REQUEST",
        pageWidth - marginX,
        logoY - 2,
        { align: "right" }
      );

      doc.setDrawColor(229, 229, 229);
      doc.setLineWidth(0.9);
      doc.line(marginX, 66, pageWidth - marginX, 66);
    }
  };

  paintPageHeader(true);

  let cursorY = 102;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(15);
  doc.setTextColor(9, 9, 11);
  const subjectLines = doc.splitTextToSize(
    safePdfText(draft.subject),
    contentWidth
  ) as string[];
  doc.text(subjectLines, marginX, cursorY);
  cursorY += subjectLines.length * 19 + 4;

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(115, 115, 120);
  const metaLine = [
    draft.sponsor,
    draft.deadline ? `Deadline: ${draft.deadline}` : "",
    profile.course ? `${profile.academicLevel} · ${profile.course}` : "",
  ]
    .filter(Boolean)
    .join("  |  ");
  doc.text(safePdfText(metaLine), marginX, cursorY, { maxWidth: contentWidth });
  cursorY += 24;

  // Body paragraphs with clean page breaks
  doc.setFont(bodyFont, "normal");
  doc.setFontSize(11);
  doc.setTextColor(24, 24, 27);
  const lineHeight = 17;

  const paragraphs = draft.body.split(/\r?\n\r?\n/);
  for (const rawPara of paragraphs) {
    const cleanPara = rawPara.trim();
    if (!cleanPara) continue;

    // Preserve single line breaks inside signatures/greetings
    const subLines = cleanPara.split(/\r?\n/);
    for (const sub of subLines) {
      const wrapped = doc.splitTextToSize(
        safePdfText(sub),
        contentWidth
      ) as string[];
      for (const line of wrapped) {
        if (cursorY > bottomLimit) {
          doc.addPage();
          paintPageHeader(false);
          cursorY = 58;
          doc.setFont(bodyFont, "normal");
          doc.setFontSize(11);
          doc.setTextColor(24, 24, 27);
        }
        doc.text(line, marginX, cursorY);
        cursorY += lineHeight;
      }
    }
    cursorY += 9;
  }

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(235, 235, 235);
    doc.line(marginX, pageHeight - 50, pageWidth - marginX, pageHeight - 50);
    doc.setFont(bodyFont, "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(140, 140, 145);
    doc.text(
      `Drafted with Jomvera AI · jomvera.com  ·  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 33,
      { align: "center" }
    );
  }

  doc.save(`Jomvera-${buildSlug(draft)}.pdf`);
}

/**
 * Exports a drafted Statement of Purpose or Referee Request Email as a genuine
 * Microsoft Word (.docx) A4 document ready for final editing and submission.
 */
export async function exportDraftDocx(
  draft: DraftDocPayload,
  profile: StudentAiProfile
): Promise<void> {
  const paragraphs = draft.body.split(/\r?\n\r?\n/).filter((p) => p.trim());

  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 80 },
      border: {
        bottom: {
          color: "FCBC0C",
          space: 6,
          style: BorderStyle.SINGLE,
          size: 12,
        },
      },
      children: [
        new TextRun({
          text: "Jom",
          bold: true,
          size: 32,
          color: "E5A00D",
          font: "Nunito",
        }),
        new TextRun({
          text: "vera.",
          bold: true,
          size: 32,
          color: "0A0A0D",
          font: "Nunito",
        }),
        new TextRun({
          text:
            draft.kind === "sop"
              ? "   |   Statement of Purpose Draft"
              : "   |   Referee Recommendation Request",
          size: 18,
          color: "71717A",
          font: "Nunito",
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 240, after: 80 },
      children: [
        new TextRun({
          text: draft.subject,
          bold: true,
          size: 28,
          color: "0A0A0D",
          font: "Nunito",
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 260 },
      children: [
        new TextRun({
          text: [
            draft.sponsor,
            draft.deadline ? `Deadline: ${draft.deadline}` : "",
            profile.course ? `${profile.academicLevel} · ${profile.course}` : "",
          ]
            .filter(Boolean)
            .join("  ·  "),
          size: 19,
          color: "71717A",
          font: "Nunito",
        }),
      ],
    }),
  ];

  for (const para of paragraphs) {
    const lines = para.split(/\r?\n/);
    const runs: TextRun[] = [];
    lines.forEach((line, idx) => {
      if (idx > 0) {
        runs.push(new TextRun({ break: 1 }));
      }
      runs.push(
        new TextRun({
          text: line,
          size: 22, // 11pt
          color: "18181B",
          font: "Nunito",
        })
      );
    });
    children.push(
      new Paragraph({
        spacing: { after: 180, line: 340 },
        alignment: draft.kind === "sop" ? AlignmentType.JUSTIFIED : AlignmentType.LEFT,
        children: runs,
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { before: 320 },
      border: {
        top: {
          color: "E4E4E7",
          space: 6,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({
          text: "Drafted with Jomvera AI  ·  jomvera.com",
          size: 17,
          color: "8C8C91",
          font: "Nunito",
        }),
      ],
    })
  );

  const wordDoc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              // Standard A4 in twips (210mm x 297mm)
              width: 11906,
              height: 16838,
            },
            margin: {
              top: 1080,
              right: 1080,
              bottom: 1080,
              left: 1080,
            },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(wordDoc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Jomvera-${buildSlug(draft)}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
