"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type AdminReportDataset =
  | "users"
  | "payments"
  | "subscriptions"
  | "scholarships"
  | "investor"
  | "all";

export interface ExportableCohortRow {
  weekKey: string;
  label: string;
  signups: number;
  d1Eligible: number;
  d1Returned: number;
  d1Pct: number | null;
  d7Eligible: number;
  d7Returned: number;
  d7Pct: number | null;
  d30Eligible: number;
  d30Returned: number;
  d30Pct: number | null;
  activeLast7d: number;
  activeLast7dPct: number;
}

export interface ExportableFunnelStage {
  stage: string;
  users: number;
  pctOfSignups: number;
}

export interface ExportableCampusRow {
  campus: string;
  users: number;
  pctOfUsers: number;
}

export interface ExportableInvestorMetrics {
  generatedAt: string;
  exportedBy?: string;
  engagement: {
    totalUsers: number;
    verifiedUsers: number;
    dau: number;
    wau: number;
    mau: number;
    stickinessPct: number;
    wauMauRatioPct: number;
    returningUsers: number;
    returningUsersPct: number;
    totalAiUsers: number;
    repeatAiUsers: number;
    repeatAiPct: number;
    d1RetentionPct: number | null;
    d1SampleSize: number;
    d7RetentionPct: number | null;
    d7SampleSize: number;
    d30RetentionPct: number | null;
    d30SampleSize: number;
  };
  revenue: {
    liveRevenueNgn: number;
    livePaymentCount: number;
    livePayingCustomers: number;
    testPaymentCount: number;
    testRevenueNgn: number;
    activePaidSubscriptions: number;
    estimatedMrrNgn: number;
    partnerInquiriesTotal: number;
    partnerInquiriesNew: number;
    partnerInquiriesContacted: number;
    partnerInquiriesClosed: number;
    totalBusinesses: number;
  };
  funnel: ExportableFunnelStage[];
  cohorts: ExportableCohortRow[];
  topCampuses: ExportableCampusRow[];
}

export interface ExportableAdminScholarshipStats {
  totalScholarships: number;
  openScholarships: number;
  openReports: number;
  totalApplications: number;
  submittedApplications: number;
  savedScholarships: number;
  totalConversations: number;
  totalDocuments: number;
  totalStudentProfiles: number;
}

export interface ExportableAdminScholarship {
  id: string;
  title: string;
  sponsor: string;
  reward: string;
  funding_type?: string | null;
  location: string;
  deadline?: string | null;
  external_url?: string | null;
  verified_source?: boolean;
  link_status?: string | null;
  last_verified_at?: string | null;
  status: string;
  archived_at?: string | null;
}

export interface ExportableAdminScholarshipApplication {
  id: string;
  opportunityId?: string | null;
  title: string;
  sponsor: string;
  status: string;
  progressPct: number;
  deadline: string;
  submittedAt: string | null;
  updatedAt?: string | null;
  studentHandle: string;
  studentName: string;
}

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
  scholarshipStats?: ExportableAdminScholarshipStats;
  scholarships?: ExportableAdminScholarship[];
  scholarshipApplications?: ExportableAdminScholarshipApplication[];
  investorMetrics?: ExportableInvestorMetrics;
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
  if (dataset === "scholarships") return "Scholarships & Jomvera AI Report";
  if (dataset === "investor") return "Retention & Investor Metrics Report";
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
    doc.setFontSize(cards.length > 4 ? 6.4 : 7.2);
    doc.setTextColor(113, 113, 122);
    doc.text(safePdfText(card.label).toUpperCase(), x + 3.5, startY + 6.5);

    doc.setFont(logoFont, "bold");
    doc.setFontSize(cards.length > 4 ? 12.5 : 13.5);
    doc.setTextColor(10, 10, 10);
    doc.text(safePdfText(card.value), x + 3.5, startY + 13.5);

    if (card.hint) {
      doc.setFont(bodyFont, "normal");
      doc.setFontSize(cards.length > 4 ? 6.3 : 7);
      doc.setTextColor(113, 113, 122);
      doc.text(safePdfText(card.hint), x + 3.5, startY + 17.8);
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
    normalized === "yes" ||
    normalized === "open" ||
    normalized === "live" ||
    normalized === "awarded" ||
    normalized === "submitted"
  ) {
    return [4, 120, 87]; // Emerald 700
  }
  if (
    normalized === "pending" ||
    normalized === "trialing" ||
    normalized === "check" ||
    normalized === "in_progress" ||
    normalized === "in progress" ||
    normalized === "ready_to_submit" ||
    normalized === "ready to submit" ||
    normalized === "interview"
  ) {
    return [180, 83, 9]; // Amber 700
  }
  if (
    normalized === "suspended" ||
    normalized === "failed" ||
    normalized === "cancelled" ||
    normalized === "expired" ||
    normalized === "abandoned" ||
    normalized === "closed" ||
    normalized === "rejected" ||
    normalized === "withdrawn"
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
    doc.text(      "Jomvera  |  Confidential Administrative Report  |  jomvera.com",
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

function formatPlanTierLabel(rawTier?: string | null): string {
  const key = String(rawTier || "STANDARD").toUpperCase();
  if (key === "CREATOR_PRO") return "Jomvera Profile Premium";
  if (key === "BUSINESS") return "Business Profile";
  if (key === "AI_BASIC") return "Jomvera AI Basic";
  if (key === "AI_PREMIUM") return "Jomvera AI Premium";
  if (key === "AI_SPRINT_7D") return "7-Day Sprint Pass";
  return key.replace(/_/g, " ");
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
          safePdfText(formatPlanTierLabel(s.plan_tier)),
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

function resolveScholarshipStats(
  payload: AdminReportPayload
): ExportableAdminScholarshipStats {
  const scholarships = payload.scholarships || [];
  const apps = payload.scholarshipApplications || [];
  const s = payload.scholarshipStats;
  return {
    totalScholarships: s?.totalScholarships ?? scholarships.length,
    openScholarships:
      s?.openScholarships ??
      scholarships.filter((o) => o.status === "open" && !o.archived_at).length,
    openReports: s?.openReports ?? 0,
    totalApplications: s?.totalApplications ?? apps.length,
    submittedApplications:
      s?.submittedApplications ??
      apps.filter((a) =>
        ["submitted", "interview", "awarded"].includes(
          String(a.status || "").toLowerCase()
        )
      ).length,
    savedScholarships: s?.savedScholarships ?? 0,
    totalConversations: s?.totalConversations ?? 0,
    totalDocuments: s?.totalDocuments ?? 0,
    totalStudentProfiles: s?.totalStudentProfiles ?? 0,
  };
}

function formatFundingType(raw: string | null | undefined): string {
  const val = String(raw || "").trim();
  if (!val) return "-";
  return val.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function renderScholarshipSummaryTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  stats: ExportableAdminScholarshipStats
): number {
  const rows: string[][] = [
    [
      "Open Verified",
      stats.openScholarships.toLocaleString("en-NG"),
      `Verified open scholarship listings (of ${stats.totalScholarships.toLocaleString("en-NG")} total records)`,
    ],
    [
      "Student Profiles",
      stats.totalStudentProfiles.toLocaleString("en-NG"),
      "Registered Jomvera AI student eligibility profiles",
    ],
    [
      "Saved Opps",
      stats.savedScholarships.toLocaleString("en-NG"),
      "Scholarships bookmarked by students inside Jomvera AI",
    ],
    [
      "Applications",
      stats.totalApplications.toLocaleString("en-NG"),
      "Total student scholarship applications tracked",
    ],
    [
      "Submitted / Won",
      stats.submittedApplications.toLocaleString("en-NG"),
      "Applications marked Submitted, Interview, or Awarded",
    ],
    [
      "Vault Docs",
      stats.totalDocuments.toLocaleString("en-NG"),
      "Private transcripts, CVs & supporting documents uploaded",
    ],
  ];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [["Metric", "Count", "Description / Synced Source"]],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8.5,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.8, right: 3.2, bottom: 2.8, left: 3.2 },
      overflow: "linebreak",
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 8.2,
      fillColor: [254, 249, 231],
      textColor: [10, 10, 10],
      lineColor: [245, 184, 0],
      lineWidth: 0.35,
    },
    alternateRowStyles: {
      fillColor: [250, 250, 249],
    },
    columnStyles: {
      0: { cellWidth: 56, fontStyle: "bold" },
      1: { cellWidth: 32, halign: "right", fontStyle: "bold" },
      2: { cellWidth: 181 },
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) {
        drawWhitePageBackground(doc);
      }
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderScholarshipsTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  scholarships: ExportableAdminScholarship[]
): number {
  const rows =
    scholarships.length > 0
      ? scholarships.map((s, idx) => [
          String(idx + 1),
          safePdfText(s.title),
          safePdfText(s.sponsor || "-"),
          safePdfText(s.reward || "-"),
          safePdfText(formatFundingType(s.funding_type)),
          safePdfText(s.location || "-"),
          safePdfText(s.deadline || "Check portal"),
          safePdfText(
            s.archived_at ? "Closed" : s.link_status || s.status || "open"
          ),
          formatDateShort(s.last_verified_at),
          safePdfText(s.external_url || "-"),
        ])
      : [
          [
            "-",
            "No scholarship records match the selected filter.",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
          ],
        ];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [
      [
        "#",
        "Scholarship Title",
        "Sponsor",
        "Reward",
        "Funding",
        "Location",
        "Deadline",
        "Link",
        "Verified",
        "Official URL",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 7.5,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.4, right: 2.4, bottom: 2.4, left: 2.4 },
      overflow: "linebreak",
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 7.8,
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
      1: { cellWidth: 46, fontStyle: "bold" },
      2: { cellWidth: 29 },
      3: { cellWidth: 25 },
      4: { cellWidth: 22 },
      5: { cellWidth: 22 },
      6: { cellWidth: 24 },
      7: { cellWidth: 17, halign: "center" },
      8: { cellWidth: 23 },
      9: { cellWidth: 52 },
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

function renderScholarshipApplicationsTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  applications: ExportableAdminScholarshipApplication[]
): number {
  const rows =
    applications.length > 0
      ? applications.map((a, idx) => [
          String(idx + 1),
          safePdfText(a.studentName || "Student"),
          safePdfText(a.studentHandle ? `@${a.studentHandle}` : "-"),
          safePdfText(a.title),
          safePdfText(a.sponsor || "-"),
          safePdfText((a.status || "saved").replace(/_/g, " ")),
          `${Number(a.progressPct || 0)}%`,
          safePdfText(a.deadline || "Check portal"),
          a.submittedAt ? formatDateShort(a.submittedAt) : "-",
        ])
      : [
          [
            "-",
            "No student scholarship applications recorded yet.",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
          ],
        ];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [
      [
        "#",
        "Student",
        "Username",
        "Scholarship",
        "Sponsor",
        "Status",
        "Progress",
        "Deadline",
        "Submitted",
      ],
    ],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 7.8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.5, right: 2.6, bottom: 2.5, left: 2.6 },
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
      2: { cellWidth: 26 },
      3: { cellWidth: 56, fontStyle: "bold" },
      4: { cellWidth: 34 },
      5: { cellWidth: 26, halign: "center" },
      6: { cellWidth: 20, halign: "right" },
      7: { cellWidth: 32 },
      8: { cellWidth: 32 },
    },
    didParseCell: (hookData) => {
      if (hookData.section === "body" && hookData.column.index === 5) {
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

function formatRetentionCell(
  returned: number,
  eligible: number,
  pct: number | null
): string {
  if (eligible <= 0 || pct === null) return "Pending";
  return `${pct.toFixed(1)}% (${returned}/${eligible})`;
}

function renderInvestorEngagementTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  metrics: ExportableInvestorMetrics
): number {
  const e = metrics.engagement;
  const rows: string[][] = [
    ["Total Registered Users", e.totalUsers.toLocaleString("en-NG"), `${e.verifiedUsers} verified profiles`],
    ["DAU (Active Last 24h)", e.dau.toLocaleString("en-NG"), "Distinct users active via login, AI, saves, apps, posts, or DMs"],
    ["WAU (Active Last 7d)", e.wau.toLocaleString("en-NG"), `${e.wauMauRatioPct.toFixed(1)}% of MAU`],
    ["MAU (Active Last 30d)", e.mau.toLocaleString("en-NG"), "Monthly active unique user base"],
    ["DAU / MAU Stickiness", `${e.stickinessPct.toFixed(1)}%`, "Daily habit & return engagement ratio"],
    ["Returning Users (2+ Days)", `${e.returningUsers} (${e.returningUsersPct.toFixed(1)}%)`, "Active across at least 2 distinct calendar days"],
    ["Repeat Jomvera AI Users", `${e.repeatAiUsers} / ${e.totalAiUsers} (${e.repeatAiPct.toFixed(1)}%)`, "Users with 2+ AI chats or multi-day AI sessions"],
    ["Overall D1 Retention", formatRetentionCell(Math.round(((e.d1RetentionPct ?? 0) / 100) * e.d1SampleSize), e.d1SampleSize, e.d1RetentionPct), "Returned >= 1 day after signup (eligible cohorts)"],
    ["Overall D7 Retention", formatRetentionCell(Math.round(((e.d7RetentionPct ?? 0) / 100) * e.d7SampleSize), e.d7SampleSize, e.d7RetentionPct), "Returned >= 7 days after signup (eligible cohorts)"],
    ["Overall D30 Retention", formatRetentionCell(Math.round(((e.d30RetentionPct ?? 0) / 100) * e.d30SampleSize), e.d30SampleSize, e.d30RetentionPct), "Returned >= 30 days after signup (eligible cohorts)"],
  ];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [["Engagement & Retention Metric", "Live Value", "Methodology / Investor Context"]],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.3, right: 2.8, bottom: 2.3, left: 2.8 },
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
    alternateRowStyles: { fillColor: [250, 250, 249] },
    columnStyles: {
      0: { cellWidth: 68, fontStyle: "bold" },
      1: { cellWidth: 52, halign: "right", fontStyle: "bold" },
      2: { cellWidth: 149 },
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) drawWhitePageBackground(doc);
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderInvestorFunnelTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  funnel: ExportableFunnelStage[]
): number {
  const rows =
    funnel.length > 0
      ? funnel.map((f, idx) => [
          String(idx + 1),
          safePdfText(f.stage),
          f.users.toLocaleString("en-NG"),
          `${f.pctOfSignups.toFixed(1)}%`,
        ])
      : [["-", "No funnel records yet.", "0", "0.0%"]];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [["Step", "Conversion Funnel Stage", "Unique Users", "% of Signups"]],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8.2,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 },
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 8.2,
      fillColor: [254, 249, 231],
      textColor: [10, 10, 10],
      lineColor: [245, 184, 0],
      lineWidth: 0.35,
    },
    alternateRowStyles: { fillColor: [250, 250, 249] },
    columnStyles: {
      0: { cellWidth: 22, halign: "center" },
      1: { cellWidth: 147, fontStyle: "bold" },
      2: { cellWidth: 50, halign: "right", fontStyle: "bold" },
      3: { cellWidth: 50, halign: "right" },
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) drawWhitePageBackground(doc);
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderInvestorCohortsTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  cohorts: ExportableCohortRow[]
): number {
  const rows =
    cohorts.length > 0
      ? cohorts.map((c) => [
          safePdfText(c.label),
          c.signups.toLocaleString("en-NG"),
          formatRetentionCell(c.d1Returned, c.d1Eligible, c.d1Pct),
          formatRetentionCell(c.d7Returned, c.d7Eligible, c.d7Pct),
          formatRetentionCell(c.d30Returned, c.d30Eligible, c.d30Pct),
          `${c.activeLast7d} (${c.activeLast7dPct.toFixed(1)}%)`,
        ])
      : [["-", "No cohort data yet.", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [["Signup Cohort (Week)", "Signups", "D1 Retention", "D7 Retention", "D30 Retention", "Active Last 7d"]],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.5, right: 2.8, bottom: 2.5, left: 2.8 },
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
    alternateRowStyles: { fillColor: [250, 250, 249] },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: "bold" },
      1: { cellWidth: 26, halign: "right" },
      2: { cellWidth: 48, halign: "center" },
      3: { cellWidth: 48, halign: "center" },
      4: { cellWidth: 48, halign: "center" },
      5: { cellWidth: 44, halign: "right" },
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) drawWhitePageBackground(doc);
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderInvestorRevenueTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  metrics: ExportableInvestorMetrics
): number {
  const r = metrics.revenue;
  const rows: string[][] = [
    ["Live Confirmed Revenue", formatPdfCurrency(r.liveRevenueNgn, "NGN"), `${r.livePaymentCount} live Paystack payments from ${r.livePayingCustomers} unique customer(s)`],
    ["Estimated MRR (Active Plans)", formatPdfCurrency(r.estimatedMrrNgn, "NGN"), `${r.activePaidSubscriptions} active recurring subscription(s) normalized to monthly`],
    ["Test Mode Payments (Excluded)", `${r.testPaymentCount} tx (${formatPdfCurrency(r.testRevenueNgn, "NGN")})`, "Strictly separated from live investor revenue"],
    ["B2B Partner Inquiries", r.partnerInquiriesTotal.toLocaleString("en-NG"), `${r.partnerInquiriesNew} new | ${r.partnerInquiriesContacted} contacted | ${r.partnerInquiriesClosed} closed`],
    ["Listed Campus Businesses", r.totalBusinesses.toLocaleString("en-NG"), "Active business directory footprint on Discover"],
  ];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [["Revenue & Commercialization Metric", "Live Value", "Verification Notes"]],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8.2,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 },
    },
    headStyles: {
      font: bodyFont,
      fontStyle: "bold",
      fontSize: 8.2,
      fillColor: [254, 249, 231],
      textColor: [10, 10, 10],
      lineColor: [245, 184, 0],
      lineWidth: 0.35,
    },
    alternateRowStyles: { fillColor: [250, 250, 249] },
    columnStyles: {
      0: { cellWidth: 70, fontStyle: "bold" },
      1: { cellWidth: 64, halign: "right", fontStyle: "bold" },
      2: { cellWidth: 135 },
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) drawWhitePageBackground(doc);
    },
  });

  return getLastTableFinalY(doc, startY + 20);
}

function renderInvestorCampusesTable(
  doc: jsPDF,
  bodyFont: string,
  startY: number,
  campuses: ExportableCampusRow[]
): number {
  const rows =
    campuses.length > 0
      ? campuses.map((c, idx) => [
          String(idx + 1),
          safePdfText(c.campus),
          c.users.toLocaleString("en-NG"),
          `${c.pctOfUsers.toFixed(1)}%`,
        ])
      : [["-", "No campus distribution data yet.", "0", "0.0%"]];

  autoTable(doc, {
    startY,
    margin: { top: 20, right: 14, bottom: 18, left: 14 },
    head: [["#", "Campus / Community", "Registered Users", "Share of Base"]],
    body: rows,
    theme: "grid",
    styles: {
      font: bodyFont,
      fontSize: 8,
      textColor: [23, 23, 23],
      fillColor: [255, 255, 255],
      lineColor: [229, 231, 235],
      lineWidth: 0.2,
      cellPadding: { top: 2.4, right: 2.8, bottom: 2.4, left: 2.8 },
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
    alternateRowStyles: { fillColor: [250, 250, 249] },
    columnStyles: {
      0: { cellWidth: 16, halign: "center" },
      1: { cellWidth: 153, fontStyle: "bold" },
      2: { cellWidth: 50, halign: "right", fontStyle: "bold" },
      3: { cellWidth: 50, halign: "right" },
    },
    willDrawPage: (hookData) => {
      if (hookData.pageNumber > 1) drawWhitePageBackground(doc);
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
    const profilePremiumCount = payload.subscriptions.filter(
      (s) => s.plan_tier === "CREATOR_PRO"
    ).length;
    const aiPlansCount = payload.subscriptions.filter((s) =>
      ["AI_BASIC", "AI_PREMIUM", "AI_SPRINT_7D"].includes(s.plan_tier)
    ).length;
    const businessCount = payload.subscriptions.filter(
      (s) => s.plan_tier === "BUSINESS"
    ).length;

    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      {
        label: "Total Subscriptions",
        value: payload.subscriptions.length.toLocaleString("en-NG"),
        hint: "Profile, AI & Business plans",
      },
      {
        label: "Active Plans",
        value: activeSubs.length.toLocaleString("en-NG"),
        hint: "Currently active",
      },
      {
        label: "Plan Mix",
        value: `${profilePremiumCount} Prof / ${aiPlansCount} AI / ${businessCount} Biz`,
        hint: "Profile Premium, AI & Business",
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
  } else if (payload.dataset === "scholarships") {
    const sStats = resolveScholarshipStats(payload);
    const scholarships = payload.scholarships || [];
    const applications = payload.scholarshipApplications || [];

    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      {
        label: "Open Verified",
        value: sStats.openScholarships.toLocaleString("en-NG"),
        hint: "Live verified listings",
      },
      {
        label: "Student Profiles",
        value: sStats.totalStudentProfiles.toLocaleString("en-NG"),
        hint: "AI eligibility profiles",
      },
      {
        label: "Saved Opps",
        value: sStats.savedScholarships.toLocaleString("en-NG"),
        hint: "Bookmarked awards",
      },
      {
        label: "Applications",
        value: sStats.totalApplications.toLocaleString("en-NG"),
        hint: "Tracked journeys",
      },
      {
        label: "Submitted / Won",
        value: sStats.submittedApplications.toLocaleString("en-NG"),
        hint: "Submitted & awarded",
      },
      {
        label: "Vault Docs",
        value: sStats.totalDocuments.toLocaleString("en-NG"),
        hint: "Uploaded student docs",
      },
    ]);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 2,
      "1. Jomvera AI & Scholarships Summary",
      "Synced live from the Admin Room Scholarships & Jomvera AI database"
    );
    cursorY = renderScholarshipSummaryTable(doc, bodyFont, cursorY, sStats);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 10,
      "2. Verified Scholarships Directory",
      `Showing ${scholarships.length.toLocaleString("en-NG")} scholarship records`
    );
    renderScholarshipsTable(doc, bodyFont, cursorY, scholarships);

    doc.addPage();
    drawWhitePageBackground(doc);
    const appsHeadingY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      24,
      "3. Student Scholarship Applications",
      `Showing ${applications.length.toLocaleString("en-NG")} tracked applications | Submitted / Won: ${sStats.submittedApplications.toLocaleString("en-NG")}`
    );
    renderScholarshipApplicationsTable(doc, bodyFont, appsHeadingY, applications);
  } else if (payload.dataset === "investor" && payload.investorMetrics) {
    const m = payload.investorMetrics;
    const e = m.engagement;
    const r = m.revenue;

    cursorY = drawKpiRow(doc, bodyFont, logoFont, cursorY, [
      { label: "Total Users", value: e.totalUsers.toLocaleString("en-NG"), hint: `${e.verifiedUsers} verified` },
      { label: "WAU (7d)", value: e.wau.toLocaleString("en-NG"), hint: `${e.wauMauRatioPct.toFixed(0)}% of MAU` },
      { label: "MAU (30d)", value: e.mau.toLocaleString("en-NG"), hint: `DAU: ${e.dau}` },
      {
        label: "D7 Retention",
        value: e.d7RetentionPct !== null ? `${e.d7RetentionPct.toFixed(1)}%` : "Pending",
        hint: e.d7SampleSize > 0 ? `${e.d7SampleSize} eligible users` : "Cohorts < 7d old",
      },
      { label: "Live Revenue", value: formatPdfCurrency(r.liveRevenueNgn, "NGN"), hint: `${r.livePaymentCount} live paid` },
      { label: "Est. MRR", value: formatPdfCurrency(r.estimatedMrrNgn, "NGN"), hint: `${r.activePaidSubscriptions} active plans` },
    ]);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 2,
      "1. Engagement, Retention & Stickiness",
      "Real-time investor snapshot synced from auth logins, Jomvera AI, saves, applications, posts & DMs"
    );
    cursorY = renderInvestorEngagementTable(doc, bodyFont, cursorY, m);

    cursorY = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      cursorY + 9,
      "2. Live Revenue, MRR & B2B Pipeline",
      "Strictly separates live Paystack revenue from test-mode transactions"
    );
    renderInvestorRevenueTable(doc, bodyFont, cursorY, m);

    doc.addPage();
    drawWhitePageBackground(doc);
    let page2Y = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      24,
      "3. Weekly Cohort Retention (D1 / D7 / D30)",
      "Tracks real returning users per signup week; cohorts too young are marked Pending"
    );
    page2Y = renderInvestorCohortsTable(doc, bodyFont, page2Y, m.cohorts);

    page2Y = drawSectionHeading(
      doc,
      bodyFont,
      logoFont,
      page2Y + 9,
      "4. Scholarship & Jomvera AI Conversion Funnel",
      "Distinct users completing each step of the core opportunity journey"
    );
    renderInvestorFunnelTable(doc, bodyFont, page2Y, m.funnel);

    if (m.topCampuses.length > 0) {
      doc.addPage();
      drawWhitePageBackground(doc);
      const page3Y = drawSectionHeading(
        doc,
        bodyFont,
        logoFont,
        24,
        "5. Campus & Community Footprint",
        "Top institutions / segments by registered user count"
      );
      renderInvestorCampusesTable(doc, bodyFont, page3Y, m.topCampuses);
    }
  } else {
    // Combined Complete Executive Report (Users + Payments + Subscriptions + Scholarships + Investor Metrics)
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

    if (
      payload.scholarshipStats ||
      (payload.scholarships && payload.scholarships.length > 0) ||
      (payload.scholarshipApplications &&
        payload.scholarshipApplications.length > 0)
    ) {
      const sStats = resolveScholarshipStats(payload);
      doc.addPage();
      drawWhitePageBackground(doc);
      nextY = drawSectionHeading(
        doc,
        bodyFont,
        logoFont,
        24,
        "4. Scholarships & Jomvera AI Summary",
        `${sStats.openScholarships} open verified | ${sStats.totalApplications} applications | ${sStats.totalDocuments} vault docs`
      );
      nextY = renderScholarshipSummaryTable(doc, bodyFont, nextY, sStats);

      nextY = drawSectionHeading(
        doc,
        bodyFont,
        logoFont,
        nextY + 10,
        "Verified Scholarships Directory",
        `Showing ${(payload.scholarships || []).length.toLocaleString("en-NG")} scholarship records`
      );
      renderScholarshipsTable(doc, bodyFont, nextY, payload.scholarships || []);

      if ((payload.scholarshipApplications || []).length > 0) {
        doc.addPage();
        drawWhitePageBackground(doc);
        nextY = drawSectionHeading(
          doc,
          bodyFont,
          logoFont,
          24,
          "Student Scholarship Applications",
          `Showing ${(payload.scholarshipApplications || []).length.toLocaleString("en-NG")} tracked applications`
        );
        renderScholarshipApplicationsTable(
          doc,
          bodyFont,
          nextY,
          payload.scholarshipApplications || []
        );
      }
    }

    if (payload.investorMetrics) {
      const m = payload.investorMetrics;
      doc.addPage();
      drawWhitePageBackground(doc);
      nextY = drawSectionHeading(
        doc,
        bodyFont,
        logoFont,
        24,
        "5. Retention & Investor Metrics Snapshot",
        `DAU: ${m.engagement.dau} | WAU: ${m.engagement.wau} | MAU: ${m.engagement.mau} | Live Revenue: ${formatPdfCurrency(m.revenue.liveRevenueNgn, "NGN")}`
      );
      nextY = renderInvestorEngagementTable(doc, bodyFont, nextY, m);
      nextY = drawSectionHeading(
        doc,
        bodyFont,
        logoFont,
        nextY + 9,
        "Weekly Cohort Retention (D1 / D7 / D30)",
        "Last 8 signup cohorts"
      );
      renderInvestorCohortsTable(doc, bodyFont, nextY, m.cohorts);
    }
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
          formatPlanTierLabel(s.plan_tier),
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
  } else if (payload.dataset === "scholarships") {
    const sStats = resolveScholarshipStats(payload);
    const scholarships = payload.scholarships || [];
    const applications = payload.scholarshipApplications || [];

    lines.push(
      ["JOMVERA SCHOLARSHIPS & JOMVERA AI REPORT"].map(escapeCsvCell).join(",")
    );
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

    lines.push(
      ["SECTION 1: SCHOLARSHIPS & JOMVERA AI SUMMARY"]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(["Metric", "Count", "Description"].map(escapeCsvCell).join(","));
    lines.push(
      [
        "Open Verified",
        sStats.openScholarships,
        `Verified open scholarship listings (of ${sStats.totalScholarships} total records)`,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "Student Profiles",
        sStats.totalStudentProfiles,
        "Registered Jomvera AI student eligibility profiles",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "Saved Opps",
        sStats.savedScholarships,
        "Scholarships bookmarked by students inside Jomvera AI",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "Applications",
        sStats.totalApplications,
        "Total student scholarship applications tracked",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "Submitted / Won",
        sStats.submittedApplications,
        "Applications marked Submitted, Interview, or Awarded",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "Vault Docs",
        sStats.totalDocuments,
        "Private transcripts, CVs & supporting documents uploaded",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    lines.push("");
    lines.push(
      ["SECTION 2: VERIFIED SCHOLARSHIPS DIRECTORY"]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "ID",
        "Scholarship Title",
        "Sponsor",
        "Reward",
        "Funding Type",
        "Location",
        "Deadline",
        "Status",
        "Link Status",
        "Verified Source",
        "Last Verified At",
        "Official URL",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const o of scholarships) {
      lines.push(
        [
          o.id,
          o.title,
          o.sponsor || "",
          o.reward || "",
          formatFundingType(o.funding_type),
          o.location || "",
          o.deadline || "Check portal",
          o.archived_at ? "closed" : o.status || "open",
          o.link_status || "",
          o.verified_source ? "Yes" : "No",
          o.last_verified_at || "",
          o.external_url || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push(
      ["SECTION 3: STUDENT SCHOLARSHIP APPLICATIONS"]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push(
      [
        "Application ID",
        "Student Name",
        "Student Handle",
        "Scholarship",
        "Sponsor",
        "Status",
        "Progress %",
        "Deadline",
        "Submitted At",
        "Updated At",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const a of applications) {
      lines.push(
        [
          a.id,
          a.studentName || "Student",
          a.studentHandle ? `@${a.studentHandle}` : "",
          a.title,
          a.sponsor || "",
          (a.status || "saved").replace(/_/g, " "),
          Number(a.progressPct || 0),
          a.deadline || "Check portal",
          a.submittedAt || "",
          a.updatedAt || "",
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  } else if (payload.dataset === "investor" && payload.investorMetrics) {
    const m = payload.investorMetrics;
    const e = m.engagement;
    const r = m.revenue;

    lines.push(["JOMVERA RETENTION & INVESTOR METRICS REPORT"].map(escapeCsvCell).join(","));
    lines.push(
      ["Generated At", m.generatedAt, "Prepared By", payload.adminEmail]
        .map(escapeCsvCell)
        .join(",")
    );
    lines.push("");

    lines.push(["SECTION 1: ENGAGEMENT & RETENTION"].map(escapeCsvCell).join(","));
    lines.push(["Metric", "Value"].map(escapeCsvCell).join(","));
    lines.push(["Total Registered Users", e.totalUsers].map(escapeCsvCell).join(","));
    lines.push(["Verified Users", e.verifiedUsers].map(escapeCsvCell).join(","));
    lines.push(["DAU (24h)", e.dau].map(escapeCsvCell).join(","));
    lines.push(["WAU (7d)", e.wau].map(escapeCsvCell).join(","));
    lines.push(["MAU (30d)", e.mau].map(escapeCsvCell).join(","));
    lines.push(["DAU/MAU Stickiness %", `${e.stickinessPct.toFixed(1)}%`].map(escapeCsvCell).join(","));
    lines.push(["Returning Users (2+ Days)", `${e.returningUsers} (${e.returningUsersPct.toFixed(1)}%)`].map(escapeCsvCell).join(","));
    lines.push(["Repeat Jomvera AI Users", `${e.repeatAiUsers}/${e.totalAiUsers} (${e.repeatAiPct.toFixed(1)}%)`].map(escapeCsvCell).join(","));
    lines.push(["D1 Retention", e.d1RetentionPct !== null ? `${e.d1RetentionPct.toFixed(1)}% (n=${e.d1SampleSize})` : "Pending"].map(escapeCsvCell).join(","));
    lines.push(["D7 Retention", e.d7RetentionPct !== null ? `${e.d7RetentionPct.toFixed(1)}% (n=${e.d7SampleSize})` : "Pending"].map(escapeCsvCell).join(","));
    lines.push(["D30 Retention", e.d30RetentionPct !== null ? `${e.d30RetentionPct.toFixed(1)}% (n=${e.d30SampleSize})` : "Pending"].map(escapeCsvCell).join(","));

    lines.push("");
    lines.push(["SECTION 2: REVENUE & B2B PIPELINE"].map(escapeCsvCell).join(","));
    lines.push(["Metric", "Value"].map(escapeCsvCell).join(","));
    lines.push(["Live Confirmed Revenue (NGN)", r.liveRevenueNgn].map(escapeCsvCell).join(","));
    lines.push(["Live Successful Payments", r.livePaymentCount].map(escapeCsvCell).join(","));
    lines.push(["Live Paying Customers", r.livePayingCustomers].map(escapeCsvCell).join(","));
    lines.push(["Active Paid Subscriptions", r.activePaidSubscriptions].map(escapeCsvCell).join(","));
    lines.push(["Estimated MRR (NGN)", r.estimatedMrrNgn].map(escapeCsvCell).join(","));
    lines.push(["Test Payments Excluded (Count)", r.testPaymentCount].map(escapeCsvCell).join(","));
    lines.push(["Test Payments Excluded (NGN)", r.testRevenueNgn].map(escapeCsvCell).join(","));
    lines.push(["Partner Inquiries Total", r.partnerInquiriesTotal].map(escapeCsvCell).join(","));
    lines.push(["Partner Inquiries New", r.partnerInquiriesNew].map(escapeCsvCell).join(","));
    lines.push(["Partner Inquiries Contacted", r.partnerInquiriesContacted].map(escapeCsvCell).join(","));
    lines.push(["Partner Inquiries Closed", r.partnerInquiriesClosed].map(escapeCsvCell).join(","));
    lines.push(["Listed Businesses", r.totalBusinesses].map(escapeCsvCell).join(","));

    lines.push("");
    lines.push(["SECTION 3: WEEKLY COHORT RETENTION"].map(escapeCsvCell).join(","));
    lines.push(
      ["Cohort Week", "Signups", "D1 Retention", "D7 Retention", "D30 Retention", "Active Last 7d", "Active Last 7d %"]
        .map(escapeCsvCell)
        .join(",")
    );
    for (const c of m.cohorts) {
      lines.push(
        [
          c.label,
          c.signups,
          formatRetentionCell(c.d1Returned, c.d1Eligible, c.d1Pct),
          formatRetentionCell(c.d7Returned, c.d7Eligible, c.d7Pct),
          formatRetentionCell(c.d30Returned, c.d30Eligible, c.d30Pct),
          c.activeLast7d,
          `${c.activeLast7dPct.toFixed(1)}%`,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push(["SECTION 4: SCHOLARSHIP & JOMVERA AI FUNNEL"].map(escapeCsvCell).join(","));
    lines.push(["Stage", "Unique Users", "% of Signups"].map(escapeCsvCell).join(","));
    for (const f of m.funnel) {
      lines.push([f.stage, f.users, `${f.pctOfSignups.toFixed(1)}%`].map(escapeCsvCell).join(","));
    }

    lines.push("");
    lines.push(["SECTION 5: CAMPUS DISTRIBUTION"].map(escapeCsvCell).join(","));
    lines.push(["Campus / Community", "Users", "Share %"].map(escapeCsvCell).join(","));
    for (const c of m.topCampuses) {
      lines.push([c.campus, c.users, `${c.pctOfUsers.toFixed(1)}%`].map(escapeCsvCell).join(","));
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
          formatPlanTierLabel(s.plan_tier),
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

    if (
      payload.scholarshipStats ||
      (payload.scholarships && payload.scholarships.length > 0) ||
      (payload.scholarshipApplications &&
        payload.scholarshipApplications.length > 0)
    ) {
      const sStats = resolveScholarshipStats(payload);
      lines.push("");
      lines.push(
        ["SECTION 4: SCHOLARSHIPS & JOMVERA AI SUMMARY"]
          .map(escapeCsvCell)
          .join(",")
      );
      lines.push(["Metric", "Count"].map(escapeCsvCell).join(","));
      lines.push(["Open Verified", sStats.openScholarships].map(escapeCsvCell).join(","));
      lines.push(["Student Profiles", sStats.totalStudentProfiles].map(escapeCsvCell).join(","));
      lines.push(["Saved Opps", sStats.savedScholarships].map(escapeCsvCell).join(","));
      lines.push(["Applications", sStats.totalApplications].map(escapeCsvCell).join(","));
      lines.push(["Submitted / Won", sStats.submittedApplications].map(escapeCsvCell).join(","));
      lines.push(["Vault Docs", sStats.totalDocuments].map(escapeCsvCell).join(","));

      lines.push("");
      lines.push(["VERIFIED SCHOLARSHIPS"].map(escapeCsvCell).join(","));
      lines.push(
        ["Title", "Sponsor", "Reward", "Funding", "Location", "Deadline", "Link Status", "Last Verified", "Official URL"]
          .map(escapeCsvCell)
          .join(",")
      );
      for (const o of payload.scholarships || []) {
        lines.push(
          [
            o.title,
            o.sponsor || "",
            o.reward || "",
            formatFundingType(o.funding_type),
            o.location || "",
            o.deadline || "Check portal",
            o.archived_at ? "closed" : o.link_status || o.status || "open",
            o.last_verified_at || "",
            o.external_url || "",
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }

      lines.push("");
      lines.push(["STUDENT SCHOLARSHIP APPLICATIONS"].map(escapeCsvCell).join(","));
      lines.push(
        ["Student", "Username", "Scholarship", "Sponsor", "Status", "Progress %", "Deadline", "Submitted At"]
          .map(escapeCsvCell)
          .join(",")
      );
      for (const a of payload.scholarshipApplications || []) {
        lines.push(
          [
            a.studentName || "Student",
            a.studentHandle ? `@${a.studentHandle}` : "",
            a.title,
            a.sponsor || "",
            (a.status || "saved").replace(/_/g, " "),
            Number(a.progressPct || 0),
            a.deadline || "Check portal",
            a.submittedAt || "",
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    }

    if (payload.investorMetrics) {
      const m = payload.investorMetrics;
      lines.push("");
      lines.push(["SECTION 5: RETENTION & INVESTOR METRICS"].map(escapeCsvCell).join(","));
      lines.push(["Metric", "Value"].map(escapeCsvCell).join(","));
      lines.push(["DAU (24h)", m.engagement.dau].map(escapeCsvCell).join(","));
      lines.push(["WAU (7d)", m.engagement.wau].map(escapeCsvCell).join(","));
      lines.push(["MAU (30d)", m.engagement.mau].map(escapeCsvCell).join(","));
      lines.push(["DAU/MAU Stickiness %", `${m.engagement.stickinessPct.toFixed(1)}%`].map(escapeCsvCell).join(","));
      lines.push(["D7 Retention", m.engagement.d7RetentionPct !== null ? `${m.engagement.d7RetentionPct.toFixed(1)}%` : "Pending"].map(escapeCsvCell).join(","));
      lines.push(["Live Revenue (NGN)", m.revenue.liveRevenueNgn].map(escapeCsvCell).join(","));
      lines.push(["Estimated MRR (NGN)", m.revenue.estimatedMrrNgn].map(escapeCsvCell).join(","));
      lines.push(["Test Payments Excluded (Count)", m.revenue.testPaymentCount].map(escapeCsvCell).join(","));
    }
  }

  const fileSlug =
    payload.dataset === "all" ? "complete-platform" : payload.dataset;
  const filename = `jomvera-${fileSlug}-report-${dateStamp}.csv`;
  triggerCsvDownload(filename, lines.join("\r\n"));
  return filename;
}
