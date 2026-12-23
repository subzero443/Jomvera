"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/jomvera/AppShell";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import SponsoredAdsManager from "@/components/jomvera/SponsoredAdsManager";
import CampusEventsSection from "@/components/jomvera/CampusEventsSection";
import {
  BUSINESS_CATEGORIES,
  TRENDING_PLACES,
  BusinessCategoryId,
  BusinessGalleryItem,
  BusinessProfile,
} from "@/lib/jomvera-businesses";
import {
  compressImageFile,
  inspectAndPrepareVideoFile,
} from "@/lib/media/client-compress";
import { socialStore } from "@/lib/jomvera-store";
import {
  CAMPUS_BUSINESS_PLANS,
  type CampusBusinessPlanTier,
  type SponsoredAdCampaignId,
} from "@/types/database";
import { isSponsoredAdCampaignId } from "@/lib/subscriptions";
import {
  Calendar,
  Search,
  MapPin,
  Star,
  Megaphone,
  MessageCircle,
  Flame,
  ArrowRight,
  Tag,
  Store,
  Loader2,
  Plus,
  X,
  CheckCircle2,
  CreditCard,
  Camera,
  Image as ImageIcon,
  Film,
  Trash2,
} from "lucide-react";

function DiscoverBusinessesInner({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const searchParams = useSearchParams();
  const advertiseParam = searchParams.get("advertise");
  const purposeParam = searchParams.get("purpose");
  const initialView: "businesses" | "events" | "ads" =
    searchParams.get("view") === "events" || purposeParam === "sponsored_event"
      ? "events"
      : searchParams.get("view") === "ads" ||
          Boolean(advertiseParam) ||
          purposeParam === "promoted_post"
        ? "ads"
        : "businesses";
  const initialAdPlan: SponsoredAdCampaignId = isSponsoredAdCampaignId(
    advertiseParam
  )
    ? advertiseParam
    : "PROMO_7_DAYS";

  const [discoverView, setDiscoverView] = useState<
    "businesses" | "events" | "ads"
  >(initialView);
  const [eventModalSignal, setEventModalSignal] = useState(0);
  const [eventsCount, setEventsCount] = useState(
    () => socialStore.getEvents().length
  );
  const [settings] = useState(() => socialStore.getSettings());
  const [businesses, setBusinesses] = useState<BusinessProfile[]>(() =>
    socialStore.getBusinesses()
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    "all" | BusinessCategoryId
  >("all");
  const [selectedCampus, setSelectedCampus] = useState<string>("all");
  const DISCOVER_CAMPUS_FILTERS = [
    { id: "all", label: "All Campuses" },
    { id: "FUTA", label: "FUTA" },
    { id: "OAU", label: "OAU" },
    { id: "UNILAG", label: "UNILAG" },
    { id: "UI", label: "UI" },
    { id: "UNIBEN", label: "UNIBEN" },
  ] as const;

  // Campus Business Listing Modal (Basic ₦8,000/mo & Premium ₦12,000/mo — isolated from user badge)
  const [listBizOpen, setListBizOpen] = useState(false);
  const [bizPlanTier, setBizPlanTier] = useState<CampusBusinessPlanTier>("basic");
  const selectedBizPlan = CAMPUS_BUSINESS_PLANS[bizPlanTier];
  const [bizName, setBizName] = useState("");
  const [bizCategory, setBizCategory] = useState<BusinessCategoryId>("food");
  const [bizType, setBizType] = useState<"Local Business" | "Corporate Brand">(
    "Local Business"
  );
  const [bizCampus, setBizCampus] = useState("FUTA");
  const [bizLocation, setBizLocation] = useState("");
  const [bizWhatsapp, setBizWhatsapp] = useState("");
  const [bizHours, setBizHours] = useState("Mon–Sat · 9:00 AM – 8:00 PM");
  const [bizOffer, setBizOffer] = useState("");
  const [bizDesc, setBizDesc] = useState("");
  const [bizProductName, setBizProductName] = useState("");
  const [bizProductPrice, setBizProductPrice] = useState("");
  const [bizLogoUrl, setBizLogoUrl] = useState("");
  const [bizCoverUrl, setBizCoverUrl] = useState("");
  const [bizGalleryMedia, setBizGalleryMedia] = useState<BusinessGalleryItem[]>(
    []
  );
  const [bizUploadingMedia, setBizUploadingMedia] = useState<
    null | "logo" | "cover" | "gallery"
  >(null);
  const [bizEmail, setBizEmail] = useState(() => settings.email || "");
  const [bizSubmitting, setBizSubmitting] = useState(false);
  const [bizError, setBizError] = useState("");
  const [bizBanner, setBizBanner] = useState<{
    message: string;
    slug?: string | null;
  } | null>(null);
  const [bizBannerError, setBizBannerError] = useState("");

  useEffect(() => {
    let active = true;
    const loadRemoteBusinessesAndEmail = async () => {
      try {
        const [bizRes, meRes, evtsRes] = await Promise.all([
          fetch("/api/businesses", { cache: "no-store" }),
          fetch("/api/auth/me", { cache: "no-store" }),
          fetch("/api/events", { cache: "no-store" }),
        ]);

        if (active && evtsRes.ok) {
          const evtsJson: { events?: Array<{ id: string }> } =
            await evtsRes.json();
          if (Array.isArray(evtsJson.events)) {
            const fallback = socialStore.getEvents();
            const liveIds = new Set(evtsJson.events.map((e) => e.id));
            setEventsCount(
              evtsJson.events.length +
                fallback.filter((item) => !liveIds.has(item.id)).length
            );
          }
        }

        if (active && bizRes.ok) {
          const bizJson: { businesses?: BusinessProfile[] } =
            await bizRes.json();
          if (Array.isArray(bizJson.businesses) && bizJson.businesses.length > 0) {
            const remote = bizJson.businesses;
            setBusinesses((prev) => {
              const remoteSlugs = new Set(remote.map((b) => b.slug));
              return [
                ...remote,
                ...prev.filter((b) => !remoteSlugs.has(b.slug)),
              ];
            });
          }
        }

        if (active && meRes.ok) {
          const meJson: { profile?: { email?: string | null; campus?: string | null } } =
            await meRes.json();
          if (meJson.profile?.email) {
            setBizEmail((prev) => prev || meJson.profile?.email || "");
          }
          if (meJson.profile?.campus) {
            setBizCampus((prev) => prev || meJson.profile?.campus || "FUTA");
          }
        }
      } catch {
        // Keep curated feed quietly if offline
      }
    };

    void loadRemoteBusinessesAndEmail();
    return () => {
      active = false;
    };
  }, []);

  // Verify Paystack Campus Business Listing callback (?payment=success&reference=...&purpose=business_listing)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference");
    const purpose = params.get("purpose");
    const callbackSlug = params.get("businessSlug");
    if (!reference || purpose !== "business_listing") return;

    let active = true;
    const verifyListingPayment = async () => {
      try {
        const res = await fetch(
          `/api/payments/paystack/verify?reference=${encodeURIComponent(reference)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            data.error || "Unable to verify Campus Business Profile subscription."
          );
        }

        const listRes = await fetch("/api/businesses", { cache: "no-store" });
        if (active && listRes.ok) {
          const listJson: { businesses?: BusinessProfile[] } =
            await listRes.json();
          if (Array.isArray(listJson.businesses)) {
            const remote = listJson.businesses;
            setBusinesses((prev) => {
              const remoteSlugs = new Set(remote.map((b) => b.slug));
              return [
                ...remote,
                ...prev.filter((b) => !remoteSlugs.has(b.slug)),
              ];
            });
          }
        }

        if (active) {
          const paidPlanParam = params.get("businessPlan");
          const paidPlanMeta =
            paidPlanParam === "premium"
              ? CAMPUS_BUSINESS_PLANS.premium
              : CAMPUS_BUSINESS_PLANS.basic;
          setBizBanner({
            message: `Payment verified! Your ${paidPlanMeta.name} (₦${paidPlanMeta.amount.toLocaleString("en-NG")}/month) is now live in the Campus Businesses feed. Your personal user account was not changed.`,
            slug: data.businessSlug || callbackSlug || null,
          });
        }
      } catch (err: unknown) {
        if (active) {
          setBizBannerError(
            err instanceof Error
              ? err.message
              : "Unable to verify Campus Business Profile payment."
          );
        }
      } finally {
        if (active) {
          params.delete("reference");
          params.delete("payment");
          params.delete("purpose");
          params.delete("businessSlug");
          params.delete("businessPlan");
          const query = params.toString();
          window.history.replaceState(
            {},
            "",
            `${window.location.pathname}${query ? `?${query}` : ""}`
          );
        }
      }
    };

    void verifyListingPayment();
    return () => {
      active = false;
    };
  }, []);

  const uploadBusinessMediaFile = async (
    file: File,
    purpose: "logo" | "cover" | "gallery"
  ) => {
    setBizError("");
    setBizUploadingMedia(purpose);
    try {
      const isVideo = file.type.startsWith("video/");
      if ((purpose === "logo" || purpose === "cover") && isVideo) {
        throw new Error("Please select an image file (JPEG, PNG, or WEBP) for your business picture.");
      }

      const formData = new FormData();
      if (isVideo) {
        const prepared = await inspectAndPrepareVideoFile(file);
        formData.append("file", prepared.file);
        formData.append("mediaKind", "video");
        if (prepared.durationSeconds > 0) {
          formData.append("durationSeconds", String(prepared.durationSeconds));
        }
      } else {
        const prepared = await compressImageFile(file);
        formData.append("file", prepared.file);
        formData.append("mediaKind", "image");
      }

      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || typeof data.url !== "string") {
        throw new Error(data.error || "Unable to upload media file.");
      }

      if (purpose === "logo") {
        setBizLogoUrl(data.url);
      } else if (purpose === "cover") {
        setBizCoverUrl(data.url);
      } else {
        setBizGalleryMedia((prev) =>
          [
            ...prev,
            {
              id: `gm-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: (isVideo ? "video" : "image") as "image" | "video",
              url: data.url,
            },
          ].slice(0, 12)
        );
      }
    } catch (err: unknown) {
      setBizError(
        err instanceof Error ? err.message : "Unable to upload media file."
      );
    } finally {
      setBizUploadingMedia(null);
    }
  };

  const handleCreateCampusBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bizName.trim() || bizSubmitting || bizUploadingMedia) return;

    setBizError("");
    setBizSubmitting(true);

    try {
      const createRes = await fetch("/api/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: bizName.trim(),
          category: bizCategory,
          businessType: bizType,
          campus: bizCampus.trim() || "FUTA",
          location: bizLocation.trim(),
          whatsappNumber: bizWhatsapp.trim(),
          phone: bizWhatsapp.trim(),
          operatingHours: bizHours.trim(),
          promoOffer: bizOffer.trim(),
          description: bizDesc.trim(),
          starterProductName: bizProductName.trim(),
          starterProductPrice: bizProductPrice.trim(),
          logoUrl: bizLogoUrl || undefined,
          coverUrl: bizCoverUrl || undefined,
          galleryMedia: bizGalleryMedia,
        }),
      });
      const createData = await createRes.json();
      if (!createRes.ok || !createData.business) {
        throw new Error(
          createData.error || "Sign in to create a Campus Business Profile."
        );
      }

      const createdBiz = createData.business as BusinessProfile;

      const payRes = await fetch("/api/payments/paystack/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planTier: "BUSINESS",
          billingCycle: "monthly",
          businessScope: "campus_listing",
          businessPlanTier: bizPlanTier,
          businessId: createdBiz.id,
          businessSlug: createdBiz.slug,
          businessName: createdBiz.name,
          billingEmail: bizEmail.trim(),
          callbackPath: window.location.pathname,
        }),
      });
      const payData = await payRes.json();

      if (!payRes.ok || typeof payData.authorization_url !== "string") {
        throw new Error(
          payData.error ||
            "Unable to start Paystack checkout for your Campus Business Profile (Basic ₦8,000/mo or Premium ₦12,000/mo)."
        );
      }

      window.location.assign(payData.authorization_url);
    } catch (err: unknown) {
      setBizError(
        err instanceof Error
          ? err.message
          : "Unable to start Campus Business Profile checkout."
      );
      setBizSubmitting(false);
    }
  };

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return businesses.filter((b) => {
      const matchesCat =
        selectedCategory === "all" || b.category === selectedCategory;
      const matchesCampus =
        selectedCampus === "all" ||
        (b.campus || "").toLowerCase().includes(selectedCampus.toLowerCase());
      const matchesQuery =
        !q ||
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.categoryLabel.toLowerCase().includes(q) ||
        (b.promoOffer || "").toLowerCase().includes(q) ||
        b.products.some((p) => p.name.toLowerCase().includes(q));
      return matchesCat && matchesCampus && matchesQuery;
    });
  }, [businesses, selectedCategory, selectedCampus, searchQuery]);

  const featuredBusinesses = useMemo(
    () => filteredBusinesses.filter((b) => b.isFeatured),
    [filteredBusinesses]
  );

  const content = (
    <>
    <div
      className={
        embedded
          ? "w-full overflow-x-clip px-3 py-4 sm:px-4 sm:py-5 space-y-5 sm:space-y-6"
          : "mx-auto w-full max-w-6xl overflow-x-clip px-3 py-4 sm:px-6 sm:py-6 space-y-5 sm:space-y-6"
      }
    >
        {/* Header */}
        <div className="flex flex-col gap-3 border-b border-neutral-200 pb-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-neutral-950 sm:text-3xl">
              {discoverView === "ads"
                ? "Jomvera Sponsored Ads"
                : discoverView === "events"
                  ? "Discover Campus Events"
                  : "Discover businesses around you."}
            </h1>
            <p className="mt-1 text-xs text-neutral-500 sm:text-sm">
              {discoverView === "ads"
                ? "Create image or video ads, target Nigerian campuses, preview before paying, track impressions & clicks, pause or cancel campaigns, and view receipts."
                : discoverView === "events"
                  ? "Explore student concerts, hackathons, seminars, and promote your own 7-day Sponsored Campus Event Ad for ₦10,000 via Paystack."
                  : "Find trusted businesses, products and services within your campus and beyond."}
            </p>
          </div>

          <div className="grid w-full grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap">
            <button
              type="button"
              onClick={() => {
                setDiscoverView("events");
                setEventModalSignal((prev) => prev + 1);
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a] sm:w-auto sm:py-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Promote Event · ₦10,000/wk</span>
            </button>

            <button
              type="button"
              onClick={() => setDiscoverView("ads")}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 sm:w-auto sm:py-2"
            >
              <Megaphone className="h-3.5 w-3.5 text-[#FCBC0C]" />
              <span>Advertise on Campus</span>
            </button>
          </div>
        </div>

        {/* Discover Section Switcher: Businesses | Campus Events | Sponsored Ads */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-neutral-200 bg-white p-1.5 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setDiscoverView("businesses")}
            className={`flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-xs ${
              discoverView === "businesses"
                ? "bg-neutral-950 text-white shadow-xs"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <Store
              className={`h-4 w-4 shrink-0 ${
                discoverView === "businesses"
                  ? "text-[#FCBC0C]"
                  : "text-neutral-400"
              }`}
            />
            <span className="max-w-full sm:truncate">Businesses</span>
          </button>

          <button
            type="button"
            onClick={() => setDiscoverView("events")}
            className={`flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-xs ${
              discoverView === "events"
                ? "bg-neutral-950 text-white shadow-xs"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <Calendar
              className={`h-4 w-4 shrink-0 ${
                discoverView === "events"
                  ? "text-[#FCBC0C]"
                  : "text-neutral-400"
              }`}
            />
            <span className="max-w-full sm:truncate">
              Campus Events ({eventsCount})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDiscoverView("ads")}
            className={`flex min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-center text-[11px] font-extrabold leading-tight transition sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2.5 sm:text-xs ${
              discoverView === "ads"
                ? "bg-neutral-950 text-white shadow-xs"
                : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-950"
            }`}
          >
            <Megaphone
              className={`h-4 w-4 shrink-0 ${
                discoverView === "ads" ? "text-[#FCBC0C]" : "text-neutral-400"
              }`}
            />
            <span className="max-w-full sm:truncate">Sponsored Ads</span>
          </button>
        </div>

        {/* Campus Quick-Filter Chips (Businesses & Events) */}
        {discoverView !== "ads" && (
          <div
            role="group"
            aria-label="Filter by campus"
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {DISCOVER_CAMPUS_FILTERS.map((campus) => {
              const active = selectedCampus === campus.id;
              return (
                <button
                  key={campus.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCampus(campus.id)}
                  className={`shrink-0 cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                    active
                      ? "bg-[#FCBC0C] text-neutral-950 shadow-xs"
                      : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#FCBC0C] hover:bg-amber-50"
                  }`}
                >
                  {campus.label}
                </button>
              );
            })}
          </div>
        )}

        {discoverView === "ads" ? (
          <SponsoredAdsManager
            initialCampaignPlan={initialAdPlan}
            callbackPath="/discover"
          />
        ) : discoverView === "events" ? (
          <CampusEventsSection
            callbackPath="/discover"
            showSearchInput
            campusFilter={selectedCampus}
            openModalSignal={eventModalSignal}
            onEventsCountChange={setEventsCount}
          />
        ) : (
          <>
        {/* Search + List Your Campus Business CTA */}
        {bizBanner && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{bizBanner.message}</span>
            </span>
            {bizBanner.slug && (
              <Link
                href={`/discover/${encodeURIComponent(bizBanner.slug)}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-950 px-3.5 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]"
              >
                <span>View Business Profile</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}
        {bizBannerError && (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
          >
            {bizBannerError}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search jollof, barbers, hostels, gadgets, discounts..."
              className="w-full rounded-full border border-neutral-300 bg-white py-2.5 pl-11 pr-4 text-sm outline-none focus:border-neutral-950"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setBizError("");
              setListBizOpen(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2.5 text-xs font-extrabold text-neutral-950 shadow-xs transition hover:bg-[#eab00a]"
          >
            <Plus className="h-4 w-4" />
            <span>List Your Business (From ₦8,000/mo)</span>
          </button>
        </div>

        {/* 9 Business Categories */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition ${
              selectedCategory === "all"
                ? "bg-neutral-950 text-white"
                : "border border-neutral-200 bg-white text-neutral-700"
            }`}
          >
            All Categories
          </button>
          {BUSINESS_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                selectedCategory === cat.id
                  ? "bg-neutral-950 text-white"
                  : "border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400"
              }`}
            >
              {cat.emoji} {cat.label}
            </button>
          ))}
        </div>

        {/* Trending Campus Places */}
        <section className="rounded-3xl border border-neutral-200 bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
            <Flame className="h-4 w-4 text-[#E5A00D]" />
            <span>Trending Places Around Campus</span>
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {TRENDING_PLACES.map((place) => (
              <Link
                key={place.id}
                href={
                  place.linkedBusinessSlug
                    ? `/discover/${place.linkedBusinessSlug}`
                    : "/discover"
                }
                className="flex items-center justify-between rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-3.5 transition hover:border-[#E5A00D]"
              >
                <div>
                  <p className="text-xs font-extrabold text-neutral-950">
                    {place.name}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {place.campus} · {place.tag}
                  </p>
                </div>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-extrabold text-amber-900">
                  {place.checkIns} visits
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Businesses (Sponsored Placements) */}
        {featuredBusinesses.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-neutral-950">
                <Megaphone className="h-4 w-4 text-[#E5A00D]" />
                <span>Featured Businesses (Sponsored)</span>
              </h2>
              <span className="text-[11px] font-semibold text-neutral-500">
                Clearly labelled paid campus placements
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {featuredBusinesses.map((biz) => (
                <Link
                  key={biz.id}
                  href={`/discover/${biz.slug}`}
                  className="group overflow-hidden rounded-3xl border border-amber-300 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative h-32 w-full bg-neutral-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={biz.coverUrl}
                      alt={biz.name}
                      className="h-full w-full object-cover opacity-85"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-[#FCBC0C] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-neutral-950">
                      Sponsored · Featured
                    </span>
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h3 className="truncate text-sm font-extrabold text-neutral-950">
                          {biz.name}
                        </h3>
                        {biz.isVerified && (
                          <VerifiedTick
                            variant="business"
                            className="h-4 w-4"
                          />
                        )}
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-[#FCBC0C] text-[#FCBC0C]" />
                        {biz.rating}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-neutral-500">
                      {biz.businessType} · {biz.campus}
                    </p>
                    {biz.promoOffer && (
                      <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                        <Tag className="h-3 w-3" />
                        <span className="line-clamp-1">{biz.promoOffer}</span>
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* All Campus Businesses Directory */}
        <section className="space-y-3">
          <h2 className="text-sm font-extrabold text-neutral-950">
            All Campus Businesses &amp; Services ({filteredBusinesses.length})
          </h2>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredBusinesses.map((biz) => (
              <div
                key={biz.id}
                className="flex flex-col justify-between overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xs transition hover:border-neutral-300"
              >
                <div>
                  <div className="relative h-32 w-full bg-neutral-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={biz.coverUrl}
                      alt={biz.name}
                      className="h-full w-full object-cover opacity-90"
                    />
                    <span className="absolute right-3 top-3 rounded-full bg-neutral-950/75 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {biz.businessType}
                    </span>
                  </div>

                  <div className="p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h3 className="text-base font-extrabold text-neutral-950">
                            {biz.name}
                          </h3>
                          {biz.isVerified && (
                            <VerifiedTick
                              variant="business"
                              className="h-[18px] w-[18px]"
                            />
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-neutral-500">
                          {biz.categoryLabel} · {biz.campus}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-neutral-800">
                        <Star className="h-3.5 w-3.5 fill-[#FCBC0C] text-[#FCBC0C]" />
                        {biz.rating}
                      </span>
                    </div>

                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-neutral-600">
                      {biz.description}
                    </p>

                    {biz.promoOffer && (
                      <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200/80 px-3 py-2 text-[11px] font-bold text-amber-950">
                        🎁 {biz.promoOffer}
                      </div>
                    )}

                    <div className="mt-3 flex items-center gap-1.5 text-[11px] text-neutral-500">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                      <span className="truncate">{biz.location}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 border-t border-neutral-100 p-4">
                  <Link
                    href={`/discover/${biz.slug}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-neutral-950 py-2.5 text-xs font-bold text-white hover:bg-neutral-800"
                  >
                    <span>View Profile</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#FCBC0C]" />
                  </Link>
                  <a
                    href={`https://wa.me/${biz.whatsappNumber}?text=${encodeURIComponent(
                      `Hi ${biz.name}, I found your business on Jomvera!`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Enquire on WhatsApp"
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
          </>
        )}
      </div>

      {/* List Your Campus Business Modal (Basic ₦8,000/mo & Premium ₦12,000/mo — Does Not Affect Personal User Account/Badge) */}
      {listBizOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/60 p-3 backdrop-blur-xs sm:p-4"
          onClick={() => !bizSubmitting && setListBizOpen(false)}
        >
          <form
            onSubmit={(e) => void handleCreateCampusBusiness(e)}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-neutral-950 sm:text-lg">
                  List Your Campus Business
                </h3>
                <p className="mt-0.5 text-[11px] text-neutral-500">
                  Choose Basic (₦8,000/mo) or Premium (₦12,000/mo) — appears in
                  Campus Businesses only without altering your personal account.
                </p>
              </div>
              <button
                type="button"
                disabled={bizSubmitting}
                onClick={() => setListBizOpen(false)}
                aria-label="Close modal"
                className="cursor-pointer rounded-full bg-neutral-100 p-1.5 text-neutral-500 hover:text-neutral-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Two Selectable Campus Business Plan Cards: Basic ₦8,000 & Premium ₦12,000 */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(["basic", "premium"] as const).map((tierKey) => {
                const plan = CAMPUS_BUSINESS_PLANS[tierKey];
                const isSelected = bizPlanTier === tierKey;
                const isPremium = tierKey === "premium";
                return (
                  <button
                    key={tierKey}
                    type="button"
                    onClick={() => setBizPlanTier(tierKey)}
                    className={`jomvera-biz-plan-card flex cursor-pointer flex-col justify-between rounded-2xl border p-4 text-left transition-colors ${
                      isSelected
                        ? "jomvera-biz-plan-card-selected border-neutral-950 bg-amber-50/70 ring-2 ring-[#FCBC0C]"
                        : "border-neutral-200 bg-[#FAFAF8] hover:border-neutral-300 hover:bg-neutral-100"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-xs font-black text-neutral-950">
                          <CreditCard className="h-3.5 w-3.5 text-[#A36D00]" />
                          <span>{plan.name}</span>
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase ${
                            isPremium
                              ? "bg-[#FCBC0C] text-neutral-950"
                              : "bg-neutral-950 text-[#FCBC0C]"
                          }`}
                        >
                          {plan.badge}
                        </span>
                      </div>

                      <p className="mt-2 text-2xl font-black tracking-tight text-neutral-950">
                        ₦{plan.amount.toLocaleString("en-NG")}
                        <span className="text-xs font-bold text-neutral-500">
                          /month
                        </span>
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-neutral-600">
                        {plan.tagline}
                      </p>

                      <ul className="mt-3 space-y-1.5 border-t border-neutral-200/80 pt-3">
                        {plan.features.map((feat) => (
                          <li
                            key={feat}
                            className="flex items-start gap-1.5 text-[11px] font-semibold leading-snug text-neutral-800"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#E5A00D]" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-3 pt-1">
                      <span
                        className={`inline-flex w-full items-center justify-center rounded-full py-1.5 text-[11px] font-extrabold transition-colors ${
                          isSelected
                            ? "bg-[#FCBC0C] text-neutral-950"
                            : "border border-neutral-300 bg-white text-neutral-800"
                        }`}
                      >
                        {isSelected ? "Selected Plan ✓" : `Select ${plan.name.split(" ")[0]}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {bizError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
              >
                {bizError}
              </p>
            )}

            <input
              type="text"
              required
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="Business Name (e.g. Bella Cuts Studio)"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm outline-none focus:border-neutral-950"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={bizCategory}
                onChange={(e) =>
                  setBizCategory(e.target.value as BusinessCategoryId)
                }
                className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-bold outline-none focus:border-neutral-950"
              >
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>

              <select
                value={bizType}
                onChange={(e) =>
                  setBizType(
                    e.target.value as "Local Business" | "Corporate Brand"
                  )
                }
                className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-bold outline-none focus:border-neutral-950"
              >
                <option value="Local Business">Local Business</option>
                <option value="Corporate Brand">Corporate Brand</option>
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={bizCampus}
                onChange={(e) => setBizCampus(e.target.value)}
                placeholder="Campus (e.g. FUTA, UNILAG)"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
              />
              <input
                type="text"
                required
                value={bizWhatsapp}
                onChange={(e) => setBizWhatsapp(e.target.value)}
                placeholder="WhatsApp Number (e.g. +234 80...)"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
              />
            </div>

            <input
              type="text"
              required
              value={bizLocation}
              onChange={(e) => setBizLocation(e.target.value)}
              placeholder="Location / Campus Gate Address"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
            />

            <input
              type="text"
              value={bizHours}
              onChange={(e) => setBizHours(e.target.value)}
              placeholder="Operating Hours"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={bizProductName}
                onChange={(e) => setBizProductName(e.target.value)}
                placeholder="Featured Product / Service"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
              />
              <input
                type="text"
                value={bizProductPrice}
                onChange={(e) => setBizProductPrice(e.target.value)}
                placeholder="Price (e.g. ₦3,500)"
                className="rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
              />
            </div>

            <input
              type="text"
              value={bizOffer}
              onChange={(e) => setBizOffer(e.target.value)}
              placeholder="Promotional Offer (optional, e.g. 15% Student Discount)"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
            />

            <textarea
              rows={2}
              value={bizDesc}
              onChange={(e) => setBizDesc(e.target.value)}
              placeholder="Describe what your business offers students..."
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
            />

            {/* Business Picture (Logo) & Cover Photo */}
            <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-neutral-950">
                    Business Picture &amp; Cover
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Upload your logo or storefront photo for your Campus Business profile.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-neutral-300 bg-white p-2.5 transition hover:border-neutral-950">
                  {bizLogoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={bizLogoUrl}
                      alt="Business picture preview"
                      className="h-11 w-11 shrink-0 rounded-xl border border-neutral-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 text-[#FCBC0C]">
                      {bizUploadingMedia === "logo" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-neutral-950">
                      {bizUploadingMedia === "logo"
                        ? "Uploading picture..."
                        : bizLogoUrl
                          ? "Change Business Pic"
                          : "Upload Business Pic"}
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      JPEG, PNG, WEBP (max 5 MB)
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={Boolean(bizUploadingMedia)}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadBusinessMediaFile(file, "logo");
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>

                <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-neutral-300 bg-white p-2.5 transition hover:border-neutral-950">
                  {bizCoverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={bizCoverUrl}
                      alt="Business cover preview"
                      className="h-11 w-16 shrink-0 rounded-xl border border-neutral-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#C68400]">
                      {bizUploadingMedia === "cover" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ImageIcon className="h-4 w-4" />
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-extrabold text-neutral-950">
                      {bizUploadingMedia === "cover"
                        ? "Uploading cover..."
                        : bizCoverUrl
                          ? "Change Cover Banner"
                          : "Cover Banner (Optional)"}
                    </p>
                    <p className="text-[10px] text-neutral-500">
                      Wide banner photo
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={Boolean(bizUploadingMedia)}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadBusinessMediaFile(file, "cover");
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Business Gallery: Picture OR Video */}
            <div className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-neutral-950">
                    Business Gallery (Pictures or Videos)
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Showcase your products or space with photos or short MP4 videos (up to 30s).
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800">
                  {bizUploadingMedia === "gallery" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {bizUploadingMedia === "gallery"
                      ? "Uploading..."
                      : "Add Photo / Video"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4"
                    disabled={Boolean(bizUploadingMedia) || bizGalleryMedia.length >= 12}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadBusinessMediaFile(file, "gallery");
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              {bizGalleryMedia.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {bizGalleryMedia.map((item) => (
                    <div
                      key={item.id}
                      className="group relative aspect-square overflow-hidden rounded-xl border border-neutral-200 bg-neutral-950"
                    >
                      {item.type === "video" ? (
                        <video
                          src={item.url}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.url}
                          alt="Business gallery item"
                          className="h-full w-full object-cover"
                        />
                      )}
                      <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-neutral-950/80 px-1.5 py-0.5 text-[9px] font-bold text-[#FCBC0C]">
                        {item.type === "video" ? (
                          <Film className="h-2.5 w-2.5" />
                        ) : (
                          <ImageIcon className="h-2.5 w-2.5" />
                        )}
                        <span>{item.type === "video" ? "Video" : "Photo"}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setBizGalleryMedia((prev) =>
                            prev.filter((g) => g.id !== item.id)
                          )
                        }
                        aria-label="Remove gallery item"
                        className="absolute right-1.5 top-1.5 rounded-full bg-neutral-950/80 p-1 text-white transition hover:bg-rose-600"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <input
              type="email"
              required
              value={bizEmail}
              onChange={(e) => setBizEmail(e.target.value)}
              placeholder="Billing Email for Paystack"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs outline-none focus:border-neutral-950"
            />

            <button
              type="submit"
              disabled={bizSubmitting || Boolean(bizUploadingMedia)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-neutral-950 py-3 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800 disabled:opacity-60"
            >
              {bizSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FCBC0C]" />
                  <span>Opening Paystack Checkout...</span>
                </>
              ) : (
                <span>
                  Pay ₦{selectedBizPlan.amount.toLocaleString("en-NG")}/month
                  &amp; Publish {bizPlanTier === "premium" ? "Premium" : "Basic"}{" "}
                  Business
                </span>
              )}
            </button>
          </form>
        </div>
      )}
    </>
  );

  if (embedded) return content;

  return (
    <AppShell currentUsername={settings.currentUsername}>{content}</AppShell>
  );
}

export default function DiscoverBusinessesContent({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <DiscoverBusinessesInner embedded={embedded} />
    </Suspense>
  );
}
