"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/jomvera/AppShell";
import VerifiedTick from "@/components/jomvera/VerifiedTick";
import { socialStore } from "@/lib/jomvera-store";
import type {
  BusinessGalleryItem,
  BusinessProfile,
} from "@/lib/jomvera-businesses";
import {
  compressImageFile,
  inspectAndPrepareVideoFile,
} from "@/lib/media/client-compress";
import {
  MapPin,
  Clock,
  Phone,
  MessageCircle,
  Star,
  ArrowLeft,
  Send,
  Tag,
  Megaphone,
  Plus,
  Loader2,
  Store,
  UserPlus,
  UserCheck,
  Camera,
  Image as ImageIcon,
  Film,
  Trash2,
  X,
} from "lucide-react";

const LOCAL_FOLLOWED_BIZ_KEY = "jomvera_followed_businesses_v1";

function readLocalFollowedSlugs(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_FOLLOWED_BIZ_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === "string")
      : [];
  } catch {
    return [];
  }
}

function saveLocalFollowedSlugs(slugs: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_FOLLOWED_BIZ_KEY, JSON.stringify(slugs));
  } catch {
    // Ignore storage access errors
  }
}

function BusinessProfileDetailContent() {
  const params = useParams<{ slug: string }>();
  const slug = String(params?.slug || "");

  const [settings] = useState(() => socialStore.getSettings());
  const [localBusinesses, setLocalBusinesses] = useState(() =>
    socialStore.getBusinesses()
  );
  const [remoteBusiness, setRemoteBusiness] = useState<BusinessProfile | null>(
    null
  );
  const [isOwner, setIsOwner] = useState(false);
  const [loadingRemote, setLoadingRemote] = useState(true);
  const [isFollowingBiz, setIsFollowingBiz] = useState(() =>
    readLocalFollowedSlugs().includes(slug)
  );
  const [followBusy, setFollowBusy] = useState(false);
  const [localFollowDelta, setLocalFollowDelta] = useState(() =>
    readLocalFollowedSlugs().includes(slug) ? 1 : 0
  );

  // Gallery filter & lightbox
  const [galleryFilter, setGalleryFilter] = useState<"all" | "image" | "video">(
    "all"
  );
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);
  const [galleryCaption, setGalleryCaption] = useState("");
  const [uploadingMedia, setUploadingMedia] = useState<
    null | "logo" | "gallery"
  >(null);

  // Business updates & product creation (for owners)
  const [newUpdate, setNewUpdate] = useState("");
  const [postingUpdate, setPostingUpdate] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [addingProduct, setAddingProduct] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!slug) {
      return;
    }
    let active = true;
    const fetchBusiness = async () => {
      try {
        const res = await fetch(
          `/api/businesses/${encodeURIComponent(slug)}`,
          { cache: "no-store" }
        );
        if (res.ok) {
          const json: {
            business?: BusinessProfile;
            isOwner?: boolean;
            isFollowing?: boolean;
          } = await res.json();
          if (active && json.business) {
            setRemoteBusiness(json.business);
            setIsOwner(Boolean(json.isOwner));
            setIsFollowingBiz(Boolean(json.isFollowing));
            setLocalFollowDelta(0);
          }
        }
      } catch {
        // Fall back to curated campus business list
      } finally {
        if (active) setLoadingRemote(false);
      }
    };
    void fetchBusiness();
    return () => {
      active = false;
    };
  }, [slug]);

  const business = useMemo(() => {
    if (remoteBusiness) return remoteBusiness;
    return localBusinesses.find((b) => b.slug === slug) || null;
  }, [remoteBusiness, localBusinesses, slug]);

  // Unified picture + video gallery items
  const galleryItems = useMemo<BusinessGalleryItem[]>(() => {
    if (!business) return [];
    if (Array.isArray(business.galleryMedia) && business.galleryMedia.length > 0) {
      return business.galleryMedia;
    }
    const items: BusinessGalleryItem[] = [];
    if (business.promoVideoUrl) {
      items.push({
        id: `legacy-video-${business.id}`,
        type: "video",
        url: business.promoVideoUrl,
      });
    }
    for (let i = 0; i < business.galleryImages.length; i += 1) {
      items.push({
        id: `legacy-image-${business.id}-${i}`,
        type: "image",
        url: business.galleryImages[i],
      });
    }
    return items;
  }, [business]);

  const imageCount = useMemo(
    () => galleryItems.filter((item) => item.type === "image").length,
    [galleryItems]
  );
  const videoCount = useMemo(
    () => galleryItems.filter((item) => item.type === "video").length,
    [galleryItems]
  );
  const visibleGalleryItems = useMemo(() => {
    if (galleryFilter === "all") return galleryItems;
    return galleryItems.filter((item) => item.type === galleryFilter);
  }, [galleryItems, galleryFilter]);

  const handleToggleFollow = async () => {
    if (!business || followBusy) return;
    setActionError("");

    // Live database business — persist follow in public.business_followers
    if (remoteBusiness) {
      setFollowBusy(true);
      try {
        const res = await fetch(
          `/api/businesses/${encodeURIComponent(business.slug)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "toggle_follow" }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(
            res.status === 401
              ? "Sign in to follow this campus business."
              : data.error || "Unable to update follow status."
          );
        }
        setIsFollowingBiz(Boolean(data.isFollowing));
        if (typeof data.followersCount === "number") {
          setRemoteBusiness((prev) =>
            prev ? { ...prev, followersCount: data.followersCount } : prev
          );
        }
      } catch (err: unknown) {
        setActionError(
          err instanceof Error ? err.message : "Unable to follow business."
        );
      } finally {
        setFollowBusy(false);
      }
      return;
    }

    // Curated directory business — persist locally across visits
    const nextFollowing = !isFollowingBiz;
    setIsFollowingBiz(nextFollowing);
    setLocalFollowDelta(nextFollowing ? 1 : 0);
    const current = readLocalFollowedSlugs();
    const updated = nextFollowing
      ? Array.from(new Set([...current, business.slug]))
      : current.filter((s) => s !== business.slug);
    saveLocalFollowedSlugs(updated);
  };

  const handleUploadOwnerMedia = async (
    file: File,
    purpose: "logo" | "gallery"
  ) => {
    if (!business || !remoteBusiness || !isOwner || uploadingMedia) return;
    setActionError("");
    setUploadingMedia(purpose);

    try {
      const isVideo = file.type.startsWith("video/");
      if (purpose === "logo" && isVideo) {
        throw new Error(
          "Please select a photo (JPEG, PNG, or WEBP) for your business picture."
        );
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

      const uploadRes = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok || typeof uploadData.url !== "string") {
        throw new Error(uploadData.error || "Unable to upload media.");
      }

      if (purpose === "logo") {
        const saveRes = await fetch(
          `/api/businesses/${encodeURIComponent(business.slug)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "update_media",
              logoUrl: uploadData.url,
            }),
          }
        );
        const saveData = await saveRes.json();
        if (!saveRes.ok) {
          throw new Error(saveData.error || "Unable to update business picture.");
        }
        setRemoteBusiness((prev) =>
          prev ? { ...prev, logoUrl: saveData.logoUrl || uploadData.url } : prev
        );
      } else {
        const saveRes = await fetch(
          `/api/businesses/${encodeURIComponent(business.slug)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "add_gallery_media",
              type: isVideo ? "video" : "image",
              url: uploadData.url,
              caption: galleryCaption.trim(),
            }),
          }
        );
        const saveData = await saveRes.json();
        if (!saveRes.ok) {
          throw new Error(saveData.error || "Unable to save gallery item.");
        }
        setRemoteBusiness((prev) =>
          prev
            ? {
                ...prev,
                galleryMedia: saveData.galleryMedia || prev.galleryMedia,
                galleryImages: saveData.galleryImages || prev.galleryImages,
                promoVideoUrl: saveData.promoVideoUrl || undefined,
              }
            : prev
        );
        setGalleryCaption("");
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Unable to upload media."
      );
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleRemoveGalleryItem = async (itemId: string) => {
    if (!business || !remoteBusiness || !isOwner) return;
    setActionError("");
    try {
      const res = await fetch(
        `/api/businesses/${encodeURIComponent(business.slug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "remove_gallery_media",
            id: itemId,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to remove gallery item.");
      }
      setRemoteBusiness((prev) =>
        prev
          ? {
              ...prev,
              galleryMedia: data.galleryMedia || [],
              galleryImages: data.galleryImages || [],
              promoVideoUrl: data.promoVideoUrl || undefined,
            }
          : prev
      );
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Unable to remove gallery item."
      );
    }
  };

  const handlePublishUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUpdate.trim() || !business || postingUpdate) return;

    setActionError("");
    setPostingUpdate(true);

    try {
      if (remoteBusiness && isOwner) {
        const res = await fetch(
          `/api/businesses/${encodeURIComponent(business.slug)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: newUpdate.trim() }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Unable to post business update.");
        }
        setRemoteBusiness((prev) =>
          prev ? { ...prev, updates: data.updates || prev.updates } : prev
        );
        setNewUpdate("");
      } else {
        const updated = localBusinesses.map((b) =>
          b.id === business.id
            ? {
                ...b,
                updates: [
                  {
                    id: `bu-${Date.now()}`,
                    content: newUpdate.trim(),
                    createdAt: "Just now",
                  },
                  ...b.updates,
                ],
              }
            : b
        );
        setLocalBusinesses(updated);
        socialStore.saveBusinesses(updated);
        setNewUpdate("");
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Unable to post update."
      );
    } finally {
      setPostingUpdate(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business || !prodName.trim() || !prodPrice.trim() || addingProduct) {
      return;
    }
    setActionError("");
    setAddingProduct(true);
    try {
      const res = await fetch(
        `/api/businesses/${encodeURIComponent(business.slug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "add_product",
            name: prodName.trim(),
            price: prodPrice.trim(),
            description: prodDesc.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to add product.");
      }
      setRemoteBusiness((prev) =>
        prev ? { ...prev, products: data.products || prev.products } : prev
      );
      setProdName("");
      setProdPrice("");
      setProdDesc("");
      setShowAddProduct(false);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Unable to add product."
      );
    } finally {
      setAddingProduct(false);
    }
  };

  if (loadingRemote && !business) {
    return (
      <AppShell currentUsername={settings.currentUsername}>
        <div className="mx-auto max-w-5xl space-y-4 px-3 py-5 sm:px-6">
          <div className="h-44 animate-pulse rounded-3xl bg-neutral-200 sm:h-56" />
          <div className="h-48 animate-pulse rounded-3xl border border-neutral-200 bg-white" />
        </div>
      </AppShell>
    );
  }

  if (!business) {
    return (
      <AppShell currentUsername={settings.currentUsername}>
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-2xs">
            <Store className="mx-auto h-10 w-10 text-neutral-400" />
            <h1 className="mt-3 text-lg font-extrabold text-neutral-950">
              Business profile not found
            </h1>
            <p className="mt-1 text-xs text-neutral-500">
              This campus business listing may have expired or been removed.
            </p>
            <Link
              href="/discover"
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-extrabold text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#FCBC0C]" />
              <span>Back to Discover</span>
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const displayedFollowersCount = remoteBusiness
    ? business.followersCount
    : business.followersCount + localFollowDelta;

  const whatsappUrl = `https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(
    `Hello ${business.name}, I saw your business on Jomvera (${business.campus}) and would like to enquire.`
  )}`;

  const discoverHref =
    settings.currentUsername && settings.currentUsername !== "member"
      ? `/${encodeURIComponent(settings.currentUsername.toLowerCase())}/discover`
      : "/discover";

  return (
    <AppShell currentUsername={settings.currentUsername}>
      <div className="mx-auto min-h-screen max-w-5xl overflow-x-hidden bg-[#FAFAF8] pb-12">
        {/* Sticky Top Nav */}
        <div className="sticky top-12 z-20 flex items-center justify-between gap-2 border-b border-neutral-200 bg-white/95 px-3 py-3 backdrop-blur-md sm:px-6 lg:top-0">
          <Link
            href={discoverHref}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-extrabold text-neutral-800 transition hover:bg-neutral-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Discover</span>
          </Link>

          <div className="flex items-center gap-1.5">
            {business.isFeatured && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-extrabold uppercase text-amber-950">
                <Megaphone className="h-3 w-3 text-[#E5A00D]" />
                <span>Sponsored</span>
              </span>
            )}
            <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-extrabold text-neutral-700">
              {business.campus}
            </span>
          </div>
        </div>

        {/* Responsive Hero Cover + Brand Header Card */}
        <div className="px-0 sm:px-6 sm:pt-5">
          <div className="overflow-hidden border-b border-neutral-200 bg-white shadow-2xs sm:rounded-[2rem] sm:border">
            <div className="relative aspect-[16/7] min-h-36 max-h-64 w-full bg-neutral-900 sm:aspect-[3/1]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={business.coverUrl}
                alt={business.name}
                className="h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/60 via-transparent to-transparent" />
            </div>

            <div className="px-4 pb-5 sm:px-6 sm:pb-6">
              {/* Overlapping Square-Rounded Business Picture + Responsive Action Buttons */}
              <div className="-mt-10 flex flex-col gap-3 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-end gap-3">
                  <div className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={business.logoUrl}
                      alt={`${business.name} business picture`}
                      className="h-20 w-20 rounded-2xl border-4 border-white bg-white object-cover shadow-md sm:h-24 sm:w-24 sm:rounded-3xl"
                    />
                    {isOwner && remoteBusiness && (
                      <label
                        title="Change business picture"
                        className="absolute -bottom-1 -right-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-neutral-950 text-[#FCBC0C] shadow-sm transition hover:bg-neutral-800"
                      >
                        {uploadingMedia === "logo" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Camera className="h-3.5 w-3.5" />
                        )}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          disabled={Boolean(uploadingMedia)}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void handleUploadOwnerMedia(file, "logo");
                            e.target.value = "";
                          }}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                  <div className="min-w-0 pb-0.5 sm:hidden">
                    <div className="flex items-center gap-1.5">
                      <h1 className="truncate text-lg font-black tracking-tight text-neutral-950">
                        {business.name}
                      </h1>
                      {business.isVerified && (
                        <VerifiedTick
                          variant="business"
                          className="h-4 w-4 shrink-0"
                        />
                      )}
                    </div>
                    <p className="truncate text-[11px] font-bold text-[#C68400]">
                      {business.categoryLabel}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                  <button
                    type="button"
                    disabled={followBusy}
                    onClick={() => void handleToggleFollow()}
                    className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition cursor-pointer disabled:opacity-60 ${
                      isFollowingBiz
                        ? "border-2 border-neutral-950 bg-white text-neutral-950 hover:bg-neutral-50"
                        : "border-2 border-neutral-950 bg-[#FCBC0C] text-neutral-950 hover:bg-[#eab008]"
                    }`}
                  >
                    {followBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : isFollowingBiz ? (
                      <UserCheck className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{isFollowingBiz ? "Following" : "Follow"}</span>
                  </button>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                </div>
              </div>

              {/* Desktop / Full Identity Block */}
              <div className="mt-4">
                <div className="hidden flex-wrap items-center gap-2 sm:flex">
                  <h1 className="text-2xl font-black tracking-tight text-neutral-950">
                    {business.name}
                  </h1>
                  {business.isVerified && (
                    <VerifiedTick variant="business" className="h-5 w-5" />
                  )}
                  <span className="rounded-full bg-neutral-100 px-3 py-0.5 text-[11px] font-bold text-neutral-700">
                    {business.businessType}
                  </span>
                </div>
                <p className="mt-1 hidden text-xs font-bold text-[#C68400] sm:block">
                  {business.categoryLabel} · {business.campus}
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-neutral-700">
                  {business.description}
                </p>
              </div>

              {/* Promo Offer Banner */}
              {business.promoOffer && (
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs font-extrabold text-amber-950">
                  <Tag className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
                  <span>Promotional Offer: {business.promoOffer}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Responsive 2-Column Main Content */}
        <div className="mt-4 grid grid-cols-1 gap-4 px-3 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.75fr)] lg:items-start lg:gap-6">
          {/* Contact & Stats Rail */}
          <aside className="space-y-4 lg:order-2 lg:sticky lg:top-16">
            <div className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                Contact &amp; Hours
              </h2>
              <div className="mt-3 space-y-2.5 text-xs text-neutral-700">
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
                  <span className="break-words">{business.location}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#E5A00D]" />
                  <span>{business.operatingHours}</span>
                </p>
                <a
                  href={`tel:${business.phone.replace(/[^+\d]/g, "")}`}
                  className="flex items-center gap-2.5 font-semibold text-neutral-900 hover:underline"
                >
                  <Phone className="h-4 w-4 shrink-0 text-[#E5A00D]" />
                  <span>{business.phone}</span>
                </a>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-neutral-100 pt-4 text-center">
                <div className="rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-2.5">
                  <p className="text-base font-black text-neutral-950 sm:text-lg">
                    {displayedFollowersCount.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-bold text-neutral-500">
                    Followers
                  </p>
                </div>
                <div className="rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-2.5">
                  <p className="text-base font-black text-neutral-950 sm:text-lg">
                    {business.enquiriesCount.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-bold text-neutral-500">
                    Enquiries
                  </p>
                </div>
                <div className="rounded-2xl border border-neutral-100 bg-[#FAFAF8] p-2.5">
                  <p className="inline-flex items-center justify-center gap-1 text-base font-black text-neutral-950 sm:text-lg">
                    <Star className="h-3.5 w-3.5 fill-[#FCBC0C] text-[#FCBC0C]" />
                    <span>{business.rating}</span>
                  </p>
                  <p className="text-[10px] font-bold text-neutral-500">
                    Rating
                  </p>
                </div>
              </div>
            </div>
          </aside>

          {/* Left Primary Column: Products, Picture/Video Gallery & Updates */}
          <div className="space-y-4 lg:order-1">
            {actionError && (
              <p
                role="alert"
                className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
              >
                {actionError}
              </p>
            )}

            {/* Products & Services */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-neutral-950">
                  Products &amp; Services
                </h2>
                {isOwner && remoteBusiness && (
                  <button
                    type="button"
                    onClick={() => setShowAddProduct((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-full bg-neutral-950 px-3 py-1.5 text-[11px] font-extrabold text-[#FCBC0C]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Item</span>
                  </button>
                )}
              </div>

              {showAddProduct && isOwner && (
                <form
                  onSubmit={(e) => void handleAddProduct(e)}
                  className="mt-3 space-y-2.5 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="Product / Service Name"
                      className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-neutral-950"
                    />
                    <input
                      type="text"
                      required
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      placeholder="Price (e.g. ₦4,500)"
                      className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-neutral-950"
                    />
                  </div>
                  <input
                    type="text"
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Short description..."
                    className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    disabled={addingProduct}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FCBC0C] px-4 py-2 text-xs font-extrabold text-neutral-950 disabled:opacity-50"
                  >
                    {addingProduct && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    <span>Save Product</span>
                  </button>
                </form>
              )}

              {business.products.length === 0 ? (
                <p className="mt-3 text-xs text-neutral-500">
                  No products or services listed yet.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {business.products.map((prod) => (
                    <div
                      key={prod.id}
                      className="rounded-2xl border border-neutral-200/90 bg-[#FAFAF8] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold text-neutral-950">
                          {prod.name}
                        </h3>
                        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-800">
                          {prod.price}
                        </span>
                      </div>
                      {prod.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
                          {prod.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Gallery & Showcase (Pictures AND Videos) */}
            {(galleryItems.length > 0 || (isOwner && remoteBusiness)) && (
              <section className="space-y-3 rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold text-neutral-950">
                      Gallery &amp; Showcase
                    </h2>
                    <p className="text-[11px] text-neutral-500">
                      Pictures &amp; videos from {business.name}
                    </p>
                  </div>

                  {/* Filter pills when both photos & videos exist */}
                  {imageCount > 0 && videoCount > 0 && (
                    <div className="inline-flex rounded-full border border-neutral-200 bg-[#FAFAF8] p-0.5 text-[11px] font-extrabold">
                      {(
                        [
                          { id: "all", label: `All (${galleryItems.length})` },
                          { id: "image", label: `Pictures (${imageCount})` },
                          { id: "video", label: `Videos (${videoCount})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setGalleryFilter(tab.id)}
                          className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                            galleryFilter === tab.id
                              ? "bg-neutral-950 text-[#FCBC0C]"
                              : "text-neutral-600 hover:text-neutral-950"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Owner Photo / Video Uploader */}
                {isOwner && remoteBusiness && (
                  <div className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={galleryCaption}
                      onChange={(e) => setGalleryCaption(e.target.value)}
                      placeholder="Optional caption for your photo or video..."
                      className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs outline-none focus:border-neutral-950"
                    />
                    <label className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2 text-xs font-extrabold text-[#FCBC0C] transition hover:bg-neutral-800">
                      {uploadingMedia === "gallery" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {uploadingMedia === "gallery"
                          ? "Uploading..."
                          : "Add Photo / Video"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4"
                        disabled={Boolean(uploadingMedia)}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUploadOwnerMedia(file, "gallery");
                          e.target.value = "";
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {visibleGalleryItems.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No pictures or videos uploaded to this gallery yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {visibleGalleryItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="group relative overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-950"
                      >
                        {item.type === "video" ? (
                          <video
                            src={item.url}
                            controls
                            playsInline
                            preload="metadata"
                            className="aspect-[16/10] w-full bg-black object-contain"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLightboxImageUrl(item.url)}
                            className="block w-full cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.url}
                              alt={
                                item.caption ||
                                `${business.name} gallery ${idx + 1}`
                              }
                              className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                            />
                          </button>
                        )}

                        <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-neutral-950/80 px-2 py-0.5 text-[10px] font-extrabold text-[#FCBC0C]">
                          {item.type === "video" ? (
                            <Film className="h-3 w-3" />
                          ) : (
                            <ImageIcon className="h-3 w-3" />
                          )}
                          <span>
                            {item.type === "video" ? "Video" : "Picture"}
                          </span>
                        </span>

                        {isOwner && remoteBusiness && (
                          <button
                            type="button"
                            onClick={() => void handleRemoveGalleryItem(item.id)}
                            aria-label="Remove gallery item"
                            className="absolute right-2.5 top-2.5 rounded-full bg-neutral-950/80 p-1.5 text-white transition hover:bg-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {item.caption && (
                          <div className="bg-white px-3 py-2 text-xs font-medium text-neutral-700">
                            {item.caption}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Latest Business Updates */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-4 shadow-2xs sm:p-5">
              <h2 className="text-base font-extrabold text-neutral-950">
                Latest Business Updates
              </h2>

              {(!remoteBusiness || isOwner) && (
                <form
                  onSubmit={(e) => void handlePublishUpdate(e)}
                  className="mt-3 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newUpdate}
                    onChange={(e) => setNewUpdate(e.target.value)}
                    placeholder="Post a business update or flash student offer..."
                    className="min-w-0 flex-1 rounded-full border border-neutral-200 bg-[#FAFAF8] px-4 py-2.5 text-xs outline-none focus:border-neutral-950"
                  />
                  <button
                    type="submit"
                    disabled={!newUpdate.trim() || postingUpdate}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-neutral-950 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-neutral-800 disabled:opacity-50"
                  >
                    {postingUpdate ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FCBC0C]" />
                    ) : (
                      <Send className="h-3.5 w-3.5 text-[#FCBC0C]" />
                    )}
                    <span>Post</span>
                  </button>
                </form>
              )}

              <div className="mt-4 space-y-3">
                {business.updates.length === 0 ? (
                  <p className="text-xs text-neutral-500">
                    No updates posted yet.
                  </p>
                ) : (
                  business.updates.map((upd) => (
                    <div
                      key={upd.id}
                      className="rounded-2xl border border-neutral-200 bg-[#FAFAF8] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-neutral-500">
                        <span className="text-neutral-900">{business.name}</span>
                        <span>
                          {upd.isPromoted ? "Sponsored Update · " : ""}
                          {upd.createdAt}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-neutral-800">
                        {upd.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Fullscreen Picture Lightbox */}
      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxImageUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImageUrl(null)}
            aria-label="Close image preview"
            className="absolute right-4 top-4 rounded-full bg-white p-2 text-neutral-950 shadow-md"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImageUrl}
            alt={business.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] max-w-full rounded-2xl border-2 border-white object-contain shadow-2xl"
          />
        </div>
      )}
    </AppShell>
  );
}

export default function BusinessProfileDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto min-h-screen max-w-5xl animate-pulse space-y-4 px-4 py-6">
          <div className="h-44 rounded-3xl bg-neutral-200" />
          <div className="h-48 rounded-3xl bg-neutral-100" />
        </div>
      }
    >
      <BusinessProfileDetailContent />
    </Suspense>
  );
}
