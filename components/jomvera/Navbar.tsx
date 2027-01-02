"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import JomveraLogo from "@/components/JomveraLogo";
import ThemeToggle from "@/components/jomvera/ThemeToggle";
import PwaInstallPrompt, {
  PwaInstallButton,
} from "@/components/jomvera/PwaInstallPrompt";
import { Menu, X } from "lucide-react";

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const navLinks = [
    { label: "About", href: "/?public=1#ecosystem", sectionId: "ecosystem" },
    { label: "Opportunities", href: "/?public=1#opportunities", sectionId: "opportunities" },
    { label: "Discover", href: "/?public=1#discover", sectionId: "discover" },
    { label: "Pricing", href: "/?public=1#pricing", sectionId: "pricing" },
    { label: "Partners", href: "/partners", sectionId: null },
  ];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string | null
  ) => {
    setMobileOpen(false);
    if (sectionId && pathname === "/") {
      const target = document.getElementById(sectionId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", `#${sectionId}`);
      }
    }
  };

  return (
    <>
      <PwaInstallPrompt />
      <header className="sticky top-0 z-40 w-full border-b border-neutral-950/[0.07] bg-white/82 backdrop-blur-xl transition-colors dark:border-white/[0.08] dark:bg-[#09090b]/80">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
          <div className="min-w-0 shrink-0">
            <JomveraLogo size="sm" whiteBg={false} />
          </div>

          {/* Centered Floating Segmented Nav (Desktop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-0.5 rounded-full border border-neutral-950/[0.06] bg-neutral-100/70 p-1 md:flex dark:border-white/[0.08] dark:bg-white/[0.05]"
          >
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.sectionId)}
                className="jv-nav-link"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle variant="compact" />

            <Link
              href="/login"
              className="jv-btn jv-btn-secondary jv-btn-sm hidden sm:inline-flex"
            >
              Sign In
            </Link>

            <Link
              href="/register"
              className="jv-btn jv-btn-gold jv-btn-sm px-3 text-xs sm:px-4 sm:text-[13px]"
            >
              <span>Get Started</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-neutral-950/10 bg-white text-neutral-900 shadow-2xs transition hover:bg-neutral-50 md:hidden dark:border-white/15 dark:bg-neutral-900 dark:text-white"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-neutral-950/[0.06] bg-white/96 px-4 py-4 backdrop-blur-xl md:hidden dark:border-white/[0.08] dark:bg-[#0d0d12]/96">
            <div className="flex flex-col gap-1">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.sectionId)}
                  className="rounded-xl px-3.5 py-2.5 text-sm font-bold text-neutral-800 transition hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-white/[0.07]"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-neutral-200/80 pt-3 dark:border-white/10">
                <Link
                  href="/login"
                  className="jv-btn jv-btn-secondary w-full"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="jv-btn jv-btn-gold w-full"
                >
                  Get Started
                </Link>
              </div>
              <PwaInstallButton
                label="Install Jomvera App"
                className="jv-btn jv-btn-primary mt-2 w-full"
              />
            </div>
          </div>
        )}
      </header>
    </>
  );
}
