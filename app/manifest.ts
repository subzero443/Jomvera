import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Jomvera — Campus Community",
    short_name: "Jomvera",
    description:
      "Campus culture, creator communities, scholarships, work and opportunities.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FAFAF8",
    theme_color: "#FCBC0C",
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
