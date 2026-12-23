import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Jomvera — Discover Opportunities. Build Connections. Grow Together.",
    short_name: "Jomvera",
    description:
      "An AI-powered student opportunity, discovery and campus commerce network connecting students, businesses and organisations across Africa.",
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
