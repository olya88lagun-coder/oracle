"use client";

import { useEffect } from "react";

// Run after React commits the result, including when it was restored from another page.
export function useResultScroll(outcome: { ok: boolean } | null, titleId: string) {
  useEffect(() => {
    if (!outcome?.ok) return;

    let frame = 0;
    function reveal() {
      cancelAnimationFrame(frame);
      // Let navigation and browser history restoration finish their own scroll first.
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const title = document.getElementById(titleId);
          title?.focus({ preventScroll: true });
          title?.scrollIntoView({ block: "start", behavior: "instant" });
        });
      });
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) reveal();
    }

    reveal();
    window.addEventListener("pageshow", onShow);
    return () => {
      window.removeEventListener("pageshow", onShow);
      cancelAnimationFrame(frame);
    };
  }, [outcome, titleId]);
}
