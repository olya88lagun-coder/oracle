import { useEffect, useRef } from "react";
import { observeYearView } from "@/lib/year-arcana-analytics";

export function useYearView<T extends HTMLElement>(goal: "year_arcana_reading_view" | "year_arcana_bridge_view" | "year_arcana_offer_view") {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (ref.current) return observeYearView(ref.current, goal);
  }, [goal]);
  return ref;
}
