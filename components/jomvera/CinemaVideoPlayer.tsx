"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import CommentThreadItem from "@/components/jomvera/CommentThreadItem";
import SharePostModal from "@/components/jomvera/SharePostModal";
import ThemeToggle, { useJomveraTheme } from "@/components/jomvera/ThemeToggle";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import UserAvatar from "@/components/jomvera/UserAvatar";
import { PostCommentItem, SocialPost, SponsorMeta } from "@/lib/jomvera-social";
import { socialStore } from "@/lib/jomvera-store";
import { PublicPostViewerContext } from "@/lib/posts/public-post";
import { getPostPermalinkUrl } from "@/lib/posts/share-utils";
import {
  formatRemainingAvailability,
  isPostExpired,
  RemainingAvailabilityInfo,
} from "@/lib/media/video-expiry-helpers";
import {
  isVideoVisibleInLayout,
  pauseAllOtherVideos,
  pauseHiddenVideos,
} from "@/lib/media/active-video-manager";
import {
  getNetworkTier,
  getOptimalPlayerVideoPreload,
  getServerNetworkTier,
  subscribeNetworkTier,
} from "@/lib/network-quality";
import {
  ArrowUpRight,
  Bookmark,
  Captions,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  Eye,
  EyeOff,
  Gauge,
  Heart,
  Link2,
  Loader2,
  Lock,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Play,
  Repeat2,
  Send,
  Share2,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

const PLAYBACK_RATES = [1, 1.25, 1.5, 2, 0.75] as const;

interface VideoPlayerViewProps {
  post: SocialPost;
  viewer: PublicPostViewerContext;
  homeHref: string;
  loginHref: string;
  isLiked: boolean;
  isReposted: boolean;
  isFollowing: boolean;
  authPrompt: string;
  actionError: string;
  commentInput: string;
  commentSubmitting: boolean;
  deletingPost: boolean;
  remainingAvailability: RemainingAvailabilityInfo | null;
  onCommentInputChange: (val: string) => void;
  onToggleLike: () => Promise<void>;
  onToggleRepost: () => Promise<void>;
  onToggleFollow: () => Promise<void>;
  onAddComment: (e: React.FormEvent) => Promise<void>;
  onReplyComment: (replyText: string) => Promise<void>;
  requireAuthForAction: (actionLabel: string) => boolean;
  onOpenShare: () => void;
  onDeleteOwnPost: () => Promise<void>;
}

interface RawVideoFeedRow {
  id: string;
  author_id: string;
  pillar?: SocialPost["pillar"];
  content_type: SocialPost["contentType"];
  content: string;
  media_items?: SocialPost["media"];
  media_url?: string | null;
  hashtags?: string[];
  mentions?: string[];
  likes_count?: number;
  comments_count?: number;
  reposts_count?: number;
  shares_count?: number;
  is_sponsored?: boolean;
  sponsor_meta?: unknown;
  target_campus?: string | null;
  created_at: string;
  deleted_at?: string | null;
  expires_at?: string | null;
  expired_at?: string | null;
  storage_provider?: SocialPost["storageProvider"];
  storage_path?: string | null;
  deletion_status?: SocialPost["deletionStatus"];
  comments?: Array<{
    id: string;
    content: string;
    likes_count?: number;
    created_at: string;
    author?: {
      full_name?: string | null;
      handle?: string | null;
      avatar_url?: string | null;
    } | null;
  }>;
  author?: {
    full_name?: string | null;
    handle?: string | null;
    avatar_url?: string | null;
    is_verified?: boolean | null;
    subscription_tier?: string | null;
    campus?: string | null;
    is_private?: boolean | null;
  } | null;
}

interface PublicSponsoredVideoAdRow {
  id: string;
  advertiserId?: string | null;
  postId?: string | null;
  title?: string | null;
  brandName?: string | null;
  caption?: string | null;
  mediaUrl: string;
  mediaType?: string | null;
  destinationType?: string | null;
  destinationUrl?: string | null;
  ctaLabel?: string | null;
  targetCampus?: string | null;
  createdAt?: string | null;
  advertiser?: {
    full_name?: string | null;
    handle?: string | null;
    avatar_url?: string | null;
    is_verified?: boolean | null;
  } | null;
}

function parseSponsorMeta(raw: unknown): SponsorMeta | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const obj = raw as Record<string, unknown>;
  const ctaLabel =
    typeof obj.ctaLabel === "string"
      ? obj.ctaLabel
      : typeof obj.cta_label === "string"
        ? obj.cta_label
        : "Learn More";
  const ctaHref =
    typeof obj.ctaHref === "string"
      ? obj.ctaHref
      : typeof obj.cta_href === "string"
        ? obj.cta_href
        : typeof obj.destinationUrl === "string"
          ? obj.destinationUrl
          : "/discover";
  const rawFormat =
    typeof obj.adFormat === "string" ? obj.adFormat : "Promotional Video";
  const adFormat: SponsorMeta["adFormat"] =
    rawFormat === "Sponsored Post" ||
    rawFormat === "Promotional Video" ||
    rawFormat === "Campus Campaign" ||
    rawFormat === "Event Promotion"
      ? rawFormat
      : "Promotional Video";
  const rawDest =
    typeof obj.destinationType === "string" ? obj.destinationType : undefined;
  const destinationType: SponsorMeta["destinationType"] =
    rawDest === "website" || rawDest === "whatsapp" || rawDest === "contact"
      ? rawDest
      : undefined;
  const targetCampuses = Array.isArray(obj.targetCampuses)
    ? obj.targetCampuses.filter((c): c is string => typeof c === "string")
    : typeof obj.targetCampus === "string" && obj.targetCampus.trim()
      ? [obj.targetCampus.trim()]
      : ["All Campuses in Nigeria"];

  return {
    campaignId:
      typeof obj.campaignId === "string"
        ? obj.campaignId
        : typeof obj.campaign_id === "string"
          ? obj.campaign_id
          : undefined,
    adFormat,
    ctaLabel: ctaLabel || "Learn More",
    ctaHref: ctaHref || "/discover",
    destinationType,
    targetCampuses,
  };
}

function mapSponsoredVideoAdToPost(ad: PublicSponsoredVideoAdRow): SocialPost {
  const brand = (ad.brandName || ad.title || "Campus Brand").trim();
  const authorHandle = ad.advertiser?.handle || "jomvera";
  const createdAtIso = ad.createdAt || new Date().toISOString();
  const campus = ad.targetCampus || "All Campuses in Nigeria";
  const destinationType: SponsorMeta["destinationType"] =
    ad.destinationType === "website" ||
    ad.destinationType === "whatsapp" ||
    ad.destinationType === "contact"
      ? ad.destinationType
      : "website";
  return {
    id: ad.postId || `ad-campaign-${ad.id}`,
    authorId: ad.advertiserId || `ad-${ad.id}`,
    authorName: brand,
    authorHandle,
    authorAvatar: ad.advertiser?.avatar_url || "",
    authorBadge: "Business",
    authorCampus: campus,
    isPrivateAuthor: false,
    isSponsored: true,
    sponsorMeta: {
      campaignId: ad.id,
      adFormat: "Promotional Video",
      ctaLabel: ad.ctaLabel || "Learn More",
      ctaHref: ad.destinationUrl || "/discover",
      destinationType,
      targetCampuses: [campus],
    },
    pillar: "entertainment",
    contentType: "short_video",
    caption: ad.caption || ad.title || "",
    hashtags: [],
    mentions: [],
    media: [
      {
        id: `ad-vid-${ad.id}`,
        type: "video",
        url: ad.mediaUrl,
      },
    ],
    likesCount: 0,
    commentsCount: 0,
    repostsCount: 0,
    sharesCount: 0,
    createdAtIso,
    timestampLabel: "Sponsored",
    deletedAt: null,
    expiresAt: null,
    expiredAt: null,
    storageProvider: "supabase",
    storagePath: null,
    deletionStatus: "active",
    comments: [],
  };
}

function interleaveSponsoredVideos(
  primary: SocialPost,
  organics: SocialPost[],
  sponsoredAds: SocialPost[]
): SocialPost[] {
  const base = [primary, ...organics];
  if (sponsoredAds.length === 0) return base;

  const existingIds = new Set(base.map((p) => p.id));
  const existingCampaignIds = new Set(
    base
      .map((p) => p.sponsorMeta?.campaignId)
      .filter((id): id is string => Boolean(id))
  );

  const freshAds = sponsoredAds.filter(
    (ad) =>
      !existingIds.has(ad.id) &&
      (!ad.sponsorMeta?.campaignId ||
        !existingCampaignIds.has(ad.sponsorMeta.campaignId))
  );
  if (freshAds.length === 0) return base;

  const result: SocialPost[] = [];
  let adIdx = 0;

  // Show a sponsored video after every 2 organic videos (or right after the 1st if only 1 organic video exists)
  const interval = base.length <= 2 ? 1 : 2;
  for (let i = 0; i < base.length; i++) {
    result.push(base[i]);
    if ((i + 1) % interval === 0 && adIdx < freshAds.length) {
      result.push(freshAds[adIdx]);
      adIdx += 1;
    }
  }
  return result;
}

function mapVideoFeedRow(row: RawVideoFeedRow): SocialPost | null {
  const mediaList =
    Array.isArray(row.media_items) && row.media_items.length > 0
      ? row.media_items
      : row.media_url
        ? [{ id: `vid-${row.id}`, type: "video" as const, url: row.media_url }]
        : [];
  if (mediaList.length === 0) return null;

  const ageMinutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(row.created_at).getTime()) / 60000)
  );
  const timestampLabel =
    ageMinutes < 1
      ? "Just now"
      : ageMinutes < 60
        ? `${ageMinutes}m`
        : ageMinutes < 1440
          ? `${Math.floor(ageMinutes / 60)}h`
          : `${Math.floor(ageMinutes / 1440)}d`;

  const authorHandle = row.author?.handle || "member";
  const sponsorMeta = parseSponsorMeta(row.sponsor_meta);
  const rawSponsorBrand =
    row.sponsor_meta && typeof row.sponsor_meta === "object"
      ? (row.sponsor_meta as Record<string, unknown>).brandName ||
        (row.sponsor_meta as Record<string, unknown>).brand_name
      : undefined;
  return {
    id: row.id,
    authorId: row.author_id,
    authorName:
      (typeof rawSponsorBrand === "string" && rawSponsorBrand.trim()) ||
      row.author?.full_name ||
      authorHandle,
    authorHandle,
    authorAvatar: row.author?.avatar_url || "",
    authorBadge:
      row.is_sponsored || row.author?.subscription_tier === "BUSINESS"
        ? "Business"
        : row.author?.is_verified
          ? "Verified"
          : null,
    authorCampus: row.target_campus || row.author?.campus || undefined,
    isPrivateAuthor: Boolean(row.author?.is_private),
    isSponsored: Boolean(row.is_sponsored),
    sponsorMeta,
    pillar: row.pillar || "entertainment",
    contentType: row.content_type,
    caption: row.content || "",
    hashtags: row.hashtags || [],
    mentions: row.mentions || [],
    media: mediaList,
    likesCount: row.likes_count || 0,
    commentsCount: row.comments_count || 0,
    repostsCount: row.reposts_count || 0,
    sharesCount: row.shares_count || 0,
    createdAtIso: row.created_at,
    timestampLabel,
    deletedAt: row.deleted_at ?? null,
    expiresAt: row.expires_at ?? null,
    expiredAt: row.expired_at ?? null,
    storageProvider: row.storage_provider ?? null,
    storagePath: row.storage_path ?? null,
    deletionStatus: row.deletion_status ?? "active",
    comments: Array.isArray(row.comments)
      ? row.comments.map((c) => {
          const cAge = Math.max(
            0,
            Math.floor((Date.now() - new Date(c.created_at).getTime()) / 60000)
          );
          const cTime =
            cAge < 1
              ? "Just now"
              : cAge < 60
                ? `${cAge}m`
                : cAge < 1440
                  ? `${Math.floor(cAge / 60)}h`
                  : `${Math.floor(cAge / 1440)}d`;
          return {
            id: c.id,
            authorName:
              c.author?.full_name || c.author?.handle || "Jomvera member",
            authorHandle: c.author?.handle || "member",
            authorAvatar: c.author?.avatar_url || "",
            content: c.content,
            createdAt: cTime,
            likesCount: Number(c.likes_count || 0),
          };
        })
      : [],
  };
}

function renderCaption(caption: string) {
  const parts = caption.split(/(\s+)/);
  return parts.map((part, idx) => {
    if (/^#[a-zA-Z0-9_]+$/.test(part)) {
      return (
        <Link
          key={idx}
          href={`/home?q=${encodeURIComponent(part)}`}
          onClick={(e) => e.stopPropagation()}
          className="font-bold text-neutral-200 underline-offset-2 hover:text-white hover:underline"
        >
          {part}
        </Link>
      );
    }
    if (/^@[a-zA-Z0-9_]+$/.test(part)) {
      const username = part.slice(1).toLowerCase();
      return (
        <Link
          key={idx}
          href={`/${encodeURIComponent(username)}/profile`}
          onClick={(e) => e.stopPropagation()}
          className="font-bold text-sky-300 hover:underline"
        >
          {part}
        </Link>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

interface VideoSlideProps {
  slidePost: SocialPost;
  isPrimary: boolean;
  isActive: boolean;
  isMuted: boolean;
  showCaptions: boolean;
  playbackRate: number;
  cleanMode: boolean;
  isOwner: boolean;
  isViewerVerified: boolean;
  isLiked: boolean;
  isReposted: boolean;
  isSaved: boolean;
  deletingPost: boolean;
  remainingAvailability: RemainingAvailabilityInfo | null;
  onToggleMute: () => void;
  onToggleCaptions: () => void;
  onCyclePlaybackRate: () => void;
  onToggleCleanMode: () => void;
  onToggleLike: () => void;
  onToggleRepost: () => void;
  onToggleSave: () => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onRequestVerifiedDownload: () => void;
  onTrackSponsoredEvent: (
    campaignId: string,
    eventType: "impression" | "click" | "engagement"
  ) => void;
  onDeleteOwnPost?: () => void;
}

function VideoSlideCard({
  slidePost,
  isActive,
  isMuted,
  showCaptions,
  playbackRate,
  cleanMode,
  isOwner,
  isViewerVerified,
  isLiked,
  isReposted,
  isSaved,
  deletingPost,
  remainingAvailability,
  onToggleMute,
  onToggleCaptions,
  onCyclePlaybackRate,
  onToggleCleanMode,
  onToggleLike,
  onToggleRepost,
  onToggleSave,
  onOpenComments,
  onOpenShare,
  onRequestVerifiedDownload,
  onTrackSponsoredEvent,
  onDeleteOwnPost,
}: VideoSlideProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<number>(0);
  const tapTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const impressionTrackedRef = useRef<boolean>(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(
    slidePost.media[0]?.durationSeconds || 0
  );
  const [playbackError, setPlaybackError] = useState("");
  const [heartBurst, setHeartBurst] = useState(false);
  const [seekHint, setSeekHint] = useState<string | null>(null);
  const [downloadingVideo, setDownloadingVideo] = useState(false);
  const [downloadedVideo, setDownloadedVideo] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [carouselIdx, setCarouselIdx] = useState(0);

  // Close the "..." tab menu on outside click or Escape key
  useEffect(() => {
    if (!moreMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(event.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreMenuOpen]);

  // Track Sponsored Video Ad impression once when snapped into view
  useEffect(() => {
    const campaignId = slidePost.sponsorMeta?.campaignId;
    if (!isActive || !slidePost.isSponsored || !campaignId) return;
    if (impressionTrackedRef.current) return;
    impressionTrackedRef.current = true;
    onTrackSponsoredEvent(campaignId, "impression");
  }, [isActive, onTrackSponsoredEvent, slidePost.isSponsored, slidePost.sponsorMeta?.campaignId]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = isMuted;
    if (!isMuted) {
      video.volume = 1;
    }
  }, [isMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;

    const handleViewportChange = () => {
      pauseHiddenVideos();
      if (document.hidden && !video.paused) {
        video.pause();
      }
    };

    if (!isActive) {
      if (!video.paused) {
        video.pause();
      }
      return;
    }

    const startPlayback = async () => {
      if (!isVideoVisibleInLayout(video)) return;
      pauseAllOtherVideos(video);
      try {
        video.muted = isMuted;
        video.playbackRate = playbackRate;
        await video.play();
        if (!cancelled) setIsPlaying(true);
      } catch {
        try {
          video.muted = true;
          await video.play();
          if (!cancelled) setIsPlaying(true);
        } catch {
          if (!cancelled) setIsPlaying(false);
        }
      }
    };

    void startPlayback();
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("visibilitychange", handleViewportChange);
    return () => {
      cancelled = true;
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("visibilitychange", handleViewportChange);
      if (!video.paused) {
        video.pause();
      }
    };
  }, [isActive, isMuted, playbackRate, slidePost.id]);

  const showTransientHint = useCallback((label: string) => {
    setSeekHint(label);
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setSeekHint(null);
    }, 680);
  }, []);

  const togglePlayPause = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    setPlaybackError("");
    if (video.paused || video.ended) {
      pauseAllOtherVideos(video);
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        setPlaybackError("Unable to play video. Tap again to retry.");
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, []);

  const skipBySeconds = useCallback(
    (delta: number) => {
      const video = videoRef.current;
      if (!video) return;
      const maxDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : duration;
      const next = Math.max(0, Math.min(maxDur || 0, video.currentTime + delta));
      video.currentTime = next;
      setCurrentTime(next);
      showTransientHint(delta > 0 ? `+${delta}s` : `${delta}s`);
    },
    [duration, showTransientHint]
  );

  // Keyboard shortcuts when this slide is active
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        void togglePlayPause();
      } else if (event.key.toLowerCase() === "m") {
        onToggleMute();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        skipBySeconds(5);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        skipBySeconds(-5);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActive, onToggleMute, skipBySeconds, togglePlayPause]);

  const handleVideoTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 270) {
      // Double tap -> Heart burst + Like!
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      setHeartBurst(true);
      window.setTimeout(() => setHeartBurst(false), 680);
      if (!isLiked) {
        onToggleLike();
      }
      lastTapRef.current = 0;
      return;
    }

    lastTapRef.current = now;
    tapTimerRef.current = window.setTimeout(() => {
      void togglePlayPause();
      tapTimerRef.current = null;
    }, 240);
  };

  const handleFullscreen = () => {
    const target = stageRef.current || videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
      return;
    }
    if (typeof target.requestFullscreen === "function") {
      void target.requestFullscreen().catch(() => {});
    }
  };

  const networkTier = useSyncExternalStore(
    subscribeNetworkTier,
    getNetworkTier,
    getServerNetworkTier
  );
  const playerVideoPreload = getOptimalPlayerVideoPreload(isActive, networkTier);
  const media =
    slidePost.media.find((item) => item.type === "video") || slidePost.media[0];
  if (!media) return null;

  const isSyntheticAdSlide = slidePost.id.startsWith("ad-campaign-");

  const handleCopyVideoLink = async () => {
    const shareTargetUrl =
      isSyntheticAdSlide && slidePost.sponsorMeta?.ctaHref
        ? /^https?:\/\//i.test(slidePost.sponsorMeta.ctaHref)
          ? slidePost.sponsorMeta.ctaHref
          : `${window.location.origin}${slidePost.sponsorMeta.ctaHref}`
        : getPostPermalinkUrl(slidePost.id);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareTargetUrl);
      } else {
        const input = document.createElement("textarea");
        input.value = shareTargetUrl;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      setCopiedLink(true);
      showTransientHint("Link copied!");
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      showTransientHint("Unable to copy");
    }
  };

  const handleDownloadVideo = async () => {
    if (!isViewerVerified) {
      onRequestVerifiedDownload();
      return;
    }
    if (downloadingVideo) return;
    setDownloadingVideo(true);
    try {
      const safeHandle = (slidePost.authorHandle || "creator").replace(
        /[^a-zA-Z0-9_-]/g,
        ""
      );
      const fileName = `jomvera-${safeHandle}-${slidePost.id.slice(0, 8)}.mp4`;
      const response = await fetch(media.url);
      if (!response.ok) throw new Error("Download failed");
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      setDownloadedVideo(true);
      showTransientHint("Video saved");
      window.setTimeout(() => setDownloadedVideo(false), 2600);
    } catch {
      // Fallback direct download link for cross-origin video URLs
      const anchor = document.createElement("a");
      anchor.href = media.url;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      anchor.download = `jomvera-video-${slidePost.id.slice(0, 8)}.mp4`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setDownloadedVideo(true);
      showTransientHint("Download started");
      window.setTimeout(() => setDownloadedVideo(false), 2600);
    } finally {
      setDownloadingVideo(false);
    }
  };

  const progressPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const commentsDisplayCount = Math.max(
    slidePost.commentsCount || 0,
    slidePost.comments.length
  );

  return (
    <div className="mx-auto flex h-full w-full flex-col items-center justify-center px-0 py-0 sm:px-4 sm:py-3 md:px-6">
      <div className="jomvera-vp-frame flex h-full w-full min-h-0 flex-col overflow-hidden bg-neutral-900/80 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:max-h-[calc(100dvh-5.5rem)] sm:max-w-[480px] sm:rounded-[30px] sm:border sm:border-white/18 md:max-w-[520px] lg:max-w-[540px]">
        {/* Black-Grey Transparent Cinema Video Stage */}
        <div
          ref={stageRef}
          className="relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden bg-gradient-to-b from-[#121217] via-[#1A1A22] to-[#0E0E13]"
        >
          {/* Subtle Smokey Grey Ambient Radial Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_12%,rgba(255,255,255,0.08),transparent_55%),radial-gradient(circle_at_50%_100%,rgba(24,24,30,0.72),transparent_60%)]"
          />

          {/* Media: Image / Carousel / Video */}
          {slidePost.media.some((item) => item.type === "image") && (
            <>
              {slidePost.contentType === "image" && slidePost.media[0]?.url && (
                <Image
                  src={slidePost.media[0].url}
                  alt={slidePost.media[0].alt || `Post by @${slidePost.authorHandle}`}
                  fill
                  unoptimized
                  sizes="100vw"
                  className="relative z-10 h-full w-full object-contain bg-neutral-950"
                  priority
                />
              )}
              {slidePost.contentType === "carousel" &&
                (slidePost.media[carouselIdx]?.url || slidePost.media[0]?.url) && (
                <div className="relative h-full w-full bg-neutral-950">
                  <Image
                    src={
                      slidePost.media[carouselIdx]?.url ||
                      slidePost.media[0].url
                    }
                    alt={
                      slidePost.media[carouselIdx]?.alt ||
                      `Slide ${carouselIdx + 1} by @${slidePost.authorHandle}`
                    }
                    fill
                    unoptimized
                    sizes="100vw"
                    className="relative z-10 h-full w-full object-contain"
                    priority
                  />
                  <span
                    className="absolute right-3 top-3 z-20 rounded-full bg-neutral-950/75 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm"
                  >
                    {carouselIdx + 1} / {slidePost.media.length}
                  </span>
                  {slidePost.media.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setCarouselIdx((prev) =>
                            prev === 0 ? slidePost.media.length - 1 : prev - 1
                          )
                        }
                        onClickCapture={(e) => e.stopPropagation()}
                        aria-label="Previous image"
                        className="absolute left-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-neutral-950/75 p-2 text-white hover:bg-neutral-950 backdrop-blur-sm transition"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCarouselIdx((prev) =>
                            prev === slidePost.media.length - 1 ? 0 : prev + 1
                          )
                        }
                        onClickCapture={(e) => e.stopPropagation()}
                        aria-label="Next image"
                        className="absolute right-2.5 top-1/2 z-20 -translate-y-1/2 rounded-full bg-neutral-950/75 p-2 text-white hover:bg-neutral-950 backdrop-blur-sm transition"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
          {slidePost.media.some((item) => item.type === "video") && (
            <video
              ref={videoRef}
              src={media.url}
              poster={media.thumbnailUrl}
              muted={isMuted}
              loop
              playsInline
              preload={playerVideoPreload}
              onClick={handleVideoTap}
              onPlay={(e) => {
                pauseAllOtherVideos(e.currentTarget);
                setIsPlaying(true);
                setIsBuffering(false);
              }}
              onPause={() => setIsPlaying(false)}
              onWaiting={() => setIsBuffering(true)}
              onPlaying={() => setIsBuffering(false)}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setDuration(dur);
              }}
              onTimeUpdate={(e) => {
                setCurrentTime(e.currentTarget.currentTime);
              }}
              onError={() =>
                setPlaybackError(
                  "This video could not load. Check your connection or try again."
                )
              }
              aria-label={`Video by @${slidePost.authorHandle}`}
              className="relative z-10 h-full w-full cursor-pointer object-contain"
            />
          )}

          {/* Feather-Light Vignettes so the video shines through transparently */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-20 bg-gradient-to-b from-black/40 via-black/10 to-transparent"
          />
          {!cleanMode && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-56 bg-gradient-to-t from-black/65 via-black/22 to-transparent"
            />
          )}

          {/* Upper-Left Black-Grey Transparent Sound Pill + Optional Sponsored Tag */}
          <div className="absolute left-2.5 top-2.5 z-20 flex items-center gap-1.5 sm:left-3.5 sm:top-3.5 sm:gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMute();
              }}
              aria-label={isMuted ? "Unmute video" : "Mute video"}
              title={isMuted ? "Unmute (M)" : "Mute (M)"}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-neutral-900/58 px-2.5 text-white shadow-[0_8px_24px_rgba(0,0,0,0.32)] backdrop-blur-2xl transition hover:scale-105 hover:border-white/40 hover:bg-neutral-700/65 hover:text-white active:scale-95 sm:h-10 sm:px-3"
            >
              {isMuted ? (
                <VolumeX className="h-4.5 w-4.5 text-neutral-300" />
              ) : (
                <Volume2 className="h-4.5 w-4.5 text-white" />
              )}
              {!isMuted && isPlaying ? (
                <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                  <span className="w-0.5 h-2 animate-pulse rounded-full bg-white" />
                  <span className="w-0.5 h-3 animate-pulse rounded-full bg-neutral-300" />
                  <span className="w-0.5 h-1.5 animate-pulse rounded-full bg-white" />
                </span>
              ) : (
                <span className="text-[10px] font-extrabold tracking-wide text-white/90">
                  {isMuted ? "Muted" : "Sound"}
                </span>
              )}
            </button>

            {slidePost.isSponsored && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-neutral-800/80 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-md backdrop-blur-xl">
                Sponsored
              </span>
            )}
          </div>

          {/* Upper-Right Black-Grey Transparent Glass Cinema Control Island */}
          <div className="absolute right-2.5 top-2.5 z-20 flex items-center gap-0.5 rounded-full border border-white/20 bg-neutral-900/58 p-1 shadow-[0_8px_24px_rgba(0,0,0,0.32)] backdrop-blur-2xl sm:right-3.5 sm:top-3.5 sm:gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCyclePlaybackRate();
              }}
              aria-label={`Playback speed ${playbackRate}x`}
              title="Change playback speed"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-black text-neutral-100 transition hover:bg-white/18 hover:text-white"
            >
              <Gauge className="h-3.5 w-3.5" />
              <span className="tabular-nums">{playbackRate}×</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCaptions();
              }}
              aria-pressed={showCaptions}
              aria-label={showCaptions ? "Hide captions" : "Show captions"}
              title={showCaptions ? "Hide captions" : "Show captions"}
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                showCaptions
                  ? "bg-white/90 text-neutral-950 shadow-xs"
                  : "text-neutral-200 hover:bg-white/18 hover:text-white"
              }`}
            >
              <Captions className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCleanMode();
              }}
              aria-pressed={cleanMode}
              aria-label={cleanMode ? "Show player overlay" : "Cinema clean view"}
              title={cleanMode ? "Show details" : "Cinema clean view"}
              className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition ${
                cleanMode
                  ? "bg-white/90 text-neutral-950"
                  : "text-neutral-200 hover:bg-white/18 hover:text-white"
              }`}
            >
              {cleanMode ? (
                <Eye className="h-4 w-4" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleFullscreen();
              }}
              aria-label="Fullscreen"
              title="Fullscreen"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-neutral-200 transition hover:bg-white/18 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>

          {/* Buffering Spinner */}
          {isBuffering && isPlaying && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-neutral-900/65 p-3.5 backdrop-blur-xl">
              <Loader2 className="h-7 w-7 animate-spin text-white" />
            </div>
          )}

          {/* Double-Tap Heart Burst */}
          {heartBurst && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 animate-ping"
            >
              <Heart className="h-20 w-20 fill-white text-neutral-200 drop-shadow-[0_8px_24px_rgba(255,255,255,0.45)]" />
            </div>
          )}

          {/* Transient Toast (±5s / Link copied / Video saved) */}
          {seekHint && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/30 bg-neutral-900/75 px-4 py-1.5 text-sm font-black text-white shadow-xl backdrop-blur-xl">
              {seekHint}
            </div>
          )}

          {/* Center Black-Grey Transparent Play Orb when Paused */}
          {!isPlaying && !seekHint && (
            <button
              type="button"
              onClick={() => void togglePlayPause()}
              aria-label="Play video"
              className="absolute left-1/2 top-1/2 z-20 inline-flex h-[72px] w-[72px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-neutral-900/60 text-white shadow-[0_14px_45px_rgba(0,0,0,0.48)] backdrop-blur-2xl transition hover:scale-108 hover:border-white/50 hover:bg-neutral-800/75 active:scale-95"
            >
              <Play className="ml-1 h-8 w-8 fill-white text-white" />
            </button>
          )}

          {playbackError && (
            <p
              role="alert"
              className="absolute left-4 right-4 top-16 z-20 rounded-2xl border border-rose-300/60 bg-rose-950/75 px-4 py-2.5 text-center text-xs font-bold text-rose-100 shadow-lg backdrop-blur-xl"
            >
              {playbackError}
            </p>
          )}

          {/* INSTAGRAM REELS-STYLE RIGHT-HAND VERTICAL ACTION RAIL */}
          {!cleanMode && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-24 right-2.5 z-20 flex flex-col items-center gap-2.5 sm:bottom-24 sm:right-3.5 sm:gap-3"
            >
              {/* Like */}
              <button
                type="button"
                onClick={() => {
                  onToggleLike();
                  if (
                    slidePost.isSponsored &&
                    slidePost.sponsorMeta?.campaignId &&
                    !isLiked
                  ) {
                    onTrackSponsoredEvent(
                      slidePost.sponsorMeta.campaignId,
                      "engagement"
                    );
                  }
                }}
                aria-pressed={isLiked}
                aria-label="Like video"
                title={isLiked ? "Unlike" : "Like"}
                className="group flex cursor-pointer flex-col items-center gap-1 active:scale-95"
              >
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-2xl transition-all duration-200 sm:h-11 sm:w-11 ${
                    isLiked
                      ? "border-rose-400/75 bg-rose-500/35 text-rose-100 shadow-[0_8px_24px_rgba(244,63,94,0.45)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:bg-rose-500/45"
                      : "border-white/20 bg-neutral-900/58 text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:border-rose-400/70 group-hover:bg-rose-500/30 group-hover:text-rose-200 group-hover:shadow-[0_10px_26px_rgba(244,63,94,0.45)]"
                  }`}
                >
                  <Heart
                    className={`h-5 w-5 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-6 ${
                      isLiked ? "fill-rose-400 text-rose-200" : ""
                    }`}
                  />
                </span>
                <span className="text-[11px] font-extrabold tabular-nums text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] transition-colors group-hover:text-rose-200">
                  {slidePost.likesCount}
                </span>
              </button>

              {/* Comment */}
              <button
                type="button"
                onClick={onOpenComments}
                aria-label="Open comments"
                title="Comments"
                className="group flex cursor-pointer flex-col items-center gap-1 active:scale-95"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-neutral-900/58 text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] backdrop-blur-2xl transition-all duration-200 group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:border-sky-400/70 group-hover:bg-sky-500/30 group-hover:text-sky-200 group-hover:shadow-[0_10px_26px_rgba(14,165,233,0.45)] sm:h-11 sm:w-11">
                  <MessageCircle className="h-5 w-5 transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5" />
                </span>
                <span className="text-[11px] font-extrabold tabular-nums text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] transition-colors group-hover:text-sky-200">
                  {commentsDisplayCount}
                </span>
              </button>

              {/* Repost */}
              <button
                type="button"
                onClick={() => {
                  onToggleRepost();
                  if (
                    slidePost.isSponsored &&
                    slidePost.sponsorMeta?.campaignId &&
                    !isReposted
                  ) {
                    onTrackSponsoredEvent(
                      slidePost.sponsorMeta.campaignId,
                      "engagement"
                    );
                  }
                }}
                aria-pressed={isReposted}
                aria-label="Repost video"
                title={isReposted ? "Undo repost" : "Repost"}
                className="group flex cursor-pointer flex-col items-center gap-1 active:scale-95"
              >
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-2xl transition-all duration-200 sm:h-11 sm:w-11 ${
                    isReposted
                      ? "border-emerald-400/75 bg-emerald-500/32 text-emerald-100 shadow-[0_8px_24px_rgba(16,185,129,0.42)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:bg-emerald-500/42"
                      : "border-white/20 bg-neutral-900/58 text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:border-emerald-400/70 group-hover:bg-emerald-500/28 group-hover:text-emerald-200 group-hover:shadow-[0_10px_26px_rgba(16,185,129,0.45)]"
                  }`}
                >
                  <Repeat2 className="h-5 w-5 transition-transform duration-300 group-hover:rotate-180 group-hover:scale-110" />
                </span>
                <span className="text-[11px] font-extrabold tabular-nums text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] transition-colors group-hover:text-emerald-200">
                  {slidePost.repostsCount}
                </span>
              </button>

              {/* Save / Bookmark */}
              <button
                type="button"
                onClick={onToggleSave}
                aria-pressed={isSaved}
                aria-label={isSaved ? "Remove saved video" : "Save video"}
                title={isSaved ? "Saved" : "Save"}
                className="group flex cursor-pointer flex-col items-center gap-1 active:scale-95"
              >
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-2xl transition-all duration-200 sm:h-11 sm:w-11 ${
                    isSaved
                      ? "border-[#FCBC0C]/80 bg-[#FCBC0C]/30 text-[#FFE066] shadow-[0_8px_24px_rgba(252,188,12,0.45)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:bg-[#FCBC0C]/40"
                      : "border-white/20 bg-neutral-900/58 text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:border-[#FCBC0C]/75 group-hover:bg-[#FCBC0C]/26 group-hover:text-[#FFE066] group-hover:shadow-[0_10px_26px_rgba(252,188,12,0.45)]"
                  }`}
                >
                  <Bookmark
                    className={`h-5 w-5 transition-transform duration-200 group-hover:scale-115 group-hover:-translate-y-0.5 ${
                      isSaved ? "fill-[#FCBC0C] text-[#FFE066]" : ""
                    }`}
                  />
                </span>
                <span className="text-[10px] font-extrabold text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] transition-colors group-hover:text-[#FFE066]">
                  {isSaved ? "Saved" : "Save"}
                </span>
              </button>

              {/* More (...) with Floating 4-Action Tab Box to its Left */}
              <div ref={moreMenuRef} className="relative flex flex-col items-center">
                {moreMenuOpen && isActive && (
                  <div
                    role="menu"
                    aria-label="More video actions"
                    className="absolute bottom-0 right-full z-30 mr-2.5 w-52 max-w-[calc(100vw-5.25rem)] rounded-2xl border border-white/20 bg-neutral-900/92 p-1.5 text-white shadow-[0_18px_45px_rgba(0,0,0,0.62)] ring-1 ring-white/12 backdrop-blur-2xl"
                  >
                    <div className="grid grid-cols-1 gap-1">
                      {/* 1. Download (Verified users only) */}
                      <button
                        type="button"
                        role="menuitem"
                        disabled={downloadingVideo}
                        onClick={() => {
                          setMoreMenuOpen(false);
                          void handleDownloadVideo();
                        }}
                        className={`group/dl flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-xs font-extrabold transition-all duration-200 ${
                          downloadedVideo
                            ? "border-emerald-400/40 bg-emerald-500/22 text-emerald-200"
                            : "text-neutral-100 hover:border-indigo-400/45 hover:bg-indigo-500/24 hover:text-indigo-200"
                        } disabled:opacity-60`}
                      >
                        <span className="flex items-center gap-2">
                          {downloadingVideo ? (
                            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-300" />
                          ) : downloadedVideo ? (
                            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                          ) : (
                            <Download className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover/dl:translate-y-0.5 group-hover/dl:scale-110" />
                          )}
                          <span>
                            {downloadingVideo
                              ? "Downloading..."
                              : downloadedVideo
                                ? "Downloaded"
                                : "Download"}
                          </span>
                        </span>
                        {!isViewerVerified && (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-neutral-300 transition-colors group-hover/dl:text-indigo-200" />
                        )}
                      </button>

                      {/* 2. Saved / Save */}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onToggleSave();
                          setMoreMenuOpen(false);
                        }}
                        className={`group/sv flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-xs font-extrabold transition-all duration-200 ${
                          isSaved
                            ? "border-[#FCBC0C]/45 bg-[#FCBC0C]/22 text-[#FFE066]"
                            : "text-neutral-100 hover:border-[#FCBC0C]/45 hover:bg-[#FCBC0C]/22 hover:text-[#FFE066]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Bookmark
                            className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover/sv:scale-115 group-hover/sv:-translate-y-0.5 ${
                              isSaved ? "fill-[#FCBC0C] text-[#FFE066]" : ""
                            }`}
                          />
                          <span>{isSaved ? "Saved" : "Save"}</span>
                        </span>
                        {isSaved && (
                          <Check className="h-3.5 w-3.5 shrink-0 text-[#FFE066]" />
                        )}
                      </button>

                      {/* 3. Copy Video Link (Free for everyone) */}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          void handleCopyVideoLink();
                          setMoreMenuOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-xs font-extrabold transition-all duration-200 ${
                          copiedLink
                            ? "border-emerald-400/40 bg-emerald-500/22 text-emerald-200"
                            : "text-neutral-100 hover:border-white/20 hover:bg-white/15 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {copiedLink ? (
                            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                          ) : (
                            <Link2 className="h-4 w-4 shrink-0" />
                          )}
                          <span>
                            {copiedLink ? "Link Copied" : "Copy Video Link"}
                          </span>
                        </span>
                      </button>

                      {/* 4. Share Link (Free for everyone) */}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onOpenShare();
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-xs font-extrabold text-neutral-100 transition-all duration-200 hover:border-white/20 hover:bg-white/15 hover:text-white"
                      >
                        <span className="flex items-center gap-2">
                          <Share2 className="h-4 w-4 shrink-0 text-neutral-200" />
                          <span>Share Link</span>
                        </span>
                        {slidePost.sharesCount > 0 && (
                          <span className="tabular-nums text-[10px] text-white/70">
                            {slidePost.sharesCount}
                          </span>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setMoreMenuOpen((prev) => !prev)}
                  aria-expanded={moreMenuOpen}
                  aria-haspopup="menu"
                  aria-label="More options: download, save, copy link, share"
                  title="Download, Save, Copy Link & Share"
                  className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border backdrop-blur-2xl transition-all duration-200 active:scale-95 sm:h-11 sm:w-11 ${
                    moreMenuOpen
                      ? "border-white bg-white/95 text-neutral-950 shadow-md"
                      : "border-white/20 bg-neutral-900/58 text-white shadow-[0_8px_22px_rgba(0,0,0,0.32)] hover:scale-110 hover:border-white/45 hover:bg-neutral-800/80"
                  }`}
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {/* MINIMAL BOTTOM-LEFT USER PROFILE (NAME + @USERNAME ONLY) & CAPTION */}
          {!cleanMode && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-4 left-3 right-16 z-20 space-y-2 pb-[env(safe-area-inset-bottom)] sm:bottom-5 sm:left-4 sm:right-20"
            >
              {/* Borderless User Profile Avatar, Name & @username Underneath */}
              <div className="flex items-center gap-2.5 text-white">
                <Link
                  href={`/${encodeURIComponent(slidePost.authorHandle)}/profile`}
                  className="shrink-0 drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)]"
                >
                  <UserAvatar
                    src={slidePost.authorAvatar}
                    name={slidePost.authorName}
                    handle={slidePost.authorHandle}
                    shape={
                      slidePost.authorBadge === "Business"
                        ? "business"
                        : "circle"
                    }
                    className="h-9 w-9 ring-2 ring-white/40"
                    textClassName="text-xs"
                  />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Link
                      href={`/${encodeURIComponent(slidePost.authorHandle)}/profile`}
                      className="truncate text-sm font-black tracking-tight text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] hover:text-neutral-200"
                    >
                      {slidePost.authorName}
                    </Link>
                    {slidePost.authorBadge && (
                      <VerifiedTick
                        variant={
                          slidePost.authorBadge === "Business"
                            ? "business"
                            : "creator"
                        }
                        className="h-4 w-4 shrink-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]"
                      />
                    )}
                  </div>
                  <p className="truncate text-xs font-bold text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                    {slidePost.isSponsored
                      ? "Sponsored"
                      : `@${slidePost.authorHandle}`}
                  </p>
                </div>
              </div>

              {/* Toggleable Caption */}
              {showCaptions && slidePost.caption && (
                <p className="max-h-16 overflow-y-auto whitespace-pre-line rounded-2xl border border-white/10 bg-neutral-900/24 px-3.5 py-2 text-xs leading-relaxed text-white/95 backdrop-blur-md sm:text-[13px]">
                  {renderCaption(slidePost.caption)}
                </p>
              )}

              {/* Sponsored Video Ad CTA Button */}
              {slidePost.isSponsored && slidePost.sponsorMeta && (
                <div>
                  {/^(https?:\/\/|mailto:|tel:)/i.test(
                    slidePost.sponsorMeta.ctaHref
                  ) ? (
                    <a
                      href={slidePost.sponsorMeta.ctaHref}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        if (slidePost.sponsorMeta?.campaignId) {
                          onTrackSponsoredEvent(
                            slidePost.sponsorMeta.campaignId,
                            "click"
                          );
                        }
                      }}
                      className="flex items-center justify-between rounded-2xl border border-white/30 bg-neutral-800/85 px-3.5 py-2 text-xs font-black text-white shadow-md backdrop-blur-xl transition hover:bg-neutral-700/90"
                    >
                      <span className="truncate">
                        {slidePost.sponsorMeta.ctaLabel}
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" />
                    </a>
                  ) : (
                    <Link
                      href={slidePost.sponsorMeta.ctaHref}
                      onClick={() => {
                        if (slidePost.sponsorMeta?.campaignId) {
                          onTrackSponsoredEvent(
                            slidePost.sponsorMeta.campaignId,
                            "click"
                          );
                        }
                      }}
                      className="flex items-center justify-between rounded-2xl border border-white/30 bg-neutral-800/85 px-3.5 py-2 text-xs font-black text-white shadow-md backdrop-blur-xl transition hover:bg-neutral-700/90"
                    >
                      <span className="truncate">
                        {slidePost.sponsorMeta.ctaLabel}
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Passive Instagram-style Bottom Hairline Progress Line (No Buttons) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2.5px] bg-white/15"
          >
            <div
              className="h-full bg-white/85 transition-[width] duration-150"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Owner-only Remaining Hours & Delete Bar (Black-Grey Transparent Glass Theme) */}
        {isOwner && onDeleteOwnPost && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 bg-neutral-900/80 px-4 py-2.5 text-xs backdrop-blur-xl sm:px-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-200/90 px-3 py-1 text-[11px] font-black text-neutral-950">
              <Clock className="h-3.5 w-3.5 text-neutral-950" />
              <span>
                {remainingAvailability
                  ? remainingAvailability.hoursRemainingLabel
                  : "Your video post"}
              </span>
            </span>
            <button
              type="button"
              disabled={deletingPost}
              onClick={onDeleteOwnPost}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-neutral-950/90 px-3.5 py-1.5 text-[11px] font-extrabold text-neutral-100 transition hover:bg-white hover:text-neutral-950 disabled:opacity-50"
            >
              {deletingPost ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>{deletingPost ? "Deleting..." : "Delete video"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VideoPlayerView({
  post,
  viewer,
  homeHref,
  loginHref,
  isLiked,
  isReposted,
  authPrompt,
  actionError,
  commentInput,
  commentSubmitting,
  deletingPost,
  remainingAvailability,
  onCommentInputChange,
  onToggleLike,
  onToggleRepost,
  onAddComment,
  onReplyComment,
  requireAuthForAction,
  onOpenShare,
  onDeleteOwnPost,
}: VideoPlayerViewProps) {
  const router = useRouter();
  const { isDark } = useJomveraTheme();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const localCommentSeqRef = useRef(0);

  // Global cinema preferences across swiped videos
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [rateIndex, setRateIndex] = useState(0);
  const [cleanMode, setCleanMode] = useState(false);

  // Additional videos + Sponsored Video Ads fetched for TikTok-style vertical swiping
  const [extraVideos, setExtraVideos] = useState<SocialPost[]>([]);
  const [sponsoredVideoAds, setSponsoredVideoAds] = useState<SocialPost[]>([]);
  const [likedExtraIds, setLikedExtraIds] = useState<string[]>([]);
  const [repostedExtraIds, setRepostedExtraIds] = useState<string[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<string[]>(() =>
    socialStore.getSavedPostIds()
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [commentsDrawerPostId, setCommentsDrawerPostId] = useState<
    string | null
  >(null);
  const [extraCommentDraft, setExtraCommentDraft] = useState("");
  const [extraCommentBusy, setExtraCommentBusy] = useState(false);
  const [shareExtraPost, setShareExtraPost] = useState<SocialPost | null>(null);
  const [verifiedGatePost, setVerifiedGatePost] = useState<SocialPost | null>(
    null
  );
  const [gateCopied, setGateCopied] = useState(false);
  const [localAlert, setLocalAlert] = useState("");
  const [renderTimeMs] = useState(() => Date.now());

  const trackSponsoredEvent = useCallback(
    (campaignId: string, eventType: "impression" | "click" | "engagement") => {
      if (!campaignId) return;
      void fetch("/api/ads/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId, eventType }),
      }).catch(() => {
        // Non-blocking ad analytics
      });
    },
    []
  );

  // Load other creators' active videos AND active Sponsored Video Ads for seamless vertical swiping
  useEffect(() => {
    let active = true;
    const loadMoreVideos = async () => {
      try {
        const [postsRes, adsRes] = await Promise.all([
          fetch("/api/posts?mediaType=video&limit=20", { cache: "no-store" }),
          fetch("/api/ads?publicFeed=1&mediaType=video&limit=8", {
            cache: "no-store",
          }).catch(() => null),
        ]);

        if (postsRes.ok && active) {
          const json: {
            posts?: RawVideoFeedRow[];
            likedPostIds?: string[];
            repostedPostIds?: string[];
            followingHandles?: string[];
          } = await postsRes.json();

          if (!active) return;

          const viewerHandleLower = (viewer.username || "").toLowerCase();
          const followSet = new Set(
            (json.followingHandles || []).map((h) => h.toLowerCase())
          );

          const mapped = (json.posts || [])
            .map(mapVideoFeedRow)
            .filter((item): item is SocialPost => {
              if (!item) return false;
              if (item.id === post.id) return false;
              if (item.deletedAt || isPostExpired(item)) return false;
              if (
                item.isPrivateAuthor &&
                item.authorHandle.toLowerCase() !== viewerHandleLower &&
                !followSet.has(item.authorHandle.toLowerCase())
              ) {
                return false;
              }
              return true;
            });

          setExtraVideos(mapped);
          if (Array.isArray(json.likedPostIds)) {
            setLikedExtraIds(json.likedPostIds);
          }
          if (Array.isArray(json.repostedPostIds)) {
            setRepostedExtraIds(json.repostedPostIds);
          }
        }

        if (adsRes && adsRes.ok && active) {
          const adsJson: { ads?: PublicSponsoredVideoAdRow[] } =
            await adsRes.json();
          if (!active) return;
          const mappedAds = (adsJson.ads || [])
            .filter((row) => Boolean(row.mediaUrl))
            .map(mapSponsoredVideoAdToPost);
          setSponsoredVideoAds(mappedAds);
        }
      } catch {
        // Keep primary video smoothly even if offline
      }
    };

    void loadMoreVideos();
    return () => {
      active = false;
    };
  }, [post.id, viewer.username]);

  const videoFeed = useMemo<SocialPost[]>(
    () => interleaveSponsoredVideos(post, extraVideos, sponsoredVideoAds),
    [post, extraVideos, sponsoredVideoAds]
  );

  // Observe which video slide is snapped into view (TikTok auto-switch)
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute("data-slide-index");
            const idx = idxAttr ? Number(idxAttr) : NaN;
            if (Number.isFinite(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      { root, threshold: [0.6, 0.85] }
    );

    for (const el of slideRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [videoFeed.length]);

  const scrollToSlide = useCallback(
    (targetIdx: number) => {
      const clamped = Math.max(0, Math.min(videoFeed.length - 1, targetIdx));
      const el = slideRefs.current[clamped];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [videoFeed.length]
  );

  // Up/Down arrow keys to switch videos on desktop
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowDown" && activeIndex < videoFeed.length - 1) {
        event.preventDefault();
        scrollToSlide(activeIndex + 1);
      } else if (event.key === "ArrowUp" && activeIndex > 0) {
        event.preventDefault();
        scrollToSlide(activeIndex - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, scrollToSlide, videoFeed.length]);

  const toggleSavePost = (targetPostId: string) => {
    setSavedPostIds((prev) => {
      const next = prev.includes(targetPostId)
        ? prev.filter((id) => id !== targetPostId)
        : [...prev, targetPostId];
      socialStore.saveSavedPostIds(next);
      return next;
    });
  };

  const toggleExtraLike = async (target: SocialPost) => {
    if (!requireAuthForAction("like this video")) return;
    const currentlyLiked = likedExtraIds.includes(target.id);
    const nextEnabled = !currentlyLiked;

    setLikedExtraIds((prev) =>
      nextEnabled ? [...prev, target.id] : prev.filter((id) => id !== target.id)
    );
    const updateCount = (list: SocialPost[]) =>
      list.map((p) =>
        p.id === target.id
          ? { ...p, likesCount: Math.max(0, p.likesCount + (nextEnabled ? 1 : -1)) }
          : p
      );
    setExtraVideos(updateCount);
    setSponsoredVideoAds(updateCount);

    if (target.id.startsWith("ad-campaign-")) return;

    try {
      await fetch(`/api/posts/${encodeURIComponent(target.id)}/interactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like", enabled: nextEnabled }),
      });
    } catch {
      // Optimistic fallback
    }
  };

  const toggleExtraRepost = async (target: SocialPost) => {
    if (!requireAuthForAction("repost this video")) return;
    const currentlyReposted = repostedExtraIds.includes(target.id);
    const nextEnabled = !currentlyReposted;

    setRepostedExtraIds((prev) =>
      nextEnabled ? [...prev, target.id] : prev.filter((id) => id !== target.id)
    );
    const updateCount = (list: SocialPost[]) =>
      list.map((p) =>
        p.id === target.id
          ? {
              ...p,
              repostsCount: Math.max(
                0,
                p.repostsCount + (nextEnabled ? 1 : -1)
              ),
            }
          : p
      );
    setExtraVideos(updateCount);
    setSponsoredVideoAds(updateCount);

    if (target.id.startsWith("ad-campaign-")) return;

    try {
      await fetch(`/api/posts/${encodeURIComponent(target.id)}/interactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "repost", enabled: nextEnabled }),
      });
    } catch {
      // Optimistic fallback
    }
  };

  const handleSubmitExtraComment = async (
    targetPost: SocialPost,
    content: string
  ) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    if (!requireAuthForAction("reply to this video")) return;

    if (targetPost.id.startsWith("ad-campaign-")) {
      localCommentSeqRef.current += 1;
      const addedLocal: PostCommentItem = {
        id: `ad-c-${localCommentSeqRef.current}`,
        authorName: viewer.username || "Jomvera Member",
        authorHandle: viewer.username || "member",
        authorAvatar: "",
        content: trimmed,
        createdAt: "Just now",
      };
      setSponsoredVideoAds((prev) =>
        prev.map((p) =>
          p.id === targetPost.id
            ? {
                ...p,
                commentsCount: (p.commentsCount || p.comments.length) + 1,
                comments: [...p.comments, addedLocal],
              }
            : p
        )
      );
      if (targetPost.sponsorMeta?.campaignId) {
        trackSponsoredEvent(targetPost.sponsorMeta.campaignId, "engagement");
      }
      setExtraCommentDraft("");
      return;
    }

    setExtraCommentBusy(true);
    setLocalAlert("");
    try {
      const res = await fetch(
        `/api/posts/${encodeURIComponent(targetPost.id)}/interactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "comment", content: trimmed }),
        }
      );
      const data: {
        comment?: {
          id: string;
          content: string;
          author?: {
            full_name?: string | null;
            handle?: string | null;
            avatar_url?: string | null;
          } | null;
        };
        error?: string;
      } = await res.json();

      if (!res.ok || !data.comment) {
        throw new Error(data.error || "Unable to post reply.");
      }

      const added: PostCommentItem = {
        id: data.comment.id,
        authorName:
          data.comment.author?.full_name || viewer.username || "Jomvera Member",
        authorHandle:
          data.comment.author?.handle || viewer.username || "member",
        authorAvatar: data.comment.author?.avatar_url || "",
        content: data.comment.content,
        createdAt: "Just now",
      };

      setExtraVideos((prev) =>
        prev.map((p) =>
          p.id === targetPost.id
            ? {
                ...p,
                commentsCount: (p.commentsCount || p.comments.length) + 1,
                comments: [...p.comments, added],
              }
            : p
        )
      );
      setExtraCommentDraft("");
    } catch (err: unknown) {
      setLocalAlert(
        err instanceof Error ? err.message : "Unable to post reply."
      );
    } finally {
      setExtraCommentBusy(false);
    }
  };

  const [liveDrawerComments, setLiveDrawerComments] = useState<
    Record<string, PostCommentItem[]>
  >({});

  const drawerPost = useMemo(() => {
    if (!commentsDrawerPostId) return null;
    const found =
      videoFeed.find((item) => item.id === commentsDrawerPostId) || null;
    if (!found) return null;
    const synced = liveDrawerComments[found.id];
    if (!synced) return found;
    const byId = new Map<string, PostCommentItem>();
    for (const c of synced) byId.set(c.id, c);
    for (const c of found.comments) {
      if (!byId.has(c.id)) byId.set(c.id, c);
    }
    const merged = Array.from(byId.values());
    return {
      ...found,
      comments: merged,
      commentsCount: Math.max(found.commentsCount || 0, merged.length),
    };
  }, [commentsDrawerPostId, liveDrawerComments, videoFeed]);

  // Refresh latest comments from all users whenever a video's comments drawer opens
  useEffect(() => {
    if (!commentsDrawerPostId) return;
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        commentsDrawerPostId
      )
    ) {
      return;
    }
    let active = true;
    const refreshDrawerComments = async () => {
      try {
        const res = await fetch(
          `/api/posts/${encodeURIComponent(commentsDrawerPostId)}/interactions`,
          { cache: "no-store" }
        );
        if (!res.ok || !active) return;
        const data: {
          comments?: PostCommentItem[];
          commentsCount?: number;
        } = await res.json();
        if (!active || !Array.isArray(data.comments)) return;
        setLiveDrawerComments((prev) => ({
          ...prev,
          [commentsDrawerPostId]: data.comments!,
        }));
        setExtraVideos((prev) =>
          prev.map((item) =>
            item.id === commentsDrawerPostId
              ? {
                  ...item,
                  comments: data.comments!,
                  commentsCount:
                    typeof data.commentsCount === "number"
                      ? data.commentsCount
                      : data.comments!.length,
                }
              : item
          )
        );
      } catch {
        // Keep current comments if offline
      }
    };
    void refreshDrawerComments();
    return () => {
      active = false;
    };
  }, [commentsDrawerPostId]);

  const isDrawerPrimary = drawerPost?.id === post.id;
  const playbackRate = PLAYBACK_RATES[rateIndex];

  if (!post.media[0]) return null;

  return (
    <div
      className={`fixed inset-0 z-40 flex h-dvh w-full flex-col overflow-hidden transition-colors duration-300 ${
        isDark
          ? "bg-gradient-to-b from-[#0C0C10] via-[#16161D] to-[#09090C] text-white"
          : "bg-gradient-to-b from-[#F4F4F7] via-[#ECECF1] to-[#E6E6EC] text-neutral-950"
      }`}
    >
      {/* Black-Grey Transparent & White Crystal-Glass Navigation Header */}
      <header
        className={`z-30 shrink-0 backdrop-blur-2xl transition-colors duration-300 ${
          isDark
            ? "jomvera-vp-header-dark border-b border-white/14 bg-neutral-900/72"
            : "border-b border-neutral-300/75 bg-white/80"
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2 sm:px-6 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  router.back();
                } else {
                  router.push(homeHref);
                }
              }}
              aria-label="Go back"
              title="Back"
              className="jomvera-vp-back-ios inline-flex h-9 shrink-0 cursor-pointer items-center gap-0.5 rounded-full pl-2 pr-3 text-xs font-bold text-white shadow-[0_6px_18px_rgba(0,0,0,0.28)] backdrop-blur-2xl transition active:scale-95"
            >
              <ChevronLeft className="-ml-0.5 h-5 w-5 stroke-[2.6]" />
              <span className="hidden sm:inline">Back</span>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle variant="compact" />
            {viewer.isAuthenticated ? (
              <Link
                href={homeHref}
                className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition sm:px-4 sm:py-2 sm:text-xs ${
                  isDark
                    ? "border border-white/20 bg-neutral-800/80 text-white hover:bg-white hover:text-neutral-950"
                    : "bg-neutral-950 text-white hover:bg-neutral-800"
                }`}
              >
                Open Feed
              </Link>
            ) : (
              <>
                <Link
                  href={loginHref}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold backdrop-blur-md transition sm:px-4 sm:py-2 sm:text-xs ${
                    isDark
                      ? "border border-white/20 bg-neutral-800/70 text-white hover:border-white/40 hover:bg-neutral-700/80"
                      : "border border-neutral-300/80 bg-white/70 text-neutral-950 hover:bg-neutral-100"
                  }`}
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className={`hidden rounded-full px-3 py-1.5 text-[11px] font-extrabold transition min-[380px]:inline-flex sm:px-4 sm:py-2 sm:text-xs ${
                    isDark
                      ? "bg-white text-neutral-950 hover:bg-neutral-200"
                      : "bg-neutral-950 text-white hover:bg-neutral-800"
                  }`}
                >
                  Join Jomvera
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Inline Auth Prompt or Action Error */}
      {(authPrompt && !viewer.isAuthenticated) || actionError || localAlert ? (
        <div
          className={`z-20 border-b px-4 py-2 text-center text-xs font-bold backdrop-blur-xl ${
            isDark
              ? "border-white/12 bg-neutral-900/85 text-neutral-100"
              : "border-neutral-200 bg-neutral-100/95 text-neutral-900"
          }`}
        >
          {authPrompt && !viewer.isAuthenticated ? (
            <span className="inline-flex flex-wrap items-center justify-center gap-2">
              <Lock className="h-3.5 w-3.5 text-neutral-500" />
              <span>{authPrompt}</span>
              <Link
                href={loginHref}
                className="rounded-full bg-neutral-950 px-3 py-0.5 text-[11px] font-extrabold text-white"
              >
                Sign in
              </Link>
            </span>
          ) : (
            <span className="text-rose-600">{actionError || localAlert}</span>
          )}
        </div>
      ) : null}

      {/* TikTok-Style Vertical Scroll-Snap Cinema Video Feed */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <div
          ref={scrollContainerRef}
          className="h-full w-full snap-y snap-mandatory overflow-y-auto overscroll-y-contain scroll-smooth"
        >
          {videoFeed.map((slidePost, idx) => {
            const isPrimary = slidePost.id === post.id;
            const slideIsOwner = isPrimary
              ? viewer.isOwner
              : Boolean(
                  viewer.username &&
                    slidePost.authorHandle.toLowerCase() ===
                      viewer.username.toLowerCase()
                );
            const slideRemaining = isPrimary
              ? remainingAvailability
              : slideIsOwner
                ? formatRemainingAvailability(slidePost.expiresAt, renderTimeMs)
                : null;
            const slideIsLiked = isPrimary
              ? isLiked
              : likedExtraIds.includes(slidePost.id);
            const slideIsReposted = isPrimary
              ? isReposted
              : repostedExtraIds.includes(slidePost.id);
            const slideIsSaved = savedPostIds.includes(slidePost.id);

            return (
              <div
                key={slidePost.id}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                data-slide-index={idx}
                className="h-full min-h-full w-full shrink-0 snap-start snap-always"
              >
                <VideoSlideCard
                  slidePost={slidePost}
                  isPrimary={isPrimary}
                  isActive={activeIndex === idx}
                  isMuted={isMuted}
                  showCaptions={showCaptions}
                  playbackRate={playbackRate}
                  cleanMode={cleanMode}
                  isOwner={slideIsOwner}
                  isViewerVerified={viewer.isVerified}
                  isLiked={slideIsLiked}
                  isReposted={slideIsReposted}
                  isSaved={slideIsSaved}
                  deletingPost={isPrimary ? deletingPost : false}
                  remainingAvailability={slideRemaining}
                  onToggleMute={() => setIsMuted((prev) => !prev)}
                  onToggleCaptions={() => setShowCaptions((prev) => !prev)}
                  onCyclePlaybackRate={() =>
                    setRateIndex((prev) => (prev + 1) % PLAYBACK_RATES.length)
                  }
                  onToggleCleanMode={() => setCleanMode((prev) => !prev)}
                  onToggleLike={() => {
                    if (isPrimary) {
                      void onToggleLike();
                    } else {
                      void toggleExtraLike(slidePost);
                    }
                  }}
                  onToggleRepost={() => {
                    if (isPrimary) {
                      void onToggleRepost();
                    } else {
                      void toggleExtraRepost(slidePost);
                    }
                  }}
                  onToggleSave={() => toggleSavePost(slidePost.id)}
                  onOpenComments={() => setCommentsDrawerPostId(slidePost.id)}
                  onOpenShare={() => {
                    if (isPrimary) {
                      onOpenShare();
                    } else {
                      setShareExtraPost(slidePost);
                    }
                  }}
                  onRequestVerifiedDownload={() => {
                    setGateCopied(false);
                    setVerifiedGatePost(slidePost);
                  }}
                  onTrackSponsoredEvent={trackSponsoredEvent}
                  onDeleteOwnPost={
                    isPrimary ? () => void onDeleteOwnPost() : undefined
                  }
                />
              </div>
            );
          })}
        </div>

        {/* Desktop Up / Down Quick Swipe Navigation Controls */}
        {videoFeed.length > 1 && (
          <div className="pointer-events-none fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-2.5 md:flex lg:right-6">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => scrollToSlide(activeIndex - 1)}
              aria-label="Previous video"
              className="pointer-events-auto inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-neutral-900/68 text-white shadow-lg backdrop-blur-xl transition hover:border-white/45 hover:bg-neutral-700/85 hover:text-white disabled:opacity-35"
            >
              <ChevronUp className="h-5 w-5" />
            </button>
            <button
              type="button"
              disabled={activeIndex >= videoFeed.length - 1}
              onClick={() => scrollToSlide(activeIndex + 1)}
              aria-label="Next video"
              className="pointer-events-auto inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-neutral-900/68 text-white shadow-lg backdrop-blur-xl transition hover:border-white/45 hover:bg-neutral-700/85 hover:text-white disabled:opacity-35"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Redesigned Comments Slide-Up Drawer */}
      {drawerPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Video replies"
          className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-950/65 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setCommentsDrawerPostId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-white/14 bg-neutral-900/95 shadow-[0_24px_70px_rgba(0,0,0,0.68)] backdrop-blur-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-black text-white">Replies</h2>
                    <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-extrabold tabular-nums text-white/90">
                      {Math.max(
                        drawerPost.commentsCount || 0,
                        drawerPost.comments.length
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-neutral-400">
                    @{drawerPost.authorHandle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCommentsDrawerPostId(null)}
                aria-label="Close comments"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition-all duration-200 hover:rotate-90 hover:bg-white hover:text-neutral-950 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-transparent px-4 py-4 sm:px-5">
              {drawerPost.comments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-5 py-8 text-center">
                  <MessageCircle className="mx-auto h-6 w-6 text-white/25" />
                  <p className="mt-2 text-xs font-extrabold text-white/85">
                    No replies yet
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Be the first to drop a reply on this video.
                  </p>
                </div>
              ) : (
                drawerPost.comments.map((comment) => (
                  <CommentThreadItem
                    key={comment.id}
                    comment={comment}
                    postId={drawerPost.id}
                    variant="dark"
                    onReply={(replyText) =>
                      isDrawerPrimary
                        ? onReplyComment(replyText)
                        : handleSubmitExtraComment(drawerPost, replyText)
                    }
                    requireAuth={requireAuthForAction}
                  />
                ))
              )}
            </div>

            <div className="border-t border-white/10 bg-neutral-950/35 px-4 py-3 sm:px-5">
              {viewer.isAuthenticated ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isDrawerPrimary) {
                      void onAddComment(e);
                    } else {
                      void handleSubmitExtraComment(
                        drawerPost,
                        extraCommentDraft
                      );
                    }
                  }}
                >
                  <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-1 pl-4 pr-1 transition hover:border-[#FCBC0C]/45 focus-within:border-[#FCBC0C] focus-within:bg-white/[0.09] focus-within:ring-2 focus-within:ring-[#FCBC0C]/20">
                    <input
                      type="text"
                      value={isDrawerPrimary ? commentInput : extraCommentDraft}
                      onChange={(e) =>
                        isDrawerPrimary
                          ? onCommentInputChange(e.target.value)
                          : setExtraCommentDraft(e.target.value)
                      }
                      placeholder="Write a reply..."
                      maxLength={1000}
                      className="min-w-0 flex-1 bg-transparent py-1 text-xs text-white placeholder:text-neutral-400 outline-none"
                    />
                    <button
                      type="submit"
                      disabled={
                        isDrawerPrimary
                          ? !commentInput.trim() || commentSubmitting
                          : !extraCommentDraft.trim() || extraCommentBusy
                      }
                      aria-label="Send reply"
                      className="jomvera-comment-send inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#FCBC0C] text-neutral-950 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      {(isDrawerPrimary ? commentSubmitting : extraCommentBusy) ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-neutral-400">
                    Sign in to reply to @{drawerPost.authorHandle}.
                  </p>
                  <Link
                    href={loginHref}
                    className="rounded-full bg-[#FCBC0C] px-4 py-1.5 text-xs font-extrabold text-neutral-950 transition hover:bg-[#ffd23f]"
                  >
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verified-Only Video Download Gate Modal */}
      {verifiedGatePost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Verified users only download"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md"
          onClick={() => setVerifiedGatePost(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/22 bg-neutral-900/90 p-5 text-white shadow-2xl ring-1 ring-white/15 backdrop-blur-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/12 text-white ring-1 ring-white/25">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-base font-black text-white">
                      Verified Users Only
                    </h2>
                    <VerifiedTick variant="creator" className="h-4 w-4" />
                  </div>
                  <p className="text-[11px] font-bold text-neutral-300">
                    Jomvera Creator Pro · ₦1,500/mo
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVerifiedGatePost(null)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white/80 transition hover:bg-white/22 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3.5 text-xs leading-relaxed text-white/85">
              Direct video downloads are unlocked exclusively for{" "}
              <strong className="text-white">Verified Jomvera</strong>{" "}
              members. You can still share this video or copy its link for free!
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <Link
                href={viewer.isAuthenticated ? "/subscriptions" : loginHref}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-black text-neutral-950 shadow-md transition hover:bg-neutral-200"
              >
                <Download className="h-4 w-4" />
                <span>
                  {viewer.isAuthenticated
                    ? "Get Verified to Download Videos"
                    : "Sign In & Get Verified"}
                </span>
              </Link>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const url = getPostPermalinkUrl(verifiedGatePost.id);
                    try {
                      await navigator.clipboard?.writeText(url);
                      setGateCopied(true);
                      window.setTimeout(() => setGateCopied(false), 2000);
                    } catch {
                      // Ignore clipboard denial
                    }
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-extrabold text-white transition hover:border-white/40 hover:bg-white/22 hover:text-white"
                >
                  {gateCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-white" />
                      <span>Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = verifiedGatePost;
                    setVerifiedGatePost(null);
                    if (target.id === post.id) {
                      onOpenShare();
                    } else {
                      setShareExtraPost(target);
                    }
                  }}
                  className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-extrabold text-white transition hover:border-white/40 hover:bg-white/22 hover:text-white"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share Video</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Share Modal for Swiped Videos */}
      {shareExtraPost && (
        <SharePostModal
          post={shareExtraPost}
          isOpen={Boolean(shareExtraPost)}
          onClose={() => setShareExtraPost(null)}
          onShared={() => {
            const inc = (list: SocialPost[]) =>
              list.map((item) =>
                item.id === shareExtraPost.id
                  ? { ...item, sharesCount: item.sharesCount + 1 }
                  : item
              );
            setExtraVideos(inc);
            setSponsoredVideoAds(inc);
          }}
        />
      )}
    </div>
  );
}
