"use client";

import { useEffect, useRef } from "react";
import { JomveraIcon } from "@/components/JomveraLogo";

const INTRO_SEEN_KEY = "jomvera-public-intro-seen";

export default function PublicSiteIntro() {
  const introRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const intro = introRef.current;
    if (!intro) return;

    if (window.sessionStorage.getItem(INTRO_SEEN_KEY) === "true") {
      intro.style.display = "none";
      return;
    }

    window.sessionStorage.setItem(INTRO_SEEN_KEY, "true");
  }, []);

  return (
    <div
      ref={introRef}
      role="status"
      aria-label="Loading Jomvera"
      className="jomvera-intro-overlay fixed inset-0 z-[100] flex items-center justify-center bg-[#FAFAF8]"
    >
      <div aria-hidden="true" className="jomvera-intro-mark">
        <JomveraIcon className="h-32 w-32 rounded-[2rem] bg-[#FCBC0C] p-3 shadow-xl" />
      </div>
    </div>
  );
}
