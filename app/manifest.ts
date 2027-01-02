import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Jomvera — Verified Scholarships. Live-Tracked.",
    short_name: "Jomvera",
    description:
      "Africa's AI opportunity pipeline — zero fake links, zero radio silence. Free for students — funded by scholarship bodies, tech companies & employers reaching verified talent. Match with verified Nigerian and global scholarships by CGPA, WAEC & IELTS/Duolingo, grade your A4 SOP with Jomvera AI, and track real provider updates (Submitted → Shortlisted → Awarded).",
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
