"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import JomveraLogo from "@/components/JomveraLogo";
import { MEDIA_CONFIG, formatFileSize } from "@/lib/media-config";
import {
  ALL_NIGERIA_CAMPUSES_VALUE,
  SPONSORED_AD_CAMPAIGN_IDS,
  SPONSORED_AD_CAMPAIGNS,
  SPONSORED_AD_CAMPUSES,
  type SponsoredAdCampaignId,
  type SponsoredAdCampaignRecord,
  type SponsoredAdDestinationType,
  type SponsoredAdStatus,
} from "@/types/database";
import {
  computeCtrPercent,
  getDefaultCtaLabel,
  isCampaignCancellable,
  isCampaignPausable,
  isCampaignResumable,
  normalizeDestinationUrl,
  normalizeTargetCampusInput,
} from "@/lib/sponsored-ads";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Film,
  Globe,
  Heart,
  ImagePlus,
  Link2,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Pause,
  Phone,
  Play,
  Printer,
  ReceiptText,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";

type AdsTab = "create" | "campaigns" | "history";

type SummaryStats = {
  totalImpressions: number;
  totalClicks: number;
  totalEngagements: number;
  totalSpend: number;
  activeCount: number;
};

interface SponsoredAdsManagerProps {
  initialCampaignPlan?: SponsoredAdCampaignId;
  initialTab?: AdsTab;
  callbackPath?: string;
}

const STATUS_BADGE_MAP: Record<
  SponsoredAdStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
  paused: {
    label: "Paused",
    className: "bg-amber-100 text-amber-900 border-amber-200",
  },
  pending_payment: {
    label: "Pending Payment",
    className: "bg-orange-100 text-orange-900 border-orange-200",
  },
  pending_review: {
    label: "In Review",
    className: "bg-sky-100 text-sky-900 border-sky-200",
  },
  completed: {
    label: "Completed",
    className: "bg-neutral-100 text-neutral-700 border-neutral-200",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-rose-100 text-rose-800 border-rose-200",
  },
  draft: {
    label: "Draft",
    className: "bg-neutral-100 text-neutral-600 border-neutral-200",
  },
};

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function SponsoredAdsManager({
  initialCampaignPlan = "PROMO_7_DAYS",
  initialTab = "create",
  callbackPath = "/discover",
}: SponsoredAdsManagerProps) {
  const [activeTab, setActiveTab] = useState<AdsTab>(initialTab);
  const [campaigns, setCampaigns] = useState<SponsoredAdCampaignRecord[]>([]);
  const [summary, setSummary] = useState<SummaryStats>({
    totalImpressions: 0,
    totalClicks: 0,
    totalEngagements: 0,
    totalSpend: 0,
    activeCount: 0,
  });
  const [loadingCampaigns, setLoadingCampaigns] = useState(true);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionBanner, setActionBanner] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyCampaignId, setBusyCampaignId] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState("");
  const [verifyingRef, setVerifyingRef] = useState("");
  const [receiptCampaign, setReceiptCampaign] =
    useState<SponsoredAdCampaignRecord | null>(null);

  // Ad Composer Form State
  const [brandName, setBrandName] = useState("");
  const [adFormat, setAdFormat] = useState<
    | "sponsored_post"
    | "promotional_video"
    | "featured_business"
    | "event_promotion"
    | "campus_campaign"
  >("sponsored_post");
  const [caption, setCaption] = useState("");
  const [targetCampus, setTargetCampus] = useState<string>(
    ALL_NIGERIA_CAMPUSES_VALUE
  );
  const [campaignPlanId, setCampaignPlanId] =
    useState<SponsoredAdCampaignId>(initialCampaignPlan);
  const [destinationType, setDestinationType] =
    useState<SponsoredAdDestinationType>("whatsapp");
  const [destinationInput, setDestinationInput] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Chat on WhatsApp");
  const [billingEmail, setBillingEmail] = useState("");

  // Media Upload (Image or Video -> /api/ads/media -> Supabase Storage sponsored-ads-media)
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [mediaType, setMediaType] = useState<"none" | "image" | "video">(
    "none"
  );
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaStoragePath, setMediaStoragePath] = useState("");
  const [mediaFileName, setMediaFileName] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [mediaNotice, setMediaNotice] = useState("");
  const [refreshingMetrics, setRefreshingMetrics] = useState(false);

  // Preview Before Payment Modal
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [composerError, setComposerError] = useState("");

  const selectedPlan = SPONSORED_AD_CAMPAIGNS[campaignPlanId];

  const loadCampaigns = useCallback(async (showFeedback = false) => {
    setLoadingCampaigns(true);
    if (showFeedback) {
      setRefreshingMetrics(true);
      setActionError("");
    }
    setLoadError("");
    try {
      const res = await fetch("/api/ads", { cache: "no-store" });
      if (res.status === 401) {
        setNeedsSignIn(true);
        setLoadingCampaigns(false);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to load your ad campaigns.");
      }
      setNeedsSignIn(false);
      const nextCampaigns: SponsoredAdCampaignRecord[] = Array.isArray(
        data.campaigns
      )
        ? data.campaigns
        : [];
      setCampaigns(nextCampaigns);
      if (data.summary) setSummary(data.summary);
      if (showFeedback) {
        const s = data.summary as SummaryStats | undefined;
        setActionBanner(
          `Metrics refreshed — ${s?.activeCount ?? 0} active campaign${
            (s?.activeCount ?? 0) === 1 ? "" : "s"
          }, ${(s?.totalImpressions ?? 0).toLocaleString()} impressions, ${(
            s?.totalClicks ?? 0
          ).toLocaleString()} clicks.`
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Unable to load your ad campaigns.";
      setLoadError(message);
      if (showFeedback) {
        setActionError(message);
      }
    } finally {
      setLoadingCampaigns(false);
      setRefreshingMetrics(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const res = await fetch("/api/ads", { cache: "no-store" });
        if (!active) return;
        if (res.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          throw new Error(data.error || "Unable to load your ad campaigns.");
        }
        setNeedsSignIn(false);
        setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
        if (data.summary) setSummary(data.summary);
      } catch (err: unknown) {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Unable to load your ad campaigns."
          );
        }
      } finally {
        if (active) setLoadingCampaigns(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const loadProfileDefaults = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) return;
        const json: {
          profile?: { email?: string | null; full_name?: string | null };
        } = await res.json();
        if (!active) return;
        if (json.profile?.email) {
          setBillingEmail((prev) => prev || json.profile?.email || "");
        }
        if (json.profile?.full_name) {
          setBrandName((prev) => prev || json.profile?.full_name || "");
        }
      } catch {
        // Ignore unauthenticated state
      }
    };
    void loadProfileDefaults();
    return () => {
      active = false;
    };
  }, []);

  // Verify Paystack Sponsored Ads redirect callback (?payment=success&reference=...&purpose=promoted_post)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference");
    const purpose = params.get("purpose");
    if (!reference || purpose !== "promoted_post") return;

    let active = true;
    const verifyAdPayment = async () => {
      try {
        const res = await fetch(
          `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error || "Unable to verify your Sponsored Ad payment."
          );
        }
        if (!active) return;
        setActionBanner(
          data.message ||
            "Payment verified! Your Sponsored Ad campaign is now live on campus feeds."
        );
        setActiveTab("campaigns");
        await loadCampaigns();
      } catch (err: unknown) {
        if (active) {
          setActionError(
            err instanceof Error
              ? err.message
              : "Unable to verify Sponsored Ad payment."
          );
        }
      } finally {
        if (active) {
          params.delete("reference");
          params.delete("payment");
          params.delete("purpose");
          const query = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${query ? `?${query}` : ""}`
          );
        }
      }
    };

    void verifyAdPayment();
    return () => {
      active = false;
    };
  }, [loadCampaigns]);

  const handleSelectDestinationType = (nextType: SponsoredAdDestinationType) => {
    const previousDefault = getDefaultCtaLabel(destinationType);
    setDestinationType(nextType);
    if (!ctaLabel.trim() || ctaLabel === previousDefault) {
      setCtaLabel(getDefaultCtaLabel(nextType));
    }
  };

  const handleMediaFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setMediaError("");
    const isImage = (
      MEDIA_CONFIG.sponsoredAds.acceptedImageMimeTypes as readonly string[]
    ).includes(file.type);
    const isVideo = (
      MEDIA_CONFIG.sponsoredAds.acceptedVideoMimeTypes as readonly string[]
    ).includes(file.type);

    if (!isImage && !isVideo) {
      setMediaError(
        "Unsupported file type. Upload a JPG, PNG, WebP, GIF image or MP4, WebM, MOV video."
      );
      return;
    }

    if (isImage && file.size > MEDIA_CONFIG.sponsoredAds.imageMaxSizeBytes) {
      setMediaError(
        `Images must be ${MEDIA_CONFIG.sponsoredAds.imageMaxSizeMB} MB or smaller (selected: ${formatFileSize(file.size)}).`
      );
      return;
    }

    if (isVideo && file.size > MEDIA_CONFIG.sponsoredAds.videoMaxSizeBytes) {
      setMediaError(
        `Videos must be ${MEDIA_CONFIG.sponsoredAds.videoMaxSizeMB} MB or smaller (selected: ${formatFileSize(file.size)}).`
      );
      return;
    }

    setUploadingMedia(true);
    setMediaNotice("");
    try {
      const formData = new FormData();
      formData.append("file", file);

      const uploadRes = await fetch("/api/ads/media", {
        method: "POST",
        body: formData,
      });
      const uploadJson = await uploadRes.json().catch(() => ({}));

      if (!uploadRes.ok || !uploadJson.mediaUrl) {
        throw new Error(
          uploadJson.error || "Failed to upload Sponsored Ad media."
        );
      }

      const uploadedType: "image" | "video" =
        uploadJson.mediaType === "video" ? "video" : "image";
      setMediaType(uploadedType);
      setMediaUrl(uploadJson.mediaUrl);
      setMediaStoragePath(uploadJson.storagePath || "");
      setMediaFileName(`${file.name} (${formatFileSize(file.size)})`);
      setMediaNotice(
        uploadJson.message ||
          (uploadedType === "video"
            ? "Video uploaded and attached to your ad preview."
            : "Image uploaded and attached to your ad preview.")
      );
      if (uploadedType === "video" && adFormat === "sponsored_post") {
        setAdFormat("promotional_video");
      }
    } catch (err: unknown) {
      setMediaError(
        err instanceof Error ? err.message : "Failed to upload ad media."
      );
    } finally {
      setUploadingMedia(false);
      if (imageInputRef.current) {
        imageInputRef.current.value = "";
      }
      if (videoInputRef.current) {
        videoInputRef.current.value = "";
      }
    }
  };

  const clearMedia = () => {
    setMediaType("none");
    setMediaUrl("");
    setMediaStoragePath("");
    setMediaFileName("");
    setMediaError("");
    setMediaNotice("");
  };

  const normalizedDestPreview = useMemo(() => {
    if (!destinationInput.trim()) return null;
    return normalizeDestinationUrl(destinationType, destinationInput, brandName);
  }, [destinationType, destinationInput, brandName]);

  const validateBeforePreview = (): boolean => {
    setComposerError("");
    if (!brandName.trim()) {
      setComposerError("Enter your business or brand name.");
      return false;
    }
    if (!caption.trim()) {
      setComposerError("Write an advertisement caption for students.");
      return false;
    }
    if (!targetCampus.trim()) {
      setComposerError(
        "Select a target campus in Nigeria or enter a campus name."
      );
      return false;
    }
    const dest = normalizeDestinationUrl(
      destinationType,
      destinationInput,
      brandName
    );
    if (!dest.ok) {
      setComposerError(dest.error);
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail.trim())) {
      setComposerError("Enter a valid billing email address for Paystack.");
      return false;
    }
    return true;
  };

  const handleOpenPreview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateBeforePreview()) return;
    setPreviewModalOpen(true);
  };

  const handlePayWithPaystack = async () => {
    if (!validateBeforePreview() || checkoutBusy) return;
    setCheckoutBusy(true);
    setComposerError("");

    try {
      const normalizedCampus = normalizeTargetCampusInput(targetCampus);
      const response = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "promoted_post",
          campaignPlanId,
          adFormat,
          brandName: brandName.trim(),
          targetCampus: normalizedCampus.label,
          caption: caption.trim(),
          mediaUrl: mediaUrl.trim() || null,
          mediaType,
          mediaStoragePath: mediaStoragePath || null,
          destinationType,
          destinationUrl: destinationInput.trim(),
          ctaLabel: ctaLabel.trim() || getDefaultCtaLabel(destinationType),
          billingEmail: billingEmail.trim(),
          callbackPath,
        }),
      });
      const data = await response.json();

      if (response.status === 401) {
        throw new Error("Sign in to pay for and launch your Sponsored Ad.");
      }

      if (!response.ok) {
        throw new Error(
          data.error || "Unable to initialize Paystack checkout."
        );
      }

      if (typeof data.authorization_url !== "string") {
        throw new Error("Paystack did not return a checkout URL.");
      }

      window.location.assign(data.authorization_url);
    } catch (err: unknown) {
      setComposerError(
        err instanceof Error
          ? err.message
          : "Unable to start Paystack checkout."
      );
      setPreviewModalOpen(false);
    } finally {
      setCheckoutBusy(false);
    }
  };

  const handleCampaignAction = async (
    campaignId: string,
    action: "pause" | "resume" | "cancel"
  ) => {
    setBusyCampaignId(campaignId);
    setActionError("");
    setActionBanner("");
    try {
      const res = await fetch(`/api/ads/${encodeURIComponent(campaignId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Unable to ${action} this campaign.`);
      }
      setConfirmCancelId("");
      setActionBanner(data.message || "Campaign updated.");
      await loadCampaigns();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : `Unable to ${action} campaign.`
      );
    } finally {
      setBusyCampaignId("");
    }
  };

  const handleManualVerify = async (reference: string) => {
    setVerifyingRef(reference);
    setActionError("");
    setActionBanner("");
    try {
      const res = await fetch(
        `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to verify this payment yet.");
      }
      setActionBanner(
        data.message || "Payment verified and Sponsored Ad activated!"
      );
      await loadCampaigns();
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Unable to verify payment."
      );
    } finally {
      setVerifyingRef("");
    }
  };

  const renderLiveAdPreviewCard = (compact = false) => {
    const resolvedCta =
      ctaLabel.trim() || getDefaultCtaLabel(destinationType);
    const destDisplay =
      normalizedDestPreview && normalizedDestPreview.ok
        ? normalizedDestPreview.url
        : destinationInput.trim() || "Add your website, WhatsApp or contact link";

    const resolvedCampusDisplay =
      normalizeTargetCampusInput(targetCampus).label;

    return (
      <div className="jomvera-sponsored-post overflow-hidden rounded-3xl border border-amber-300 bg-amber-50/35 shadow-xs">
        {/* Mandatory Visible Sponsored Label Bar */}
        <div className="jomvera-sponsored-banner flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 bg-amber-50 px-4 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-950">
            <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
              Sponsored
            </span>
            <Megaphone className="h-3.5 w-3.5 text-[#E5A00D]" />
          </span>
          <span className="inline-flex max-w-full items-center gap-1 font-bold text-amber-800">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{resolvedCampusDisplay}</span>
          </span>
        </div>

        <div className={compact ? "p-4" : "p-5"}>
          {/* Advertiser Header */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-xs font-black text-[#FCBC0C]">
              {(brandName.trim() || "JB").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-extrabold text-neutral-950">
                  {brandName.trim() || "Your Business Name"}
                </p>
                <VerifiedTick variant="business" className="h-4 w-4" />
              </div>
              <p className="truncate text-[11px] font-semibold text-neutral-500">
                Sponsored · {resolvedCampusDisplay} · {selectedPlan.label}
              </p>
            </div>
          </div>

          {/* Caption */}
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-neutral-900">
            {caption.trim() ||
              "Your sponsored caption, offer details, and campus call-to-action will appear here exactly as students see it."}
          </p>

          {/* Uploaded Image or Video Preview */}
          {mediaUrl && mediaType === "image" && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mediaUrl}
                alt="Sponsored ad preview"
                className="max-h-72 w-full object-cover"
              />
            </div>
          )}

          {mediaUrl && mediaType === "video" && (
            <div className="relative mt-3 overflow-hidden rounded-2xl border border-neutral-200 bg-black">
              <video
                src={mediaUrl}
                controls
                playsInline
                className="max-h-72 w-full object-contain"
              />
              <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-neutral-950/80 px-2.5 py-1 text-[10px] font-bold text-[#FCBC0C]">
                <Play className="h-3 w-3 fill-[#FCBC0C]" />
                <span>Sponsored Video</span>
              </span>
            </div>
          )}

          {/* Destination CTA Bar */}
          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-neutral-950">
                {resolvedCta}
              </p>
              <p className="truncate text-[10px] text-neutral-500">
                {destDisplay}
              </p>
            </div>
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-[#FCBC0C]">
              <ArrowUpRight className="h-3.5 w-3.5" />
            </span>
          </div>

          {/* Preview Engagement Strip */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/60 pt-2.5 text-[11px] font-semibold text-neutral-500">
            <span className="inline-flex items-center gap-1">
              <Heart className="h-3.5 w-3.5" /> 0
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3.5 w-3.5" /> 0
            </span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <Eye className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Live on {resolvedCampusDisplay}</span>
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 overflow-x-hidden sm:space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-start sm:gap-4 sm:p-6">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
            <Megaphone className="h-3.5 w-3.5 text-[#E5A00D]" />
            <span>Jomvera Sponsored Ads</span>
          </span>
          <h2 className="mt-2 text-lg font-black leading-snug tracking-tight text-neutral-950 sm:mt-2.5 sm:text-2xl">
            Promote your brand, products &amp; events to students
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-neutral-600 sm:text-sm">
            Create image or video ads, target <strong>CAMPUS</strong>, preview
            before paying, track impressions &amp; clicks, pause or cancel
            campaigns, and view receipts.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={refreshingMetrics}
            onClick={() => void loadCampaigns(true)}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2 text-xs font-bold text-neutral-700 transition hover:border-neutral-400 disabled:opacity-60 sm:w-auto"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshingMetrics ? "animate-spin text-[#E5A00D]" : ""}`}
            />
            <span>{refreshingMetrics ? "Refreshing..." : "Refresh Metrics"}</span>
          </button>
        </div>
      </div>

      {/* Global Status Alerts */}
      {needsSignIn && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
          <span>
            Sign in to upload media, launch Paystack-backed Sponsored Ads, and
            monitor your campaign metrics &amp; receipts.
          </span>
          <Link
            href={`/login?redirect=${encodeURIComponent(callbackPath)}`}
            className="rounded-full bg-neutral-950 px-4 py-1.5 text-xs font-extrabold text-white"
          >
            Sign in
          </Link>
        </div>
      )}

      {actionBanner && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{actionBanner}</span>
        </div>
      )}

      {(actionError || loadError) && (
        <p
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          {actionError || loadError}
        </p>
      )}

      {/* KPI Metrics Overview */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <div className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500">
            <Eye className="h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
            <span className="truncate">Impressions</span>
          </p>
          <p className="mt-1 truncate text-xl font-black text-neutral-950 sm:mt-1.5 sm:text-2xl">
            {summary.totalImpressions.toLocaleString()}
          </p>
          <p className="mt-0.5 truncate text-[10px] font-semibold text-neutral-500">
            {summary.activeCount} active campaign
            {summary.activeCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500">
            <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
            <span className="truncate">Link Clicks</span>
          </p>
          <p className="mt-1 truncate text-xl font-black text-neutral-950 sm:mt-1.5 sm:text-2xl">
            {summary.totalClicks.toLocaleString()}
          </p>
          <p className="mt-0.5 truncate text-[10px] font-semibold text-emerald-700">
            CTR {computeCtrPercent(summary.totalImpressions, summary.totalClicks)}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500">
            <Heart className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            <span className="truncate">Engagement</span>
          </p>
          <p className="mt-1 truncate text-xl font-black text-neutral-950 sm:mt-1.5 sm:text-2xl">
            {summary.totalEngagements.toLocaleString()}
          </p>
          <p className="mt-0.5 truncate text-[10px] font-semibold text-neutral-500">
            Likes, comments &amp; shares
          </p>
        </div>

        <div className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500">
            <CreditCard className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span className="truncate">Total Ad Spend</span>
          </p>
          <p className="mt-1 truncate text-xl font-black text-neutral-950 sm:mt-1.5 sm:text-2xl">
            ₦{summary.totalSpend.toLocaleString("en-NG")}
          </p>
          <p className="mt-0.5 truncate text-[10px] font-semibold text-neutral-500">
            {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"} total
          </p>
        </div>
      </div>

      {/* Sub-Navigation Tabs: Create Ad | Campaigns | History & Receipts */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-neutral-200 bg-white p-1.5 sm:gap-1.5">
        {(
          [
            { id: "create", label: "Create Ad", icon: Sparkles },
            {
              id: "campaigns",
              label: `Campaigns (${campaigns.length})`,
              icon: BarChart3,
            },
            { id: "history", label: "History & Receipts", icon: ReceiptText },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-xs ${
                active
                  ? "bg-neutral-950 text-white shadow-xs"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-[#FCBC0C]" : "text-neutral-400"
                }`}
              />
              <span className="max-w-full whitespace-normal sm:truncate">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CREATE SPONSORED AD WITH LIVE PREVIEW BEFORE PAYMENT         */}
      {/* =================================================================== */}
      {activeTab === "create" && (
        <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
          <form
            onSubmit={handleOpenPreview}
            className="min-w-0 space-y-5 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-6 lg:col-span-7"
          >
            <div>
              <h3 className="text-base font-extrabold text-neutral-950">
                1. Ad Details &amp; Media
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500">
                Upload a promotional image or video and write your student offer.
              </p>
            </div>

            {composerError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
              >
                {composerError}
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                  Brand / Business Name
                </span>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Bukka Express FUTA"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                  Ad Format
                </span>
                <select
                  value={adFormat}
                  onChange={(e) =>
                    setAdFormat(e.target.value as typeof adFormat)
                  }
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-neutral-950 focus:bg-white"
                >
                  <option value="sponsored_post">Sponsored (Image/Text)</option>
                  <option value="promotional_video">Promotional Video Ad</option>
                  <option value="event_promotion">Event Promotion</option>
                  <option value="campus_campaign">Campus Brand Campaign</option>
                  <option value="featured_business">Featured Business Ad</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                Advertisement Caption
              </span>
              <textarea
                rows={3}
                required
                maxLength={1000}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Tell students across campus about your product, discount, service, or event..."
                className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
              />
            </label>

            {/* Image & Video Uploader */}
            <div className="space-y-3 rounded-2xl border border-dashed border-neutral-300 bg-[#FAFAF8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-neutral-900">
                  <ImagePlus className="h-4 w-4 text-[#C98E00]" />
                  <Film className="h-4 w-4 text-[#C98E00]" />
                  <span>Creative Media (Image or Video Ad)</span>
                </div>
                <span className="text-[11px] font-medium text-neutral-500">
                  Image ≤ {MEDIA_CONFIG.sponsoredAds.imageMaxSizeMB} MB · Video ≤{" "}
                  {MEDIA_CONFIG.sponsoredAds.videoMaxSizeMB} MB
                </span>
              </div>

              <p className="text-[11px] leading-relaxed text-neutral-600">
                Upload an <strong>image banner</strong> for the Campus Feed or a{" "}
                <strong>promotional video (MP4 / WebM / MOV)</strong> that plays
                both in the Campus Feed and inside the swipeable Video Player.
              </p>

              <input
                ref={imageInputRef}
                type="file"
                accept={MEDIA_CONFIG.sponsoredAds.acceptedImageMimeTypes.join(",")}
                onChange={(e) => void handleMediaFileChange(e)}
                className="hidden"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept={MEDIA_CONFIG.sponsoredAds.acceptedVideoMimeTypes.join(",")}
                onChange={(e) => void handleMediaFileChange(e)}
                className="hidden"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => imageInputRef.current?.click()}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-extrabold transition disabled:opacity-60 ${
                    mediaType === "image" && mediaUrl
                      ? "border-[#C98E00] bg-[#F5B800] text-neutral-950 shadow-xs"
                      : "border-neutral-200 bg-white text-neutral-900 hover:border-[#F5B800] hover:bg-[#F5B800]/15 hover:text-[#C98E00]"
                  }`}
                >
                  {uploadingMedia ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ImagePlus className="h-4 w-4" />
                  )}
                  <span>
                    {mediaType === "image" && mediaUrl
                      ? "Replace Ad Image"
                      : "Upload Ad Image"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={uploadingMedia}
                  onClick={() => videoInputRef.current?.click()}
                  className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-extrabold transition disabled:opacity-60 ${
                    mediaType === "video" && mediaUrl
                      ? "border-[#C98E00] bg-[#F5B800] text-neutral-950 shadow-xs"
                      : "border-neutral-200 bg-white text-neutral-900 hover:border-[#F5B800] hover:bg-[#F5B800]/15 hover:text-[#C98E00]"
                  }`}
                >
                  {uploadingMedia ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Film className="h-4 w-4" />
                  )}
                  <span>
                    {mediaType === "video" && mediaUrl
                      ? "Replace Ad Video"
                      : "Upload Ad Video"}
                  </span>
                </button>
              </div>

              {mediaUrl && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B800]/45 bg-[#F5B800]/15 px-3 py-1 text-[11px] font-extrabold text-[#C98E00]">
                    {mediaType === "video" ? (
                      <>
                        <Play className="h-3 w-3 fill-current" />
                        <span>Video Ad · Appears in Feed &amp; Video Player</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3 w-3" />
                        <span>Image Ad · Appears in Campus Feed</span>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={clearMedia}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
              )}

              {(mediaNotice || mediaFileName) && (
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="break-all">
                    {mediaNotice || `Uploaded ${mediaType}: ${mediaFileName}`}
                    {mediaNotice && mediaFileName ? ` (${mediaFileName})` : ""}
                  </span>
                </p>
              )}

              {mediaError && (
                <p className="text-[11px] font-semibold text-rose-700">
                  {mediaError}
                </p>
              )}
            </div>

            {/* Destination Link: Website, WhatsApp or Contact Link */}
            <div className="space-y-3 border-t border-neutral-100 pt-4">
              <div>
                <h3 className="text-base font-extrabold text-neutral-950">
                  2. Destination Link (Website, WhatsApp, or Contact)
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Choose where students go when they tap your Sponsored Ad CTA.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {(
                  [
                    { id: "whatsapp", label: "WhatsApp", icon: MessageCircle },
                    { id: "website", label: "Website", icon: Globe },
                    { id: "contact", label: "Contact Link", icon: Phone },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = destinationType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectDestinationType(item.id)}
                      className={`flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-xs ${
                        active
                          ? "border-neutral-950 bg-neutral-950 text-white"
                          : "border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-neutral-400"
                      }`}
                    >
                      <Icon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? "text-[#FCBC0C]" : "text-neutral-400"
                        }`}
                      />
                      <span className="max-w-full whitespace-normal">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    {destinationType === "whatsapp"
                      ? "WhatsApp Number or wa.me Link"
                      : destinationType === "website"
                        ? "Website URL"
                        : "Contact Link, Phone, or Email"}
                  </span>
                  <div className="relative">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      required
                      value={destinationInput}
                      onChange={(e) => setDestinationInput(e.target.value)}
                      placeholder={
                        destinationType === "whatsapp"
                          ? "e.g. 08031234567 or https://wa.me/234..."
                          : destinationType === "website"
                            ? "e.g. https://yourbrand.com/student-offer"
                            : "e.g. tel:+234803... or hello@brand.com"
                      }
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Call-to-Action Button Label
                  </span>
                  <input
                    type="text"
                    maxLength={48}
                    value={ctaLabel}
                    onChange={(e) => setCtaLabel(e.target.value)}
                    placeholder="e.g. Chat on WhatsApp"
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                  />
                </label>
              </div>
            </div>

            {/* Target Campus (All Campuses in Nigeria or Write Custom Campus) */}
            <div className="space-y-3 border-t border-neutral-100 pt-4">
              <div>
                <h3 className="text-base font-extrabold text-neutral-950">
                  3. Target Campus
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Select <strong>All Campuses in Nigeria</strong>, pick any
                  Nigerian campus, or write your campus below. Ads are visible
                  across campuses nationwide so students everywhere can discover
                  your offer.
                </p>
              </div>

              {/* Quick Select: All Campuses in Nigeria + Popular Nigerian Campuses */}
              <div className="flex flex-wrap gap-1.5">
                {SPONSORED_AD_CAMPUSES.slice(0, 13).map((campus) => {
                  const selected =
                    targetCampus.trim().toLowerCase() ===
                    campus.code.toLowerCase();
                  const isNationwide =
                    campus.code === ALL_NIGERIA_CAMPUSES_VALUE;
                  return (
                    <button
                      key={campus.code}
                      type="button"
                      onClick={() => setTargetCampus(campus.code)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
                        selected
                          ? "border-neutral-950 bg-[#FCBC0C] text-neutral-950 shadow-2xs"
                          : isNationwide
                            ? "border-amber-300 bg-amber-50 text-[#A36D00] hover:border-neutral-950"
                            : "border-neutral-200 bg-[#FAFAF8] text-neutral-700 hover:border-neutral-400 hover:bg-white"
                      }`}
                    >
                      {isNationwide && <Globe className="h-3.5 w-3.5" />}
                      <span>{campus.code}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block min-w-0">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Choose Any Campus in Nigeria
                  </span>
                  <select
                    value={
                      SPONSORED_AD_CAMPUSES.some(
                        (c) =>
                          c.code.toLowerCase() ===
                          targetCampus.trim().toLowerCase()
                      )
                        ? SPONSORED_AD_CAMPUSES.find(
                            (c) =>
                              c.code.toLowerCase() ===
                              targetCampus.trim().toLowerCase()
                          )?.code || ""
                        : ""
                    }
                    onChange={(e) => {
                      if (e.target.value) {
                        setTargetCampus(e.target.value);
                      }
                    }}
                    className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-neutral-950 focus:bg-white"
                  >
                    <option value="">Select from Nigerian campuses...</option>
                    {SPONSORED_AD_CAMPUSES.map((campus) => (
                      <option key={campus.code} value={campus.code}>
                        {campus.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                    Or Write Your Campus(es)
                  </span>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={targetCampus}
                      onChange={(e) => setTargetCampus(e.target.value)}
                      placeholder="e.g. FUTA, UNILAG, FUOYE or All Campuses in Nigeria"
                      className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] py-2.5 pl-9 pr-3.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                    />
                  </div>
                </label>
              </div>

              <div className="flex items-start gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-[11px] font-semibold text-amber-950">
                <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
                <span>
                  Cross-campus delivery is active: an ad created for{" "}
                  <strong>
                    {normalizeTargetCampusInput(targetCampus).label}
                  </strong>{" "}
                  is also visible to students from other campuses across
                  Jomvera.
                </span>
              </div>
            </div>

            {/* Campaign Duration Selector */}
            <div className="space-y-3 border-t border-neutral-100 pt-4">
              <div>
                <h3 className="text-base font-extrabold text-neutral-950">
                  4. Campaign Duration &amp; Pricing
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Select how long your Sponsored Ad runs across{" "}
                  <strong>
                    {normalizeTargetCampusInput(targetCampus).label}
                  </strong>{" "}
                  and campus feeds.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {SPONSORED_AD_CAMPAIGN_IDS.map((id) => {
                  const plan = SPONSORED_AD_CAMPAIGNS[id];
                  const selected = campaignPlanId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCampaignPlanId(id)}
                      className={`min-w-0 cursor-pointer rounded-2xl border p-3 text-left transition sm:p-3.5 ${
                        selected
                          ? "border-neutral-950 bg-amber-50 ring-2 ring-[#FCBC0C]/45"
                          : "border-neutral-200 bg-[#FAFAF8] hover:border-neutral-400"
                      } ${id === "PROMO_30_DAYS" ? "col-span-2" : ""}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <p className="text-[11px] font-extrabold capitalize leading-tight text-neutral-950 sm:text-xs">
                          {plan.label}
                        </p>
                        {id === "PROMO_7_DAYS" && (
                          <span className="rounded-full bg-[#FCBC0C] px-1.5 py-0.5 text-[9px] font-black uppercase text-neutral-950 sm:px-2">
                            Popular
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-base font-black text-neutral-950 sm:text-lg">
                        ₦{plan.amount.toLocaleString("en-NG")}
                      </p>
                    </button>
                  );
                })}
              </div>

              <label className="block pt-1">
                <span className="mb-1.5 block text-xs font-bold text-neutral-700">
                  Billing Email for Paystack Receipt
                </span>
                <input
                  type="email"
                  required
                  value={billingEmail}
                  onChange={(e) => setBillingEmail(e.target.value)}
                  placeholder="you@yourbusiness.com"
                  className="w-full rounded-xl border border-neutral-200 bg-[#FAFAF8] px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950 focus:bg-white"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={uploadingMedia || needsSignIn}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-neutral-950 px-4 py-3.5 text-center text-xs font-extrabold leading-snug text-white shadow-sm transition hover:bg-neutral-800 disabled:opacity-50"
            >
              <Eye className="h-4 w-4 shrink-0 text-[#FCBC0C]" />
              <span>
                Preview Ad Before Payment · ₦
                {selectedPlan.amount.toLocaleString("en-NG")}
              </span>
            </button>
          </form>

          {/* Sticky Live Feed Preview Column */}
          <div className="min-w-0 space-y-4 lg:col-span-5">
            <div className="sticky top-20 space-y-3 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-neutral-950">
                  <Eye className="h-4 w-4 text-[#E5A00D]" />
                  <span>Live Ad Preview</span>
                </h3>
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-600">
                  Student Feed View
                </span>
              </div>

              {renderLiveAdPreviewCard(true)}

              <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Target Campus</span>
                  <span className="font-extrabold text-neutral-950">
                    {targetCampus}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Duration</span>
                  <span className="font-extrabold capitalize text-neutral-950">
                    {selectedPlan.label}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Visibility Label</span>
                  <span className="rounded-full bg-[#FCBC0C] px-2 py-0.5 text-[10px] font-black uppercase text-neutral-950">
                    Sponsored
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-neutral-200 pt-2">
                  <span className="font-bold text-neutral-700">Total Due</span>
                  <span className="text-base font-black text-neutral-950">
                    ₦{selectedPlan.amount.toLocaleString("en-NG")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ACTIVE & PAST CAMPAIGNS (MONITOR, PAUSE, RESUME, CANCEL)     */}
      {/* =================================================================== */}
      {activeTab === "campaigns" && (
        <section className="space-y-4">
          {loadingCampaigns ? (
            <div className="flex items-center justify-center gap-2 rounded-3xl border border-neutral-200 bg-white p-10 text-xs font-semibold text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading your Sponsored Ad campaigns...</span>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-10 text-center">
              <Megaphone className="mx-auto h-8 w-8 text-[#E5A00D]" />
              <p className="mt-3 text-sm font-extrabold text-neutral-950">
                No Sponsored Ad campaigns yet
              </p>
              <p className="mt-1 text-xs text-neutral-500">
                Create your first campus promotion with an image or video and
                preview it before payment.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("create")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>Create First Sponsored Ad</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {campaigns.map((campaign) => {
                const statusInfo =
                  STATUS_BADGE_MAP[campaign.status] || STATUS_BADGE_MAP.draft;
                const pausable = isCampaignPausable(campaign.status);
                const resumable = isCampaignResumable(
                  campaign.status,
                  campaign.ends_at
                );
                const cancellable = isCampaignCancellable(campaign.status);
                const isBusy = busyCampaignId === campaign.id;

                return (
                  <article
                    key={campaign.id}
                    className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                          <span className="rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-neutral-950">
                            Sponsored
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${statusInfo.className}`}
                          >
                            {statusInfo.label}
                          </span>
                          <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold text-neutral-700">
                            <MapPin className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {(
                                campaign.target_campuses &&
                                campaign.target_campuses.length > 0
                                  ? campaign.target_campuses
                                  : [ALL_NIGERIA_CAMPUSES_VALUE]
                              ).join(", ")}
                            </span>
                          </span>
                        </div>
                        <h3 className="break-words text-sm font-extrabold text-neutral-950 sm:text-base">
                          {campaign.brand_name || campaign.title}
                        </h3>
                        <p className="text-[11px] leading-relaxed text-neutral-500 sm:text-xs">
                          {campaign.duration_days}-day promotion · ₦
                          {campaign.budget.toLocaleString("en-NG")}
                          {campaign.starts_at
                            ? ` · Runs ${formatShortDate(campaign.starts_at)} – ${formatShortDate(campaign.ends_at)}`
                            : ` · Created ${formatShortDate(campaign.created_at)}`}
                        </p>
                      </div>

                      {/* Controls: Pause / Resume / Cancel / Verify / Receipt */}
                      <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end sm:gap-2">
                        {campaign.status === "pending_payment" &&
                          campaign.payment_reference && (
                            <button
                              type="button"
                              disabled={verifyingRef !== ""}
                              onClick={() =>
                                void handleManualVerify(
                                  campaign.payment_reference!
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-neutral-800 disabled:opacity-50"
                            >
                              {verifyingRef === campaign.payment_reference ? (
                                <Loader2 className="h-3 w-3 animate-spin text-[#FCBC0C]" />
                              ) : (
                                <RefreshCw className="h-3 w-3 text-[#FCBC0C]" />
                              )}
                              <span>Verify Payment</span>
                            </button>
                          )}

                        {pausable && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleCampaignAction(campaign.id, "pause")
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-[11px] font-extrabold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Pause className="h-3 w-3" />
                            )}
                            <span>Pause</span>
                          </button>
                        )}

                        {resumable && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleCampaignAction(campaign.id, "resume")
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Play className="h-3 w-3" />
                            )}
                            <span>Resume</span>
                          </button>
                        )}

                        {cancellable && confirmCancelId !== campaign.id && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmCancelId(campaign.id)}
                            className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-[11px] font-extrabold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            <XCircle className="h-3 w-3" />
                            <span>Cancel</span>
                          </button>
                        )}

                        {confirmCancelId === campaign.id && (
                          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px]">
                            <span className="font-bold text-rose-900">
                              Stop campaign?
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleCampaignAction(campaign.id, "cancel")
                              }
                              className="rounded-full bg-rose-600 px-2.5 py-0.5 font-extrabold text-white"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId("")}
                              className="font-bold text-neutral-600"
                            >
                              Keep
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => setReceiptCampaign(campaign)}
                          className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-3 py-1.5 text-[11px] font-bold text-neutral-800 hover:border-neutral-400"
                        >
                          <ReceiptText className="h-3 w-3" />
                          <span>Receipt</span>
                        </button>
                      </div>
                    </div>

                    {/* Media + Caption Snippet */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                      {campaign.media_url && campaign.media_type === "image" && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={campaign.media_url}
                          alt={campaign.title}
                          className="h-40 w-full shrink-0 rounded-2xl border border-neutral-200 object-cover sm:h-20 sm:w-28"
                        />
                      )}
                      {campaign.media_url && campaign.media_type === "video" && (
                        <video
                          src={campaign.media_url}
                          muted
                          className="h-40 w-full shrink-0 rounded-2xl border border-neutral-200 bg-black object-cover sm:h-20 sm:w-28"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        {campaign.caption && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-neutral-700">
                            {campaign.caption}
                          </p>
                        )}
                        {campaign.destination_url && (
                          <a
                            href={campaign.destination_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex max-w-full items-center gap-1 break-all text-[11px] font-bold text-[#2563EB] hover:underline"
                          >
                            <span className="truncate">
                              {campaign.cta_label} · {campaign.destination_url}
                            </span>
                            <ArrowUpRight className="h-3 w-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Live Impressions, Clicks, Engagement & CTR Metrics */}
                    <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-3 sm:grid-cols-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase text-neutral-400">
                          Impressions
                        </p>
                        <p className="mt-0.5 text-base font-black text-neutral-950">
                          {campaign.impressions_count.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-neutral-400">
                          Clicks
                        </p>
                        <p className="mt-0.5 text-base font-black text-neutral-950">
                          {campaign.clicks_count.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-neutral-400">
                          Engagement
                        </p>
                        <p className="mt-0.5 text-base font-black text-neutral-950">
                          {campaign.engagements_count.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase text-neutral-400">
                          Click Rate (CTR)
                        </p>
                        <p className="mt-0.5 text-base font-black text-emerald-700">
                          {computeCtrPercent(
                            campaign.impressions_count,
                            campaign.clicks_count
                          )}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* TAB 3: CAMPAIGN HISTORY & PAYMENT RECEIPTS                          */}
      {/* =================================================================== */}
      {activeTab === "history" && (
        <section className="space-y-4 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
                <ReceiptText className="h-4 w-4 shrink-0 text-[#E5A00D]" />
                <span>Campaign History &amp; Receipts</span>
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-500">
                Complete audit trail of your Sponsored Ads spend, Paystack
                references, dates, and printable receipts.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700">
              {campaigns.length} record{campaigns.length === 1 ? "" : "s"}
            </span>
          </div>

          {loadingCampaigns ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Loading receipts...</span>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-200 bg-[#FAFAF8] p-6 text-center text-xs leading-relaxed text-neutral-500 sm:p-8">
              No Sponsored Ad receipts yet. Once you launch a campaign, your
              Paystack receipt will be stored here.
            </div>
          ) : (
            <div className="space-y-2.5">
              {campaigns.map((campaign) => {
                const isPaid =
                  campaign.payment_status === "paid" ||
                  campaign.payment?.status === "success";
                const statusInfo =
                  STATUS_BADGE_MAP[campaign.status] || STATUS_BADGE_MAP.draft;

                return (
                  <div
                    key={campaign.id}
                    className="flex flex-col gap-3 rounded-2xl border border-neutral-200/80 bg-[#FAFAF8] p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="break-words text-xs font-extrabold text-neutral-950">
                          {campaign.brand_name || campaign.title} ·{" "}
                          {campaign.duration_days}-day promotion
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${statusInfo.className}`}
                        >
                          {statusInfo.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                            isPaid
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-900"
                          }`}
                        >
                          {isPaid ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          <span>{isPaid ? "Paid" : "Pending"}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-snug text-neutral-500">
                        <span className="font-semibold text-neutral-700">
                          {campaign.payment?.paid_at ? "Paid: " : "Created: "}
                          {formatDateTime(
                            campaign.payment?.paid_at || campaign.created_at
                          )}
                        </span>
                        <span className="break-words">
                          Campus:{" "}
                          {(campaign.target_campuses &&
                          campaign.target_campuses.length > 0
                            ? campaign.target_campuses
                            : [ALL_NIGERIA_CAMPUSES_VALUE]
                          ).join(", ")}
                        </span>
                        {campaign.payment_reference && (
                          <span className="break-all font-mono text-[10px]">
                            Ref: {campaign.payment_reference}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-neutral-200/70 pt-2.5 sm:justify-end sm:border-t-0 sm:pt-0">
                      <span className="text-sm font-black text-neutral-950">
                        ₦{campaign.budget.toLocaleString("en-NG")}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        {!isPaid && campaign.payment_reference && (
                          <button
                            type="button"
                            disabled={verifyingRef !== ""}
                            onClick={() =>
                              void handleManualVerify(
                                campaign.payment_reference!
                              )
                            }
                            className="cursor-pointer rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-white"
                          >
                            {verifyingRef === campaign.payment_reference
                              ? "Verifying..."
                              : "Verify"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptCampaign(campaign)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-extrabold text-neutral-900 hover:bg-neutral-50"
                        >
                          <ReceiptText className="h-3 w-3" />
                          <span>View Receipt</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* =================================================================== */}
      {/* PREVIEW BEFORE PAYMENT CONFIRMATION MODAL                           */}
      {/* =================================================================== */}
      {previewModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-xs"
          onClick={() => !checkoutBusy && setPreviewModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#A36D00]">
                  Step 2 of 2 · Pre-Payment Review
                </p>
                <h3 className="mt-0.5 text-lg font-black text-neutral-950">
                  Preview your Sponsored Ad
                </h3>
              </div>
              <button
                type="button"
                disabled={checkoutBusy}
                onClick={() => setPreviewModalOpen(false)}
                aria-label="Close ad preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 hover:text-neutral-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {renderLiveAdPreviewCard(false)}

            <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-4 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase text-neutral-400">
                  Target Campus
                </p>
                <p className="mt-0.5 font-extrabold text-neutral-950">
                  {targetCampus}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-neutral-400">
                  Campaign Duration
                </p>
                <p className="mt-0.5 font-extrabold capitalize text-neutral-950">
                  {selectedPlan.label}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-neutral-400">
                  Billing Email
                </p>
                <p className="mt-0.5 truncate font-semibold text-neutral-800">
                  {billingEmail}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-neutral-400">
                  Paystack Total
                </p>
                <p className="mt-0.5 text-base font-black text-neutral-950">
                  ₦{selectedPlan.amount.toLocaleString("en-NG")}
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-2.5">
              <button
                type="button"
                disabled={checkoutBusy}
                onClick={() => setPreviewModalOpen(false)}
                className="w-full cursor-pointer rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-center text-xs font-extrabold text-neutral-800 hover:bg-neutral-50 sm:w-auto"
              >
                Edit Ad
              </button>
              <button
                type="button"
                disabled={checkoutBusy}
                onClick={() => void handlePayWithPaystack()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#FCBC0C] px-6 py-2.5 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a] disabled:opacity-60 sm:w-auto"
              >
                {checkoutBusy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Opening Paystack...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>
                      Pay ₦{selectedPlan.amount.toLocaleString("en-NG")} with
                      Paystack
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CAMPAIGN RECEIPT MODAL (PRINTABLE)                                  */}
      {/* =================================================================== */}
      {receiptCampaign && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/65 p-4 backdrop-blur-xs"
          onClick={() => setReceiptCampaign(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl space-y-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-4">
              <div>
                <JomveraLogo size="xs" whiteBg={false} href="" />
                <p className="mt-1 text-xs font-extrabold text-neutral-950">
                  Jomvera Sponsored Ads Receipt
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptCampaign(null)}
                aria-label="Close receipt"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 text-neutral-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Campaign</span>
                <span className="font-extrabold text-neutral-950">
                  {receiptCampaign.brand_name || receiptCampaign.title}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Package</span>
                <span className="font-bold text-neutral-900">
                  {receiptCampaign.duration_days}-day promotion
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="shrink-0 text-neutral-500">Target Campus</span>
                <span className="text-right font-bold text-neutral-900">
                  {(receiptCampaign.target_campuses &&
                  receiptCampaign.target_campuses.length > 0
                    ? receiptCampaign.target_campuses
                    : [ALL_NIGERIA_CAMPUSES_VALUE]
                  ).join(", ")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Campaign Status</span>
                <span className="font-bold capitalize text-neutral-900">
                  {receiptCampaign.status.replace("_", " ")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Payment Status</span>
                <span className="font-extrabold uppercase text-emerald-700">
                  {receiptCampaign.payment_status === "paid" ||
                  receiptCampaign.payment?.status === "success"
                    ? "Paid"
                    : "Pending"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-neutral-500">Payment Date</span>
                <span className="font-semibold text-neutral-900">
                  {formatDateTime(
                    receiptCampaign.payment?.paid_at ||
                      receiptCampaign.created_at
                  )}
                </span>
              </div>
              {receiptCampaign.payment?.channel && (
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Channel</span>
                  <span className="font-semibold capitalize text-neutral-900">
                    {receiptCampaign.payment.channel}
                  </span>
                </div>
              )}
              {receiptCampaign.payment_reference && (
                <div className="flex items-center justify-between gap-3">
                  <span className="text-neutral-500">Paystack Ref</span>
                  <span className="truncate font-mono text-[11px] font-bold text-neutral-900">
                    {receiptCampaign.payment_reference}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-neutral-200 pt-3">
                <span className="font-extrabold text-neutral-900">
                  Amount Paid
                </span>
                <span className="text-lg font-black text-neutral-950">
                  ₦{receiptCampaign.budget.toLocaleString("en-NG")}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-neutral-800 sm:w-auto sm:py-2"
              >
                <Printer className="h-3.5 w-3.5 text-[#FCBC0C]" />
                <span>Print / Save PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
