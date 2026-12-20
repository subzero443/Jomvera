import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Jomvera — Discover more and Connect",
    short_name: "Jomvera",
    description:
      "Discover more and connect with campus culture, creator communities, scholarships, work and opportunities.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#FAFAF8",
    theme_color: "#FCBC0C",
    prefer_related_applications: false,
    categories: ["social", "education", "lifestyle"],
    icons: [
      {
        src: "/icons/jomvera-192.png?v=play-v2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/jomvera-512.png?v=play-v2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/jomvera-512.png?v=play-v2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
