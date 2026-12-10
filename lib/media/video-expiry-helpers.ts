import {
  MEDIA_CONFIG,
  VIDEO_EXPIRY_OPTIONS,
  type VideoDeletionStatus,
  type VideoExpiryOption,
  type VideoExpiryOptionConfig,
} from "@/lib/media-config";

const VALID_EXPIRY_IDS = new Set<string>(
  VIDEO_EXPIRY_OPTIONS.map((option) => option.id)
);

export function isValidVideoExpiryOption(
  value: unknown
): value is VideoExpiryOption {
  return typeof value === "string" && VALID_EXPIRY_IDS.has(value);
}

export function getVideoExpiryOptionConfig(
  option: VideoExpiryOption = MEDIA_CONFIG.video.defaultExpiryOption
): VideoExpiryOptionConfig {
  return (
    VIDEO_EXPIRY_OPTIONS.find((item) => item.id === option) ||
    VIDEO_EXPIRY_OPTIONS[VIDEO_EXPIRY_OPTIONS.length - 1]
  );
}

/**
 * Computes an authoritative UTC expiration timestamp from a chosen option.
 * Always called server-side when publishing a video post; also used client-side
 * solely for previewing the expected expiry date before publishing.
 */
export function computeVideoExpiresAt(
  option: VideoExpiryOption,
  fromDate: Date = new Date()
): string {
  const config = getVideoExpiryOptionConfig(option);
  return new Date(fromDate.getTime() + config.hours * 3600 * 1000).toISOString();
}

export interface RemainingAvailabilityInfo {
  label: string;
  hoursRemainingLabel: string;
  totalHoursRemaining: number;
  isExpired: boolean;
  isUrgent: boolean;
}

/**
 * Formats remaining availability for display to the post owner.
 * Note: this is display-only; real expiry enforcement happens server-side in
 * PostgreSQL RLS, API queries, and Supabase Cron cleanup.
 */
export function formatRemainingAvailability(
  expiresAtIso?: string | null,
  nowMs: number = Date.now()
): RemainingAvailabilityInfo | null {
  if (!expiresAtIso) return null;
  const expiresMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expiresMs)) return null;

  const remainingMs = expiresMs - nowMs;
  if (remainingMs <= 0) {
    return {
      label: "Expired",
      hoursRemainingLabel: "Expired",
      totalHoursRemaining: 0,
      isExpired: true,
      isUrgent: true,
    };
  }

  const totalMinutes = Math.ceil(remainingMs / 60_000);
  const totalHours = Math.floor(totalMinutes / 60);
  const totalHoursCeil = Math.ceil(remainingMs / 3_600_000);
  const days = Math.floor(totalHours / 24);
  const remainingHours = totalHours % 24;
  const remainingMinutes = totalMinutes % 60;

  if (days >= 1) {
    return {
      label:
        remainingHours > 0
          ? `Expires in ${days}d ${remainingHours}h`
          : `Expires in ${days}d`,
      hoursRemainingLabel: `${totalHoursCeil} hrs remaining (${days}d ${remainingHours}h)`,
      totalHoursRemaining: totalHoursCeil,
      isExpired: false,
      isUrgent: false,
    };
  }

  if (totalHours >= 1) {
    return {
      label:
        remainingMinutes > 0 && totalHours < 6
          ? `Expires in ${totalHours}h ${remainingMinutes}m`
          : `Expires in ${totalHours}h`,
      hoursRemainingLabel:
        totalHours === 1
          ? remainingMinutes > 0
            ? `1 hr ${remainingMinutes}m remaining`
            : "1 hr remaining"
          : `${totalHours} hrs remaining`,
      totalHoursRemaining: totalHours,
      isExpired: false,
      isUrgent: totalHours <= 6,
    };
  }

  return {
    label: totalMinutes <= 1 ? "Expires in <1m" : `Expires in ${totalMinutes}m`,
    hoursRemainingLabel:
      totalMinutes <= 1
        ? "Less than 1 min remaining"
        : `${totalMinutes} mins remaining`,
    totalHoursRemaining: 0,
    isExpired: false,
    isUrgent: true,
  };
}

export function formatExpiryPreview(
  option: VideoExpiryOption,
  fromDate: Date = new Date()
): { durationLabel: string; expiresAtFormatted: string; expiresAtIso: string } {
  const config = getVideoExpiryOptionConfig(option);
  const expiresAtIso = computeVideoExpiresAt(option, fromDate);
  const expiresDate = new Date(expiresAtIso);
  const expiresAtFormatted = expiresDate.toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return {
    durationLabel: config.label,
    expiresAtFormatted,
    expiresAtIso,
  };
}

export function isPostExpired(post: {
  expiresAt?: string | null;
  expiredAt?: string | null;
  deletionStatus?: VideoDeletionStatus | null;
}): boolean {
  if (post.expiredAt) return true;
  if (post.deletionStatus && post.deletionStatus !== "active") return true;
  if (post.expiresAt) {
    const expiresMs = Date.parse(post.expiresAt);
    if (Number.isFinite(expiresMs) && expiresMs <= Date.now()) {
      return true;
    }
  }
  return false;
}
