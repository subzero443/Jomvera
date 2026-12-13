import {
  ALL_NIGERIA_CAMPUSES_VALUE,
  type SponsoredAdDestinationType,
  type SponsoredAdStatus,
} from "@/types/database";

export function normalizeTargetCampusInput(rawInput: unknown): {
  label: string;
  campuses: string[];
} {
  const raw = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!raw) {
    return {
      label: ALL_NIGERIA_CAMPUSES_VALUE,
      campuses: [ALL_NIGERIA_CAMPUSES_VALUE],
    };
  }

  const parts = Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => item.trim().slice(0, 64))
        .filter((item) => item.length > 0)
    )
  ).slice(0, 10);

  if (parts.length === 0) {
    return {
      label: ALL_NIGERIA_CAMPUSES_VALUE,
      campuses: [ALL_NIGERIA_CAMPUSES_VALUE],
    };
  }

  if (
    parts.some(
      (item) =>
        item.toLowerCase() === ALL_NIGERIA_CAMPUSES_VALUE.toLowerCase() ||
        item.toLowerCase() === "all campuses" ||
        item.toLowerCase() === "all"
    )
  ) {
    return {
      label: ALL_NIGERIA_CAMPUSES_VALUE,
      campuses: [ALL_NIGERIA_CAMPUSES_VALUE],
    };
  }

  return {
    label: parts.join(", ").slice(0, 120),
    campuses: parts,
  };
}

export function normalizeDestinationUrl(
  type: SponsoredAdDestinationType,
  rawInput: string,
  brandName?: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: "Add a website URL, WhatsApp number/link, or contact link.",
    };
  }

  if (type === "whatsapp") {
    if (/^https?:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(trimmed)) {
      return { ok: true, url: trimmed };
    }
    let digits = trimmed.replace(/[^0-9]/g, "");
    if (digits.startsWith("0") && digits.length === 11) {
      digits = `234${digits.slice(1)}`;
    }
    if (digits.length < 10 || digits.length > 15) {
      return {
        ok: false,
        error:
          "Enter a valid WhatsApp phone number (e.g. 08031234567 or +2348031234567) or wa.me link.",
      };
    }
    const greeting = brandName?.trim()
      ? `Hello ${brandName.trim()}, I saw your Sponsored Ad on Jomvera!`
      : "Hello, I saw your Sponsored Ad on Jomvera!";
    return {
      ok: true,
      url: `https://wa.me/${digits}?text=${encodeURIComponent(greeting)}`,
    };
  }

  if (type === "contact") {
    if (/^(mailto:|tel:)/i.test(trimmed)) {
      return { ok: true, url: trimmed };
    }
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return { ok: true, url: `mailto:${trimmed}` };
    }
    if (/^\+?[0-9\s\-()]{7,18}$/.test(trimmed)) {
      const cleaned = trimmed.replace(/[^\d+]/g, "");
      return { ok: true, url: `tel:${cleaned}` };
    }
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    try {
      const parsed = new URL(withProtocol);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return { ok: false, error: "Enter a valid contact link, email, or phone number." };
      }
      return { ok: true, url: parsed.toString() };
    } catch {
      return {
        ok: false,
        error: "Enter a valid contact link, email address, or phone number.",
      };
    }
  }

  // Website link
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      !parsed.hostname.includes(".")
    ) {
      return {
        ok: false,
        error: "Enter a valid website address (e.g. https://yourbrand.com).",
      };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return {
      ok: false,
      error: "Enter a valid website address (e.g. https://yourbrand.com).",
    };
  }
}

export function getDefaultCtaLabel(type: SponsoredAdDestinationType): string {
  switch (type) {
    case "whatsapp":
      return "Chat on WhatsApp";
    case "contact":
      return "Contact Business";
    default:
      return "Visit Website";
  }
}

export function formatAdFormatLabel(
  format: string
): "Sponsored Post" | "Promotional Video" | "Campus Campaign" | "Event Promotion" {
  switch (format) {
    case "promotional_video":
      return "Promotional Video";
    case "campus_campaign":
    case "featured_business":
      return "Campus Campaign";
    case "event_promotion":
      return "Event Promotion";
    default:
      return "Sponsored Post";
  }
}

export function isCampaignPausable(status: SponsoredAdStatus): boolean {
  return status === "active";
}

export function isCampaignResumable(
  status: SponsoredAdStatus,
  endsAt?: string | null
): boolean {
  if (status !== "paused") return false;
  if (!endsAt) return true;
  return new Date(endsAt).getTime() > Date.now();
}

export function isCampaignCancellable(status: SponsoredAdStatus): boolean {
  return (
    status === "active" ||
    status === "paused" ||
    status === "pending_payment" ||
    status === "pending_review"
  );
}

export function computeCtrPercent(impressions: number, clicks: number): string {
  if (!impressions || impressions <= 0) return "0.0%";
  return `${((clicks / impressions) * 100).toFixed(1)}%`;
}
