"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type AdminReportDataset =
  | "users"
  | "payments"
  | "subscriptions"
  | "all";

export interface ExportableAdminUser {
  id: string;
  full_name: string | null;
  handle: string | null;
  email: string | null;
  phone: string | null;
  campus: string | null;
  role: string;
  status: string;
  is_verified: boolean;
  is_private: boolean;
  subscription_tier: string;
  business_category?: string | null;
  followers_count: number;
  following_count: number;
  created_at: string;
}

export interface ExportableAdminPayment {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  status: string;
  purpose: string;
  reference: string;
  channel: string | null;
  paid_at: string | null;
  created_at: string;
  user: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
  } | null;
}

export interface ExportableAdminSubscription {
  id: string;
  user_id: string;
  plan_tier: string;
  billing_cycle: string | null;
  amount: number;
  currency: string;
  status: string;
  starts_at: string;
  expires_at: string;
  user: {
    id: string;
    full_name: string | null;
    handle: string | null;
    email: string | null;
  } | null;
}

export interface AdminReportPayload {
  dataset: AdminReportDataset;
  adminEmail: string;
  generatedAt?: string;
  dateFrom?: string;
  dateTo?: string;
  users: ExportableAdminUser[];
  payments: ExportableAdminPayment[];
  subscriptions: ExportableAdminSubscription[];
}

interface LoadedNunitoFonts {
  regular: string;
  bold: string;
  extraBold: string;
}

let cachedFontsPromise: Promise<LoadedNunitoFonts | null> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(
      String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
    );
  }
  return btoa(parts.join(""));
}

async function fetchFontBase64(path: string): Promise<string> {
  const res = await fetch(path, { cache: "force-cache" });
  if (!res.ok) {
    throw new Error(`Failed to load font asset ${path}`);
  }
  const buffer = await res.arrayBuffer();
  return arrayBufferToBase64(buffer);
}

async function loadNunitoFonts(): Promise<LoadedNunitoFonts | null> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([
      fetchFontBase64("/fonts/Nunito-Regular.ttf"),
      fetchFontBase64("/fonts/Nunito-Bold.ttf"),
      fetchFontBase64("/fonts/Nunito-ExtraBold.ttf"),
    ])
      .then(([regular, bold, extraBold]) => ({ regular, bold, extraBold }))
      .catch(() => null);
  }
  return cachedFontsPromise;
}

function registerWebsiteFonts(
  doc: jsPDF,
  fonts: LoadedNunitoFonts | null
): { bodyFont: string; logoFont: string } {
  if (!fonts) {
    return { bodyFont: "helvetica", logoFont: "helvetica" };
  }

  doc.addFileToVFS("Nunito-Regular.ttf", fonts.regular);
  doc.addFont("Nunito-Regular.ttf", "Nunito", "normal");

  doc.addFileToVFS("Nunito-Bold.ttf", fonts.bold);
  doc.addFont("Nunito-Bold.ttf", "Nunito", "bold");

  doc.addFileToVFS("Nunito-ExtraBold.ttf", fonts.extraBold);
  doc.addFont("Nunito-ExtraBold.ttf", "NunitoExtraBold", "bold");

  doc.setFont("Nunito", "normal");
  return { bodyFont: "Nunito", logoFont: "NunitoExtraBold" };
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

function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTimeHuman(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPdfCurrency(
  amount: number | string | null | undefined,
  currency?: string | null
): string {
  const num = Number(amount || 0);
  const code = (currency || "NGN").trim().toUpperCase() || "NGN";
  return `${code} ${num.toLocaleString("en-NG")}`;
}

function buildDateStamp(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function formatRangeLabel(from?: string, to?: string): string {
  if (from && to) return `${from} to ${to}`;
  if (from) return `From ${from}`;
  if (to) return `Up to ${to}`;
  return "All-time records";
}

function titleForDataset(dataset: AdminReportDataset): string {
  if (dataset === "users") return "Users & Accounts Report";
  if (dataset === "payments") return "Payments & Transactions Report";
  if (dataset === "subscriptions") return "Subscriptions Report";
  return "Complete Platform Executive Report";
}

function drawWhitePageBackground(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
}

function drawUpperLeftLogo(
  doc: jsPDF,
  logoFont: string,
  bodyFont: string,
  x: number,
  y: number,
  compact = false
) {
  const fontSize = compact ? 14 : 23;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(fontSize);

  // Signature two-tone Jomvera. wordmark aligned to upper-left
  doc.setTextColor(245, 184, 0); // #F5B800 Jomvera Gold
  doc.text("Jom", x, y);
  const jomWidth = doc.getTextWidth("Jom");

  doc.setTextColor(10, 10, 10); // #0A0A0A Crisp Obsidian
  doc.text("vera.", x + jomWidth, y);

  if (!compact) {
    doc.setFont(bodyFont, "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(115, 115, 115);
    doc.text("OFFICIAL PLATFORM REPORT  |  ADMIN CONTROL ROOM", x, y + 5.2);
  }
}

function drawFirstPageHeader(
  doc: jsPDF,
  bodyFont: string,
  logoFont: string,
  meta: {
    reportTitle: string;
    generatedAt: string;
    adminEmail: string;
    rangeLabel: string;
  }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;

  drawWhitePageBackground(doc);

  // Upper-left Jomvera logo
  drawUpperLeftLogo(doc, logoFont, bodyFont, marginX, 18, false);

  // Upper-right report title & export metadata
  const rightX = pageWidth - marginX;
  doc.setFont(logoFont, "bold");
  doc.setFontSize(15);
  doc.setTextColor(10, 10, 10);
  doc.text(safePdfText(meta.reportTitle), rightX, 15.5, { align: "right" });

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(82, 82, 91);
  doc.text(
    `Generated: ${formatDateTimeHuman(meta.generatedAt)}   |   Period: ${safePdfText(meta.rangeLabel)}`,
    rightX,
    20.8,
    { align: "right" }
  );
  doc.text(`Prepared by: ${safePdfText(meta.adminEmail)}`, rightX, 25.3, {
    align: "right",
  });

  // Two-tone divider line (Jomvera gold accent bar + soft neutral rule)
  const dividerY = 29;
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.35);
  doc.line(marginX, dividerY, pageWidth - marginX, dividerY);

  doc.setFillColor(245, 184, 0);
  doc.rect(marginX, dividerY - 0.6, 38, 1.2, "F");

  return dividerY + 6;
}

function drawKpiRow(
  doc: jsPDF,
  bodyFont: string,
  logoFont: string,
  startY: number,
  cards: Array<{ label: string; value: string; hint?: string }>
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const gap = 4;
  const cardWidth =
    (pageWidth - marginX * 2 - gap * (cards.length - 1)) / cards.length;
  const cardHeight = 20;

  cards.forEach((card, index) => {
    const x = marginX + index * (cardWidth + gap);

    // Pure white KPI card with subtle grey border & top gold accent strip
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(228, 228, 231);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2.5, 2.5, "FD");

    doc.setFillColor(245, 184, 0);
    doc.roundedRect(x, startY, cardWidth, 1.3, 0.8, 0.8, "F");

    doc.setFont(bodyFont, "bold");
    doc.setFontSize(7.2);
    doc.setTextColor(113, 113, 122);
    doc.text(safePdfText(card.label).toUpperCase(), x + 4, startY + 6.5);

    doc.setFont(logoFont, "bold");
    doc.setFontSize(13.5);
    doc.setTextColor(10, 10, 10);
    doc.text(safePdfText(card.value), x + 4, startY + 13.5);

    if (card.hint) {
      doc.setFont(bodyFont, "normal");
      doc.setFontSize(7);
      doc.setTextColor(113, 113, 122);
      doc.text(safePdfText(card.hint), x + 4, startY + 17.8);
    }
  });

  return startY + cardHeight + 7;
}

function drawSectionHeading(
  doc: jsPDF,
  bodyFont: string,
  logoFont: string,
  y: number,
  title: string,
  subtitle: string
): number {
  const marginX = 14;

  // Small gold bullet pill + heading
  doc.setFillColor(245, 184, 0);
  doc.roundedRect(marginX, y - 3.4, 2.4, 4.4, 0.8, 0.8, "F");

  doc.setFont(logoFont, "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(10, 10, 10);
  doc.text(safePdfText(title), marginX + 5, y);

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8);
  doc.setTextColor(113, 113, 122);
  doc.text(safePdfText(subtitle), marginX + 5, y + 4.5);

  return y + 8;
}

function getStatusColor(status: string): [number, number, number] {
  const normalized = status.toLowerCase();
  if (
    normalized === "active" ||
    normalized === "success" ||
    normalized === "verified" ||
    normalized === "yes"
  ) {
    return [4, 120, 87]; // Emerald 700
  }
  if (normalized === "pending" || normalized === "trialing") {
    return [180, 83, 9]; // Amber 700
  }
  if (
    normalized === "suspended" ||
    normalized === "failed" ||
    normalized === "cancelled" ||
    normalized === "expired" ||
    normalized === "abandoned"
  ) {
    return [190, 18, 60]; // Rose 700
  }
  return [63, 63, 70]; // Neutral 700
}

function applyHeadersAndFootersToAllPages(
  doc: jsPDF,
  bodyFont: string,
  logoFont: string,
  reportTitle: string
) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    // Compact continuation header with upper-left Jomvera logo on pages 2+
    if (page > 1) {
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pageWidth, 17, "F");
      drawUpperLeftLogo(doc, logoFont, bodyFont, marginX, 11.5, true);

      doc.setFont(bodyFont, "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(113, 113, 122);
      doc.text(safePdfText(reportTitle), pageWidth - marginX, 11.5, {
        align: "right",
      });

      doc.setDrawColor(229, 231, 235);
      doc.setLineWidth(0.25);
      doc.line(marginX, 14.5, pageWidth - marginX, 14.5);
    }

    // Crisp white-theme footer bar on every page
    const footerY = pageHeight - 9;
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerY - 4, pageWidth - marginX, footerY - 4);

    doc.setFont(bodyFont, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(113, 113, 122);
    doc.text(
      "Jomvera  |  Confidential Administrative Report  |  jomvera.vercel.app",
      marginX,
      footerY
    );
    doc.setFont(bodyFont, "bold");
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, footerY, {
      align: "right",
    });
  }
}

function getLastTableFinalY(doc: jsPDF, fallbackY: number): number {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return typeof withTable.lastAutoTable?.finalY === "number"
    ? withTable.lastAutoTable.finalY
    : fallbackY;
}

function renderUsersTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  users: ExportableAdminUser[]
): number {
  const rows =
    users.length > 0
      ? users.map((u, idx) => [
          String(idx + 1),
          safePdfText(u.full_name || "Unnamed"),
          safePdfText(u.handle ? `@${u.handle}` : "-"),
          safePdfText(u.email || "-"),
          safePdfText(u.campus || "-"),
          safePdfText(
            `${(u.role || "standard").replace(/_/g, " ")} / ${u.subscription_tier || "STANDARD"}`
          ),
          u.is_verified ? "Verified" : "No",
          safePdfText(u.status || "active"),
          String(u.followers_count ?? 0),
          formatDateShort(u.created_at),
        ])
      : [["-", "No user records match the selected filter.", "", "", "", "", "", "", "", ""]];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [
      [
        "#",
        "Full Name",
        "Username",
        "Email Address",
        "Campus",
        "Role / Tier",
        "Verified",
        "Status",
        "Followers",
        "Joined",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.6, right: 2.8, bottom: 2.6, left: 2.8 },
      overflow: "linebreak",
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 8,
      fillColor: [254, 249, 231], // Warm light alabaster-gold on pure white theme
      textColor: [10, 10, 10],
      lineColor: [245, 184, 0],
      lineWidth: 0.35,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 249],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 34, fontStyle: "bold" },
      2: { cellWidth: 28 },
      3: { cellWidth: 48 },
      4: { cellWidth: 32 },
      5: { cellWidth: 34 },
      6: { cellWidth: 18, halign: "center" },
      7: { cellWidth: 20, halign: "center" },
      8: { cellWidth: 18, halign: "right" },
      9: { cellWidth: 24 },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body") {
        if (hookData.column.index === 6 || hookData.column.index === 7) {
          hookData.cell.styles.textColor = getStatusColor(
            String(hookData.cell.raw || "")
          );
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawWhitePageBackground(doc);
      }
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderPaymentsTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  payments: ExportableAdminPayment[]
): number {
  const rows =
    payments.length > 0
      ? payments.map((p, idx) => [
          String(idx + 1),
          safePdfText(p.reference),
          safePdfText(
            p.user?.full_name ||
              (p.user?.handle ? `@${p.user.handle}` : p.user_id.slice(0, 8))
          ),
          safePdfText(p.user?.email || (p.user?.handle ? `@${p.user.handle}` : "-")),
          safePdfText((p.purpose || "payment").replace(/_/g, " ")),
          formatPdfCurrency(p.amount, p.currency),
          safePdfText(p.status || "pending"),
          safePdfText(p.channel || "paystack"),
          formatDateTimeHuman(p.paid_at || p.created_at),
        ])
      : [["-", "No payment records match the selected filter.", "", "", "", "", "", "", ""]];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [
      [
        "#",
        "Reference",
        "Customer",
        "Email / Handle",
        "Purpose",
        "Amount",
        "Status",
        "Channel",
        "Date & Time",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.6, right: 2.8, bottom: 2.6, left: 2.8 },
      overflow: "linebreak",
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 8,
      fillColor: [254, 249, 231],
      textColor: [10, 10, 10],
      lineColor: [245, 184, 0],
      lineWidth: 0.35,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 249],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 44 },
      2: { cellWidth: 34, fontStyle: "bold" },
      3: { cellWidth: 46 },
      4: { cellWidth: 30 },
      5: { cellWidth: 28, halign: "right", fontStyle: "bold" },
      6: { cellWidth: 21, halign: "center" },
      7: { cellWidth: 22 },
      8: { cellWidth: 32 },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.column.index === 6) {
        hookData.cell.styles.textColor = getStatusColor(
          String(hookData.cell.raw || "")
        );
        hookData.cell.styles.fontStyle = "bold";
      }
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawWhitePageBackground(doc);
      }
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderSubscriptionsTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  subscriptions: ExportableAdminSubscription[]
): number {
  const rows =
    subscriptions.length > 0
      ? subscriptions.map((s, idx) => [
          String(idx + 1),
          safePdfText(
            s.user?.full_name ||
              (s.user?.handle ? `@${s.user.handle}` : s.user_id.slice(0, 8))
          ),
          safePdfText(s.user?.handle ? `@${s.user.handle}` : "-"),
          safePdfText(s.user?.email || "-"),
          safePdfText((s.plan_tier || "STANDARD").replace(/_/g, " ")),
          safePdfText(s.billing_cycle || "monthly"),
          formatPdfCurrency(s.amount, s.currency),
          safePdfText(s.status || "active"),
          formatDateShort(s.starts_at),
          formatDateShort(s.expires_at),
        ])
      : [["-", "No subscription records match the selected filter.", "", "", "", "", "", "", "", ""]];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [
      [
        "#",
        "Subscriber",
        "Username",
        "Email Address",
        "Plan Tier",
        "Cycle",
        "Amount",
        "Status",
        "Starts",
        "Expires",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.6, right: 2.8, bottom: 2.6, left: 2.8 },
      overflow: "linebreak",
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 8,
      fillColor: [254, 249, 231],
      textColor: [10, 10, 10],
      lineColor: [245, 184, 0],
      lineWidth: 0.35,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 249],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 34, fontStyle: "bold" },
      2: { cellWidth: 28 },
      3: { cellWidth: 46 },
      4: { cellWidth: 28, fontStyle: "bold" },
      5: { cellWidth: 19 },
      6: { cellWidth: 28, halign: "right", fontStyle: "bold" },
      7: { cellWidth: 22, halign: "center" },
      8: { cellWidth: 26 },
      9: { cellWidth: 26 },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.column.index === 7) {
        hookData.cell.styles.textColor = getStatusColor(
          String(hookData.cell.raw || "")
        );
        hookData.cell.styles.fontStyle = "bold";
      }
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawWhitePageBackground(doc);
      }
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

/**
 * Generates and downloads a white-theme PDF report with the Jomvera logo aligned
 * to the upper-left corner and styled with the website's Nunito font.
 */
export async function downloadAdminPdfReport(
  payload: AdminReportPayload
): Promise<string> {
  const generatedAt = payload.generatedAt || new Date().toISOString();
  const dateStamp = buildDateStamp(generatedAt);
  const reportTitle = titleForDataset(payload.dataset);
  const rangeLabel = formatRangeLabel(payload.dateFrom, payload.dateTo);

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const loadedFonts = await loadNunitoFonts();
  const { bodyFont, logoFont } = registerWebsiteFonts(doc, loadedFonts);

  doc.setProperties({
    title: `Jomvera - ${reportTitle}`,
    subject: `Jomvera Admin Report (${rangeLabel})`,
    author: payload.adminEmail || "Jomvera Admin",
    creator: "Jomvera Control Room",
  });

  let cursorY = drawFirstPageHeader(doc, bodyFont, logoFont, {
    reportTitle,
    generatedAt,
    adminEmail: payload.adminEmail,
    rangeLabel,
  });

  const successfulPayments = payload.payments.filter(
    (p) => p.status === "success"
  );
  const totalRevenueNgn = successfulPayments.reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );
  const activeSubs = payload.subscriptions.filter((s) => s.status === "active");
  const totalSubValueNgn = payload.subscriptions.reduce(
    (sum, s) => sum + Number(s.amount || 0),
    0
  );

  if (payload.dataset === "users") {
    const activeUsers = payload.users.filter((u) => u.status === "active").length;
    const verifiedUsers = payload.users.filter((u) => u.is_verified).length;
    const suspendedUsers = payload.users.filter(
      (u) => u.status === "suspended"
    ).length;

    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      {
        label: "Total Users",
        value: payload.users.length.toLocaleString("en-NG"),
        hint: "Registered profiles",
      },
      {
        label: "Active Accounts",
        value: activeUsers.toLocaleString("en-NG"),
        hint: "In good standing",
      },
      {
        label: "Verified Creators",
        value: verifiedUsers.toLocaleString("en-NG"),
        hint: "Paid or approved badge",
      },
      {
        label: "Suspended",
        value: suspendedUsers.toLocaleString("en-NG"),
        hint: "Restricted accounts",
      },
    ]);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 2,
      "Registered Users Directory",
      `Showing ${payload.users.length.toLocaleString("en-NG")} account records`
    );
    renderUsersTable(doc, bodyFont, cursorY, payload.users);
  } else if (payload.dataset === "payments") {
    const pendingCount = payload.payments.filter(
      (p) => p.status === "pending"
    ).length;
    const failedCount = payload.payments.filter(
      (p) => p.status !== "success" && p.status !== "pending"
    ).length;

    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      {
        label: "Confirmed Revenue",
        value: formatPdfCurrency(totalRevenueNgn, "NGN"),
        hint: `${successfulPayments.length} successful payments`,
      },
      {
        label: "Total Transactions",
        value: payload.payments.length.toLocaleString("en-NG"),
        hint: "All payment attempts",
      },
      {
        label: "Pending",
        value: pendingCount.toLocaleString("en-NG"),
        hint: "Awaiting confirmation",
      },
      {
        label: "Failed / Abandoned",
        value: failedCount.toLocaleString("en-NG"),
        hint: "Unsuccessful attempts",
      },
    ]);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 2,
      "Paystack & Platform Payments Ledger",
      `Showing ${payload.payments.length.toLocaleString("en-NG")} payment transactions`
    );
    renderPaymentsTable(doc, bodyFont, cursorY, payload.payments);
  } else if (payload.dataset === "subscriptions") {
    const creatorProCount = payload.subscriptions.filter(
      (s) => s.plan_tier === "CREATOR_PRO"
    ).length;
    const businessCount = payload.subscriptions.filter(
      (s) => s.plan_tier === "BUSINESS"
    ).length;

    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      {
        label: "Total Subscriptions",
        value: payload.subscriptions.length.toLocaleString("en-NG"),
        hint: "All subscription records",
      },
      {
        label: "Active Plans",
        value: activeSubs.length.toLocaleString("en-NG"),
        hint: "Currently active",
      },
      {
        label: "Plan Mix",
        value: `${creatorProCount} Pro / ${businessCount} Biz`,
        hint: "Creator Pro & Business",
      },
      {
        label: "Total Subscription Value",
        value: formatPdfCurrency(totalSubValueNgn, "NGN"),
        hint: "Recorded billing value",
      },
    ]);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 2,
      "Subscriptions Registry",
      `Showing ${payload.subscriptions.length.toLocaleString("en-NG")} subscription records`
    );
    renderSubscriptionsTable(doc, bodyFont, cursorY, payload.subscriptions);
  } else {
    // Combined Complete Executive Report (Users + Payments + Subscriptions)
    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      {
        label: "Total Users",
        value: payload.users.length.toLocaleString("en-NG"),
        hint: `${payload.users.filter((u) => u.is_verified).length} verified`,
      },
      {
        label: "Confirmed Revenue",
        value: formatPdfCurrency(totalRevenueNgn, "NGN"),
        hint: `${successfulPayments.length} paid transactions`,
      },
      {
        label: "Active Subscriptions",
        value: activeSubs.length.toLocaleString("en-NG"),
        hint: `of ${payload.subscriptions.length} total plans`,
      },
      {
        label: "Subscription Value",
        value: formatPdfCurrency(totalSubValueNgn, "NGN"),
        hint: rangeLabel,
      },
    ]);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 2,
      "1. Users & Accounts Summary",
      `${payload.users.length.toLocaleString("en-NG")} total user records`
    );
    renderUsersTable(doc, bodyFont, cursorY, payload.users);

    doc.addPage();
    drawWhitePageBackground(doc);
    let nextY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      24,
      "2. Payments & Transactions Ledger",
      `${payload.payments.length.toLocaleString("en-NG")} transactions | Confirmed: ${formatPdfCurrency(totalRevenueNgn, "NGN")}`
    );
    renderPaymentsTable(doc, bodyFont, nextY, payload.payments);

    doc.addPage();
    drawWhitePageBackground(doc);
    nextY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      24,
      "3. Subscriptions Registry",
      `${payload.subscriptions.length.toLocaleString("en-NG")} plans | Active: ${activeSubs.length.toLocaleString("en-NG")}`
    );
    renderSubscriptionsTable(doc, bodyFont, nextY, payload.subscriptions);
  }

  applyHeadersAndFootersToAllPages(doc, bodyFont, logoFont, reportTitle);

  const fileSlug =
    payload.dataset === "all"
      ? "complete-platform"
      : payload.dataset;
  const filename = `jomvera-${fileSlug}-report-${dateStamp}.pdf`;
  doc.save(filename);
  return filename;
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, csvContent: string) {
  // Include UTF-8 BOM so Microsoft Excel renders Naira symbols and Unicode cleanly
  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Generates and downloads an Excel-compatible UTF-8 CSV report for Users,
 * Payments, Subscriptions, or a combined summary CSV.
 */
export function downloadAdminCsvReport(payload: AdminReportPayload): string {
  const dateStamp = buildDateStamp(payload.generatedAt);
  const lines: string[] = [];

  if (payload.dataset === "users") {
    lines.push(
      [
        "User ID",
        "Full Name",
        "Username",
        "Email",
        "Phone",
        "Campus",
        "Role",
        "Subscription Tier",
        "Verified",
        "Account Privacy",
        "Status",
        "Followers",
        "Following",
        "Joined At",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const u of payload.users) {
      lines.push(
        [
          u.id,
          u.full_name || "",
          u.handle ? `@${u.handle}` : "",
          u.email || "",
          u.phone || "",
          u.campus || "",
          u.role || "standard",
          u.subscription_tier || "STANDARD",
          u.is_verified ? "Yes" : "No",
          u.is_private ? "Private" : "Public",
          u.status || "active",
          u.followers_count ?? 0,
          u.following_count ?? 0,
          u.created_at || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  } else if (payload.dataset === "payments") {
    lines.push(
      [
        "Payment ID",
        "Reference",
        "User Name",
        "Username",
        "User Email",
        "Purpose",
        "Amount",
        "Currency",
        "Status",
        "Channel",
        "Paid At",
        "Created At",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const p of payload.payments) {
      lines.push(
        [
          p.id,
          p.reference || "",
          p.user?.full_name || "",
          p.user?.handle ? `@${p.user.handle}` : "",
          p.user?.email || "",
          p.purpose || "",
          Number(p.amount || 0),
          (p.currency || "NGN").toUpperCase(),
          p.status || "",
          p.channel || "paystack",
          p.paid_at || "",
          p.created_at || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  } else if (payload.dataset === "subscriptions") {
    lines.push(
      [
        "Subscription ID",
        "User Name",
        "Username",
        "User Email",
        "Plan Tier",
        "Billing Cycle",
        "Amount",
        "Currency",
        "Status",
        "Starts At",
        "Expires At",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    for (const s of payload.subscriptions) {
      lines.push(
        [
          s.id,
          s.user?.full_name || "",
          s.user?.handle ? `@${s.user.handle}` : "",
          s.user?.email || "",
          s.plan_tier || "",
          s.billing_cycle || "monthly",
          Number(s.amount || 0),
          (s.currency || "NGN").toUpperCase(),
          s.status || "",
          s.starts_at || "",
          s.expires_at || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  } else {
    // Combined CSV containing clear section headers for Users, Payments, and Subscriptions
    lines.push(["JOMVERA COMPLETE PLATFORM REPORT"].map(escapeCsvCell).join(","));
    lines.push(
      [
        "Generated At",
        payload.generatedAt || new Date().toISOString(),
        "Prepared By",
        payload.adminEmail,
        "Period",
        formatRangeLabel(payload.dateFrom, payload.dateTo),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push("");

    lines.push(["SECTION 1: USERS"].map(escapeCsvCell).join(","));
    lines.push(
      [
        "Full Name",
        "Username",
        "Email",
        "Campus",
        "Role",
        "Tier",
        "Verified",
        "Status",
        "Followers",
        "Joined At",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const u of payload.users) {
      lines.push(
        [
          u.full_name || "",
          u.handle ? `@${u.handle}` : "",
          u.email || "",
          u.campus || "",
          u.role || "standard",
          u.subscription_tier || "STANDARD",
          u.is_verified ? "Yes" : "No",
          u.status || "active",
          u.followers_count ?? 0,
          u.created_at || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push(["SECTION 2: PAYMENTS"].map(escapeCsvCell).join(","));
    lines.push(
      [
        "Reference",
        "User Name",
        "Username",
        "Email",
        "Purpose",
        "Amount",
        "Currency",
        "Status",
        "Channel",
        "Date",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const p of payload.payments) {
      lines.push(
        [
          p.reference || "",
          p.user?.full_name || "",
          p.user?.handle ? `@${p.user.handle}` : "",
          p.user?.email || "",
          p.purpose || "",
          Number(p.amount || 0),
          (p.currency || "NGN").toUpperCase(),
          p.status || "",
          p.channel || "paystack",
          p.paid_at || p.created_at || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push(["SECTION 3: SUBSCRIPTIONS"].map(escapeCsvCell).join(","));
    lines.push(
      [
        "User Name",
        "Username",
        "Email",
        "Plan Tier",
        "Billing Cycle",
        "Amount",
        "Currency",
        "Status",
        "Starts At",
        "Expires At",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const s of payload.subscriptions) {
      lines.push(
        [
          s.user?.full_name || "",
          s.user?.handle ? `@${s.user.handle}` : "",
          s.user?.email || "",
          s.plan_tier || "",
          s.billing_cycle || "monthly",
          Number(s.amount || 0),
          (s.currency || "NGN").toUpperCase(),
          s.status || "",
          s.starts_at || "",
          s.expires_at || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }

  const fileSlug =
    payload.dataset === "all" ? "complete-platform" : payload.dataset;
  const filename = `jomvera-${fileSlug}-report-${dateStamp}.csv`;
  triggerCsvDownload(filename, lines.join("\r\n"));
  return filename;
}
