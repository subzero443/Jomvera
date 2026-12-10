import { NextRequest, NextResponse } from "next/server";

const MAX_PROXY_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB safety ceiling

function isAllowedImageUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return null;

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseHost = supabaseUrl ? new URL(supabaseUrl).hostname : null;

    const isSupabasePublicObject =
      Boolean(supabaseHost) &&
      parsed.hostname === supabaseHost &&
      parsed.pathname.startsWith("/storage/v1/object/public/");

    const isAllowedStockHost =
      parsed.hostname === "images.unsplash.com" ||
      parsed.hostname === "plus.unsplash.com";

    if (!isSupabasePublicObject && !isAllowedStockHost) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * GET /api/media/proxy?url=...
 * Same-origin image proxy restricted strictly to Jomvera's Supabase public storage
 * and trusted Unsplash image URLs so client-side HTML5 Canvas can render
 * downloadable watermarked images without CORS canvas-taint errors.
 * Original uploaded files are never modified.
 */
export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("url") || "";
  const allowedUrl = isAllowedImageUrl(rawUrl);

  if (!allowedUrl) {
    return NextResponse.json(
      { error: "Image URL is not permitted for download rendering." },
      { status: 400 }
    );
  }

  try {
    const upstream = await fetch(allowedUrl.toString(), {
      headers: { Accept: "image/*" },
      cache: "force-cache",
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Unable to retrieve the original image." },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Remote resource is not a valid image." },
        { status: 415 }
      );
    }

    const contentLength = Number(upstream.headers.get("content-length") || "0");
    if (contentLength > MAX_PROXY_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds download size limit." },
        { status: 413 }
      );
    }

    const arrayBuffer = await upstream.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_PROXY_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image exceeds download size limit." },
        { status: 413 }
      );
    }

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch image for branded download." },
      { status: 502 }
    );
  }
}
