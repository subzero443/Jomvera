"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";

const REVEAL_SELECTOR = "section, article, footer, [data-reveal]";

function isExcludedElement(el: HTMLElement): boolean {
  if (el.dataset.noReveal === "true") return true;
  if (
    el.closest(
      '[role="dialog"], [aria-modal="true"], [data-slide-index], [data-no-reveal="true"], header, nav'
    )
  ) {
    return true;
  }
  const style = window.getComputedStyle(el);
  if (style.position === "fixed" || style.position === "sticky") {
    return true;
  }
  return false;
}

/**
 * Global slow-motion scroll-reveal controller that smoothly glides sections,
 * cards, and page blocks into view across the public website and all app pages.
 */
function GlobalScrollMotionInner() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const observed = new WeakSet<HTMLElement>();

    const revealElement = (el: HTMLElement) => {
      el.classList.remove("jomvera-scroll-pending");
      el.classList.add("jomvera-scroll-reveal");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            revealElement(target);
            observer.unobserve(target);
          }
        }
      },
      {
        threshold: 0.06,
        rootMargin: "0px 0px -4% 0px",
      }
    );

    const registerElements = (root: ParentNode) => {
      const nodes = Array.from(
        root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)
      );
      const viewportCutoff = window.innerHeight * 0.94;
      const parentCounters = new WeakMap<Element, number>();

      for (const el of nodes) {
        if (observed.has(el)) continue;
        observed.add(el);

        if (isExcludedElement(el)) continue;
        if (
          el.classList.contains("jomvera-scroll-reveal") ||
          el.classList.contains("footer-motion")
        ) {
          continue;
        }

        const rect = el.getBoundingClientRect();
        // Keep elements already visible above the fold immediately crisp
        if (rect.top < viewportCutoff && rect.bottom > 0) {
          el.classList.add("jomvera-scroll-reveal");
          continue;
        }

        // Gentle cascade stagger for sibling cards inside grids/lists
        const parent = el.parentElement;
        let staggerIdx = 0;
        if (parent) {
          const count = parentCounters.get(parent) ?? 0;
          staggerIdx = count % 4;
          parentCounters.set(parent, count + 1);
        }

        el.style.setProperty("--reveal-delay", `${staggerIdx * 85}ms`);
        el.classList.add("jomvera-scroll-pending");
        observer.observe(el);
      }
    };

    // Initial scan after first paint
    const rafId = window.requestAnimationFrame(() => {
      registerElements(document);
    });

    // Watch dynamically loaded feed items, cards, and sections
    let mutationTimer: number | null = null;
    const mutationObserver = new MutationObserver(() => {
      if (mutationTimer !== null) return;
      mutationTimer = window.setTimeout(() => {
        mutationTimer = null;
        registerElements(document);
      }, 120);
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (mutationTimer !== null) {
        window.clearTimeout(mutationTimer);
      }
      observer.disconnect();
      mutationObserver.disconnect();
    };
  }, [pathname]);

  return null;
}

export default function GlobalScrollMotion() {
  return (
    <Suspense fallback={null}>
      <GlobalScrollMotionInner />
    </Suspense>
  );
}
