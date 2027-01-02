import { useEffect, useRef } from "react";
import type { NatalSource } from "@oracle/core";
import { METRIKA_ID } from "@/lib/analytics";
import { hasAnalyticsConsent, onAnalyticsStateChange } from "@/lib/analytics-runtime";

// Fixed visit parameters. No birth data, chapter selections, text or profile identifiers.
type Step = "start" | "invalid" | "eligible" | "without_time" | "boundary" | "invitation" |
  "page_view" | "chapter_change" | "example" | "order_intent" | "restored" | "precalc_example";
type Marker = `${NatalSource}_${Step}` | "arcana_solar_view" | "arcana_solar_click" |
  "arcana_solar_arrival" | "arcana_solar_result";

export function noteStep(step: Marker, skip = false): boolean {
  if (skip || typeof window === "undefined" || METRIKA_ID === null || !hasAnalyticsConsent()) return false;
  try {
    const ym = (window as Window & { ym?: (id: number, method: "params", params: Record<string, string>) => void }).ym;
    if (!ym) return false;
    ym(METRIKA_ID, "params", { natal_step: step });
    return true;
  } catch {
    return false;
  }
}

export function useStart(source: NatalSource, skip: boolean) {
  const sent = useRef(false);
  return () => {
    if (!sent.current) sent.current = noteStep(`${source}_start`, skip);
  };
}

// Observe the invitation/heading itself. A long page mounted below the fold is not a view.
export function useStepView<T extends HTMLElement>(step: Marker, skip = false) {
  const ref = useRef<T>(null);
  const sent = useRef<Marker | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || skip || sent.current === step || typeof IntersectionObserver === "undefined") return;
    let visible = false;
    let ready = false;
    function report() {
      if (ready && visible && sent.current !== step && noteStep(step)) {
        sent.current = step;
        observer.disconnect();
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.3);
      report();
    }, { threshold: 0.3 });
    observer.observe(node);
    const unsubscribe = onAnalyticsStateChange(ok => { ready = ok; report(); });
    return () => { unsubscribe(); observer.disconnect(); };
  }, [step, skip]);
  return ref;
}
