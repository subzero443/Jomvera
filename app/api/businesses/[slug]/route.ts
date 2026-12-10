import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapBusinessRow } from "@/app/api/businesses/route";
import type {
  BusinessGalleryItem,
  BusinessProduct,
  BusinessUpdate,
} from "@/lib/jomvera-businesses";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    const { slug: rawSlug } = await params;
    const slug = rawSlug.trim().toLowerCase();
    if (!slug) {
      return NextResponse.json(
        { error: "Business slug is required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, error } = await supabase
      .from("businesses")
      .select(
        "id, owner_id, slug, name, category, category_id, business_type, description, logo_url, cover_url, campus, location, phone, whatsapp_number, operating_hours, promo_offer, promo_video_url, gallery_images, gallery_media, is_active, is_featured, is_verified, subscription_status, subscription_expires_at, followers_count, enquiries_count, rating, products, updates"
      )
      .eq("slug", slug)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "Business not found." },
        { status: 404 }
      );
    }

    const isOwner = Boolean(user && data.owner_id === user.id);
    if (!isOwner && (!data.is_active || data.subscription_status !== "active")) {
      return NextResponse.json(
        { error: "Business not found." },
        { status: 404 }
      );
    }

    let isFollowing = false;
    if (user) {
      const { data: followRow } = await supabase
        .from("business_followers")
        .select("business_id")
        .eq("business_id", data.id)
        .eq("user_id", user.id)
        .maybeSingle();
      isFollowing = Boolean(followRow);
    }

    return NextResponse.json(
      {
        business: mapBusinessRow(data),
        isOwner,
        isFollowing,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to load business profile.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const { slug: rawSlug } = await params;
    const slug = rawSlug.trim().toLowerCase();

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to interact with this business profile." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    // Any authenticated visitor can follow or unfollow an active business profile
    if (body.action === "toggle_follow") {
      const { data: biz, error: bizErr } = await supabase
        .from("businesses")
        .select("id, owner_id, is_active, subscription_status, followers_count")
        .eq("slug", slug)
        .maybeSingle();

      if (
        bizErr ||
        !biz ||
        (biz.owner_id !== user.id &&
          (!biz.is_active || biz.subscription_status !== "active"))
      ) {
        return NextResponse.json(
          { error: "Business profile not found." },
          { status: 404 }
        );
      }

      const { data: existingFollow } = await supabase
        .from("business_followers")
        .select("business_id")
        .eq("business_id", biz.id)
        .eq("user_id", user.id)
        .maybeSingle();

      let nextFollowing = false;
      if (existingFollow) {
        const { error: delErr } = await supabase
          .from("business_followers")
          .delete()
          .eq("business_id", biz.id)
          .eq("user_id", user.id);

        if (delErr) {
          return NextResponse.json({ error: delErr.message }, { status: 400 });
        }
        nextFollowing = false;
      } else {
        const { error: insErr } = await supabase
          .from("business_followers")
          .insert([{ business_id: biz.id, user_id: user.id }]);

        if (insErr) {
          return NextResponse.json({ error: insErr.message }, { status: 400 });
        }
        nextFollowing = true;
      }

      const { data: refreshed } = await supabase
        .from("businesses")
        .select("followers_count")
        .eq("id", biz.id)
        .maybeSingle();

      const followersCount =
        typeof refreshed?.followers_count === "number"
          ? refreshed.followers_count
          : Math.max(
              0,
              Number(biz.followers_count || 0) + (nextFollowing ? 1 : -1)
            );

      return NextResponse.json({
        success: true,
        isFollowing: nextFollowing,
        followersCount,
      });
    }

    // All remaining mutations require business ownership
    const { data: existing, error: lookupError } = await supabase
      .from("businesses")
      .select(
        "id, owner_id, logo_url, cover_url, gallery_images, gallery_media, promo_video_url, products, updates"
      )
      .eq("slug", slug)
      .eq("owner_id", user.id)
      .maybeSingle();

    if (lookupError || !existing) {
      return NextResponse.json(
        { error: "You do not own this business profile." },
        { status: 403 }
      );
    }

    if (body.action === "update_media") {
      const updates: Record<string, string> = {};
      if (
        typeof body.logoUrl === "string" &&
        /^https?:\/\//i.test(body.logoUrl.trim())
      ) {
        updates.logo_url = body.logoUrl.trim();
      }
      if (
        typeof body.coverUrl === "string" &&
        /^https?:\/\//i.test(body.coverUrl.trim())
      ) {
        updates.cover_url = body.coverUrl.trim();
      }
      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: "Provide a valid business picture or cover URL." },
          { status: 400 }
        );
      }

      const { error: updateErr } = await supabase
        .from("businesses")
        .update(updates)
        .eq("id", existing.id)
        .eq("owner_id", user.id);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        logoUrl: updates.logo_url ?? existing.logo_url,
        coverUrl: updates.cover_url ?? existing.cover_url,
      });
    }

    if (body.action === "add_gallery_media") {
      const mediaType = body.type === "video" ? "video" : "image";
      const url = typeof body.url === "string" ? body.url.trim() : "";
      const caption =
        typeof body.caption === "string" ? body.caption.trim().slice(0, 160) : "";

      if (!/^https?:\/\//i.test(url)) {
        return NextResponse.json(
          { error: "A valid uploaded image or video URL is required." },
          { status: 400 }
        );
      }

      const currentGallery: BusinessGalleryItem[] = Array.isArray(
        existing.gallery_media
      )
        ? (existing.gallery_media as BusinessGalleryItem[])
        : [];
      const nextItem: BusinessGalleryItem = {
        id: `gm-${crypto.randomBytes(4).toString("hex")}`,
        type: mediaType,
        url,
        ...(caption ? { caption } : {}),
      };
      const nextGallery = [nextItem, ...currentGallery].slice(0, 20);
      const nextImages = nextGallery
        .filter((item) => item.type === "image")
        .map((item) => item.url);
      const nextPromoVideo =
        nextGallery.find((item) => item.type === "video")?.url || null;

      const { error: updateErr } = await supabase
        .from("businesses")
        .update({
          gallery_media: nextGallery,
          gallery_images: nextImages,
          promo_video_url: nextPromoVideo,
        })
        .eq("id", existing.id)
        .eq("owner_id", user.id);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        galleryMedia: nextGallery,
        galleryImages: nextImages,
        promoVideoUrl: nextPromoVideo,
      });
    }

    if (body.action === "remove_gallery_media") {
      const itemId = String(body.id || "").trim();
      if (!itemId) {
        return NextResponse.json(
          { error: "Gallery item ID is required." },
          { status: 400 }
        );
      }

      const currentGallery: BusinessGalleryItem[] = Array.isArray(
        existing.gallery_media
      )
        ? (existing.gallery_media as BusinessGalleryItem[])
        : [];
      const nextGallery = currentGallery.filter((item) => item.id !== itemId);
      const nextImages = nextGallery
        .filter((item) => item.type === "image")
        .map((item) => item.url);
      const nextPromoVideo =
        nextGallery.find((item) => item.type === "video")?.url || null;

      const { error: updateErr } = await supabase
        .from("businesses")
        .update({
          gallery_media: nextGallery,
          gallery_images: nextImages,
          promo_video_url: nextPromoVideo,
        })
        .eq("id", existing.id)
        .eq("owner_id", user.id);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        galleryMedia: nextGallery,
        galleryImages: nextImages,
        promoVideoUrl: nextPromoVideo,
      });
    }

    if (body.action === "add_product") {
      const name = String(body.name || "").trim();
      const price = String(body.price || "").trim();
      const description = String(body.description || "").trim();
      if (!name || !price) {
        return NextResponse.json(
          { error: "Product name and price are required." },
          { status: 400 }
        );
      }

      const currentProducts: BusinessProduct[] = Array.isArray(existing.products)
        ? (existing.products as BusinessProduct[])
        : [];
      const nextProducts: BusinessProduct[] = [
        {
          id: `prod-${crypto.randomBytes(4).toString("hex")}`,
          name: name.slice(0, 80),
          price: price.slice(0, 32),
          description: description.slice(0, 240),
        },
        ...currentProducts,
      ].slice(0, 25);

      const { error: updateError } = await supabase
        .from("businesses")
        .update({ products: nextProducts })
        .eq("id", existing.id)
        .eq("owner_id", user.id);

      if (updateError) {
        return NextResponse.json(
          { error: updateError.message },
          { status: 400 }
        );
      }

      return NextResponse.json({ success: true, products: nextProducts });
    }

    const content = String(body.content || "").trim();
    if (!content || content.length > 500) {
      return NextResponse.json(
        { error: "Update must be between 1 and 500 characters." },
        { status: 400 }
      );
    }

    const currentUpdates: BusinessUpdate[] = Array.isArray(existing.updates)
      ? (existing.updates as BusinessUpdate[])
      : [];
    const nextUpdates: BusinessUpdate[] = [
      {
        id: `bu-${crypto.randomBytes(4).toString("hex")}`,
        content,
        createdAt: "Just now",
      },
      ...currentUpdates,
    ].slice(0, 50);

    const { error: updateError } = await supabase
      .from("businesses")
      .update({ updates: nextUpdates })
      .eq("id", existing.id)
      .eq("owner_id", user.id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, updates: nextUpdates });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Unable to update business profile.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
