import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  BUSINESS_CATEGORIES,
  type BusinessCategoryId,
  type BusinessGalleryItem,
  type BusinessProduct,
  type BusinessProfile,
  type BusinessUpdate,
} from "@/lib/jomvera-businesses";

const VALID_CATEGORY_IDS = new Set<string>(
  BUSINESS_CATEGORIES.map((c) => c.id)
);

interface RawBusinessRow {
  id: string;
  owner_id: string | null;
  slug: string;
  name: string;
  category: string;
  category_id?: string | null;
  business_type: string;
  description: string;
  logo_url: string | null;
  cover_url: string | null;
  campus: string;
  location: string;
  phone: string | null;
  whatsapp_number: string | null;
  operating_hours: string | null;
  promo_offer: string | null;
  promo_video_url: string | null;
  gallery_images: string[] | null;
  gallery_media?: unknown;
  is_active: boolean;
  is_featured: boolean;
  is_verified: boolean;
  subscription_status?: string | null;
  subscription_expires_at?: string | null;
  followers_count: number | null;
  enquiries_count: number | null;
  rating: number | string | null;
  products?: unknown;
  updates?: unknown;
}

export function mapBusinessRow(row: RawBusinessRow): BusinessProfile & {
  ownerId?: string | null;
  subscriptionStatus?: string;
  subscriptionExpiresAt?: string | null;
} {
  const catId: BusinessCategoryId = VALID_CATEGORY_IDS.has(row.category)
    ? (row.category as BusinessCategoryId)
    : "retail";
  const catMeta = BUSINESS_CATEGORIES.find((c) => c.id === catId);

  const products: BusinessProduct[] = Array.isArray(row.products)
    ? (row.products as BusinessProduct[])
    : [];
  const updates: BusinessUpdate[] = Array.isArray(row.updates)
    ? (row.updates as BusinessUpdate[])
    : [];
  const legacyImages = Array.isArray(row.gallery_images)
    ? row.gallery_images.filter(
        (u): u is string => typeof u === "string" && /^https?:\/\//i.test(u)
      )
    : [];
  const parsedGalleryMedia: BusinessGalleryItem[] = Array.isArray(
    row.gallery_media
  )
    ? (row.gallery_media as Array<Partial<BusinessGalleryItem>>)
        .filter(
          (item): item is BusinessGalleryItem =>
            Boolean(item) &&
            (item.type === "image" || item.type === "video") &&
            typeof item.url === "string" &&
            /^https?:\/\//i.test(item.url)
        )
        .map((item, idx) => ({
          id:
            typeof item.id === "string" && item.id
              ? item.id
              : `gm-${idx}-${row.id.slice(0, 6)}`,
          type: item.type,
          url: item.url,
          ...(typeof item.caption === "string" && item.caption.trim()
            ? { caption: item.caption.trim() }
            : {}),
        }))
    : [];

  const galleryMedia: BusinessGalleryItem[] =
    parsedGalleryMedia.length > 0
      ? parsedGalleryMedia
      : [
          ...(row.promo_video_url && /^https?:\/\//i.test(row.promo_video_url)
            ? [
                {
                  id: `gm-vid-${row.id.slice(0, 6)}`,
                  type: "video" as const,
                  url: row.promo_video_url,
                },
              ]
            : []),
          ...legacyImages.map((url, idx) => ({
            id: `gm-img-${idx}-${row.id.slice(0, 6)}`,
            type: "image" as const,
            url,
          })),
        ];

  return {
    id: row.id,
    ownerId: row.owner_id,
    slug: row.slug,
    name: row.name,
    category: catId,
    categoryLabel: catMeta?.label || "Retail & Shopping",
    businessType:
      row.business_type === "Corporate Brand"
        ? "Corporate Brand"
        : "Local Business",
    description: row.description,
    logoUrl:
      row.logo_url ||
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=300&q=80",
    coverUrl:
      row.cover_url ||
      "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80",
    campus: row.campus,
    location: row.location,
    phone: row.phone || "+234 800 000 0000",
    whatsappNumber: row.whatsapp_number || "2348000000000",
    operatingHours: row.operating_hours || "Mon–Sat · 9:00 AM – 8:00 PM",
    promoOffer: row.promo_offer || undefined,
    promoVideoUrl:
      row.promo_video_url ||
      galleryMedia.find((item) => item.type === "video")?.url ||
      undefined,
    galleryImages:
      legacyImages.length > 0
        ? legacyImages
        : galleryMedia
            .filter((item) => item.type === "image")
            .map((item) => item.url),
    galleryMedia,
    isFeatured: Boolean(row.is_featured),
    isVerified: Boolean(row.is_verified),
    followersCount: Number(row.followers_count || 0),
    enquiriesCount: Number(row.enquiries_count || 0),
    rating: Number(row.rating || 5.0),
    products,
    updates,
    subscriptionStatus: row.subscription_status || "active",
    subscriptionExpiresAt: row.subscription_expires_at || null,
  };
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("businesses")
      .select(
        "id, owner_id, slug, name, category, category_id, business_type, description, logo_url, cover_url, campus, location, phone, whatsapp_number, operating_hours, promo_offer, promo_video_url, gallery_images, gallery_media, is_active, is_featured, is_verified, subscription_status, subscription_expires_at, followers_count, enquiries_count, rating, products, updates"
      )
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json(
        { businesses: [], myBusinesses: [] },
        { status: 200 }
      );
    }

    const rows = (data || []) as unknown as RawBusinessRow[];
    const publicBusinesses = rows
      .filter((r) => r.is_active && r.subscription_status === "active")
      .map(mapBusinessRow);
    const myBusinesses = user
      ? rows.filter((r) => r.owner_id === user.id).map(mapBusinessRow)
      : [];

    return NextResponse.json(
      { businesses: publicBusinesses, myBusinesses },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json({ businesses: [], myBusinesses: [] });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to create a Campus Business Profile." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Invalid business details." },
        { status: 400 }
      );
    }

    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const campus = String(body.campus || "FUTA").trim() || "FUTA";
    const location = String(body.location || "").trim() || `${campus} Campus`;
    const categoryRaw = String(body.category || "retail").trim();
    const category: BusinessCategoryId = VALID_CATEGORY_IDS.has(categoryRaw)
      ? (categoryRaw as BusinessCategoryId)
      : "retail";
    const businessType =
      body.businessType === "Corporate Brand"
        ? "Corporate Brand"
        : "Local Business";
    const phone = String(body.phone || body.whatsappNumber || "").trim();
    const whatsappDigits = String(body.whatsappNumber || phone).replace(
      /[^0-9]/g,
      ""
    );
    const operatingHours =
      String(body.operatingHours || "").trim() ||
      "Mon–Sat · 9:00 AM – 8:00 PM";
    const promoOffer = String(body.promoOffer || "").trim() || null;
    const logoUrl =
      typeof body.logoUrl === "string" && /^https?:\/\//i.test(body.logoUrl.trim())
        ? body.logoUrl.trim()
        : "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=300&q=80";
    const coverUrl =
      typeof body.coverUrl === "string" && /^https?:\/\//i.test(body.coverUrl.trim())
        ? body.coverUrl.trim()
        : typeof body.logoUrl === "string" && /^https?:\/\//i.test(body.logoUrl.trim())
          ? body.logoUrl.trim()
          : "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80";

    const rawGalleryMedia = Array.isArray(body.galleryMedia)
      ? (body.galleryMedia as Array<Record<string, unknown>>)
      : [];
    const galleryMedia: BusinessGalleryItem[] = rawGalleryMedia
      .filter(
        (item) =>
          item &&
          (item.type === "image" || item.type === "video") &&
          typeof item.url === "string" &&
          /^https?:\/\//i.test(item.url.trim())
      )
      .slice(0, 12)
      .map((item) => ({
        id: `gm-${crypto.randomBytes(4).toString("hex")}`,
        type: item.type === "video" ? "video" : "image",
        url: String(item.url).trim(),
        ...(typeof item.caption === "string" && item.caption.trim()
          ? { caption: item.caption.trim().slice(0, 160) }
          : {}),
      }));

    const galleryImageUrls = galleryMedia
      .filter((item) => item.type === "image")
      .map((item) => item.url);
    const firstVideoUrl =
      galleryMedia.find((item) => item.type === "video")?.url || null;

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Business name must be between 2 and 80 characters." },
        { status: 400 }
      );
    }

    const starterProductName =
      String(body.starterProductName || "").trim() || "Campus Starter Service";
    const starterProductPrice =
      String(body.starterProductPrice || "").trim() || "₦5,000";
    const starterProductDesc =
      String(body.starterProductDescription || "").trim() ||
      "Available for fast campus orders via WhatsApp.";

    const products: BusinessProduct[] = [
      {
        id: `prod-${crypto.randomBytes(4).toString("hex")}`,
        name: starterProductName.slice(0, 80),
        price: starterProductPrice.slice(0, 32),
        description: starterProductDesc.slice(0, 240),
      },
    ];

    const baseSlug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 40) || "campus-business";
    const slug = `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`;

    const { data, error } = await supabase
      .from("businesses")
      .insert([
        {
          owner_id: user.id,
          slug,
          name,
          category,
          category_id: category,
          business_type: businessType,
          description:
            description ||
            `${name} serving students and staff around ${campus}.`,
          logo_url: logoUrl,
          cover_url: coverUrl,
          campus,
          location,
          phone: phone || "+234 800 000 0000",
          whatsapp_number: whatsappDigits || "2348000000000",
          operating_hours: operatingHours,
          promo_offer: promoOffer,
          promo_video_url: firstVideoUrl,
          gallery_images:
            galleryImageUrls.length > 0 ? galleryImageUrls : [coverUrl],
          gallery_media:
            galleryMedia.length > 0
              ? galleryMedia
              : [
                  {
                    id: `gm-${crypto.randomBytes(4).toString("hex")}`,
                    type: "image",
                    url: coverUrl,
                  },
                ],
          is_active: false,
          is_featured: false,
          is_verified: false,
          subscription_status: "pending_payment",
          products,
          updates: [],
        },
      ])
      .select(
        "id, owner_id, slug, name, category, category_id, business_type, description, logo_url, cover_url, campus, location, phone, whatsapp_number, operating_hours, promo_offer, promo_video_url, gallery_images, gallery_media, is_active, is_featured, is_verified, subscription_status, subscription_expires_at, followers_count, enquiries_count, rating, products, updates"
      )
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Unable to create business profile." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        business: mapBusinessRow(data as unknown as RawBusinessRow),
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to create business profile.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
