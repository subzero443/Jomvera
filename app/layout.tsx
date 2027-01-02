import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import CookieConsentBanner from "@/components/jomvera/CookieConsentBanner";
import GlobalScrollMotion from "@/components/jomvera/GlobalScrollMotion";
import LiveRealtimeNotifications from "@/components/jomvera/LiveRealtimeNotifications";
import "./globals.css";

const sfCompactRoundedFallback = Nunito({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sf-compact-rounded",
  display: "swap",
  preload: true,
});

function getSupabaseOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function getSiteMetadataBase(): URL {
  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "";
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    vercelProdUrl ||
    "https://jomvera.vercel.app";
  try {
    return new URL(configured);
  } catch {
    return new URL("https://jomvera.vercel.app");
  }
}

export const metadata: Metadata = {
  metadataBase: getSiteMetadataBase(),
  title: {
    default: "Jomvera — Africa's Verified AI Scholarship & Early-Career Pipeline",
    template: "%s · Jomvera",
  },
  description:
    "Discover verified scholarships & early-career opportunities matched by CGPA, WAEC & IELTS/Duolingo, prepare with Jomvera AI, and track live provider status updates — zero fake links, zero radio silence.",
  applicationName: "Jomvera",
  keywords: [
    "Jomvera",
    "Jomvera AI",
    "verified scholarships Africa",
    "Nigerian scholarships",
    "scholarship status tracker",
    "A4 SOP grader",
    "IELTS Duolingo scholarship matcher",
    "Jomvera Partner Portal",
    "grants and fellowships",
  ],
  openGraph: {
    type: "website",
    siteName: "Jomvera",
    title: "Jomvera — Verified Scholarships. Live-Tracked.",
    description:
      "Africa's verified AI scholarship & early-career pipeline. Zero fake links. Zero months of silence.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "Jomvera — Verified Scholarships. Live-Tracked.",
    description:
      "Africa's verified AI scholarship & early-career pipeline. Zero fake links. Zero months of silence.",
  },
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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("jomvera-theme");if(t==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#09090B");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabaseOrigin = getSupabaseOrigin();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${sfCompactRoundedFallback.variable} font-sans h-full antialiased scroll-smooth`}
    >
      <head>
        {supabaseOrigin && (
          <>
            <link rel="dns-prefetch" href={supabaseOrigin} />
            <link
              rel="preconnect"
              href={supabaseOrigin}
              crossOrigin="anonymous"
            />
          </>
        )}
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <link
          rel="preconnect"
          href="https://images.unsplash.com"
          crossOrigin="anonymous"
        />
        <link rel="dns-prefetch" href="https://js.paystack.co" />
        <link rel="dns-prefetch" href="https://api.paystack.co" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-[#FAFAF8] text-neutral-900 font-sans">
        <Suspense fallback={null}>
          <GlobalScrollMotion />
        </Suspense>
        {children}
        <Suspense fallback={null}>
          <LiveRealtimeNotifications />
        </Suspense>
        <Suspense fallback={null}>
          <CookieConsentBanner />
        </Suspense>
      </body>
    </html>
  );
}
