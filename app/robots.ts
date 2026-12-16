import type { MetadataRoute } from "next";

function getSiteOrigin(): string {
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "";
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    vercelProdUrl ||
    "https://jomvera.vercel.app";
  return configured.replace(/\/+$/, "");
}

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/discover",
          "/opportunities",
          "/post/",
          "/login",
          "/register",
          "/privacy",
          "/terms",
          "/support",
        ],
        disallow: [
          "/auth/admin-room",
          "/auth/admin-room/",
          "/admin",
          "/admin/",
          "/api/",
          "/settings",
          "/messages",
          "/notifications",
          "/activity",
          "/dashboard",
          "/create",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
