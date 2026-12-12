"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * Softens desktop mouse-wheel scrolling in CRM so it feels closer to
 * touch momentum on phone/tablet. Touch stays native (syncTouch off).
 * Nested overflow panes use data-lenis-prevent / allowNestedScroll.
 */
export function CrmSmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduceMotion.matches) return;

    const lenis = new Lenis({
      autoRaf: true,
      // Slightly softer than the marketing site → more “glide”
      lerp: 0.072,
      wheelMultiplier: 0.82,
      touchMultiplier: 1,
      syncTouch: false,
      anchors: false,
      allowNestedScroll: true,
    });

    const nestedSelector =
      ".crm-rail-nav, .crm-drawer-nav, .crm-drawer-panel, .crm-modal-body, [class*='-table-wrap'], .crm-pipe-board, .crm-command-list";

    let markRaf = 0;
    const markNested = () => {
      document.querySelectorAll(nestedSelector).forEach((el) => {
        if (!el.hasAttribute("data-lenis-prevent")) {
          el.setAttribute("data-lenis-prevent", "");
        }
      });
    };
    const scheduleMark = () => {
      if (markRaf) return;
      markRaf = window.requestAnimationFrame(() => {
        markRaf = 0;
        markNested();
      });
    };
    markNested();

    const observer = new MutationObserver(scheduleMark);
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (markRaf) window.cancelAnimationFrame(markRaf);
      observer.disconnect();
      lenis.destroy();
    };
  }, [pathname]);

  return null;
}
