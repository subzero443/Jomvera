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
      <header className="sticky top-0 z-40 w-full border-b border-neutral-200/80 bg-white/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <JomveraLogo size="sm" whiteBg={false} />

        <div className="flex items-center gap-3 sm:gap-5">
          <nav className="hidden items-center gap-6 md:flex">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.sectionId)}
                className="font-sans text-sm font-bold tracking-tight text-neutral-800 transition-colors hover:text-[#C98E00]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <ThemeToggle variant="compact" />

            <Link
              href="/login"
              className="hidden rounded-full border border-[#F5B800] bg-white px-4 py-2 text-sm font-bold text-neutral-900 shadow-sm transition hover:-translate-y-0.5 hover:bg-amber-50 hover:shadow-md sm:inline-flex"
            >
              Sign In
            </Link>

            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-full border-2 border-white bg-[#F5B800] px-4 py-2 text-xs font-extrabold text-neutral-950 shadow-sm ring-1 ring-[#F5B800] transition hover:-translate-y-0.5 hover:bg-[#e0a700] hover:shadow-md sm:text-sm"
            >
              <span>Register</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-800 md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-neutral-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.sectionId)}
                className="rounded-xl px-3 py-2 text-sm font-semibold text-neutral-800 hover:bg-neutral-100"
              >
                {item.label}
              </a>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t border-neutral-100 pt-3">
              <Link
                href="/login"
                className="flex-1 rounded-xl border border-[#F5B800] bg-white py-2.5 text-center text-sm font-bold text-neutral-900 shadow-sm"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="flex-1 rounded-xl border-2 border-white bg-[#F5B800] py-2.5 text-center text-sm font-extrabold text-neutral-950 shadow-sm ring-1 ring-[#F5B800]"
              >
                Register
              </Link>
            </div>
            <PwaInstallButton
              label="Install Jomvera App"
              className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-neutral-950 py-2.5 text-sm font-extrabold text-[#FCBC0C] shadow-xs transition hover:bg-neutral-800"
            />
          </div>
        </div>
      )}
    </header>
    </>
  );
}
