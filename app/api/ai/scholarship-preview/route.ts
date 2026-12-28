import { NextRequest, NextResponse } from "next/server";

const PRIVATE_HOST_PATTERN =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|0\.0\.0\.0)/i;

function isSafePublicHttpsUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname || !u.hostname.includes(".")) return null;
    if (PRIVATE_HOST_PATTERN.test(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

function extractMetaImage(html: string, baseUrl: string): {
  ogImage: string | null;
  iconUrl: string | null;
} {
  const resolve = (re: RegExp): string | null => {
    const m = html.match(re);
    if (!m?.[1]) return null;
    const abs = isSafePublicHttpsUrl(new URL(m[1].trim(), baseUrl).toString());
    return abs ? abs.toString() : null;
  };

  let ogImage: string | null = null;
  try {
    ogImage =
      resolve(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      resolve(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      resolve(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
      resolve(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);
  } catch {
    ogImage = null;
  }

  let iconUrl: string | null = null;
  try {
    iconUrl =
      resolve(/<link[^>]+rel=["']apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ||
      resolve(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']apple-touch-icon[^"']*["']/i);
  } catch {
    iconUrl = null;
  }

  return { ogImage, iconUrl };
}

/**
 * Fetches the real official OpenGraph preview banner and apple-touch-icon
 * directly from a scholarship provider's public website.
 */
export async function GET(request: NextRequest) {
  const rawUrl = (request.nextUrl.searchParams.get("url") || "").trim();
  const parsed = isSafePublicHttpsUrl(rawUrl);
  if (!parsed) {
    return NextResponse.json({ error: "Invalid public URL." }, { status: 400 });
  }

  const domain = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const faviconFallback = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`;

  try {
    const res = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; JomveraBot/1.0; +https://jomvera.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(5500),
      next: { revalidate: 86400 },
    });

    const contentType = res.headers.get("content-type") || "";
    if (!res.ok || !contentType.includes("text/html")) {
      return NextResponse.json(
        {
          ok: true,
          domain,
          ogImage: null,
          iconUrl: faviconFallback,
        },
        {
          headers: {
            "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
          },
        }
      );
    }

    const html = (await res.text()).slice(0, 80000);
    const { ogImage, iconUrl } = extractMetaImage(html, res.url || parsed.toString());

    return NextResponse.json(
      {
        ok: true,
        domain,
        ogImage,
        iconUrl: iconUrl || faviconFallback,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        ok: true,
        domain,
        ogImage: null,
        iconUrl: faviconFallback,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  }
}
