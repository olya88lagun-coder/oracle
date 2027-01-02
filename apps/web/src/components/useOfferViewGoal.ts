"use client";

import { useEffect, useRef } from "react";
import { natalSource } from "@oracle/core";
import { natalStep } from "@/lib/natal-funnel";
import { reachGoal, type Goal } from "@/lib/analytics";

// Цель «блок продажи показан» — один раз за показ страницы, когда заголовок блока хотя бы наполовину на экране.
// Следим за заголовком, а не за всем блоком: на телефоне блок выше двух экранов и «наполовину виден» не наступал бы никогда
export function useOfferViewGoal(goal: Goal, enabled: boolean, source?: string) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        const natal = goal === "natal_offer_view" && natalSource("natal_report", source);
        const params = natal ? natalStep(natal, "offer") : source ? { source } : undefined;
        if (params ? reachGoal(goal, params) : reachGoal(goal)) observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [goal, enabled, source]);
  return ref;
}
