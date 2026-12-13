import type { Metadata, Viewport } from "next";
import { Nunito_Sans } from "next/font/google";
import CookieConsentBanner from "@/components/jomvera/CookieConsentBanner";
import "./globals.css";

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-nunito-sans",
  display: "swap",
});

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

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("jomvera-theme");if(t==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#09090B");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${nunitoSans.variable} font-sans h-full antialiased scroll-smooth`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-[#FAFAF8] text-neutral-900 font-sans">
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  );
}
