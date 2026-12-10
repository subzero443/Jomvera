import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Jomvera — Discover more and Connect",
  description:
    "Join Jomvera for campus culture, creator content, scholarships, remote internships, paid contracts, grants and meaningful connections.",
  applicationName: "Jomvera",
  icons: {
    icon: [
      { url: "/icon.svg?v=play-v2", type: "image/svg+xml" },
      { url: "/favicon.ico?v=play-v2", type: "image/x-icon" },
    ],
    apple: [
      {
        url: "/apple-icon.png?v=play-v2",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Jomvera",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FCBC0C",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="font-sans h-full antialiased scroll-smooth">
      <body className="min-h-full flex flex-col bg-[#FAFAF8] text-neutral-900 font-sans">
        {children}
      </body>
    </html>
  );
}
