"use client";

import { useEffect } from "react";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { reachGoal, type Goal } from "@/lib/analytics";

const DESTINATIONS: Readonly<Record<string, string>> = {
  "/matrica-sudby": "matrix",
  "/lila": "lila",
  "/sovmestimost": "compat",
  "/taro": "tarot",
  "/taro/karta-dnya": "taro_day",
  "/taro/rasklady/vybor": "taro_choice",
  "/natalnaya-karta": "natal",
  "/numerologiya": "numerology",
  "/luna-segodnya": "moon",
  "/arkan-2027": "year_arcana",
};

type Area = "highlight" | "seasonal" | "daily" | "intent" | "catalog" | "observatory" | "menu" | "search";

export function homeNavigationGoal(href: string, area: Area): { goal: Goal; params: Record<string, string> } | null {
  if (href === SOLAR_PATH && (area === "highlight" || area === "menu" || area === "search")) {
    return { goal: "home_practice_click", params: { practice: "solar", area } };
  }
  if (area === "highlight") return null;
  if (href === ECLIPSE_PATH && area !== "daily" && area !== "intent") {
    return { goal: "home_practice_click", params: { practice: "eclipse", area } };
  }
  if (area === "observatory" || area === "menu" || area === "search") return null;
  const practice = Object.hasOwn(DESTINATIONS, href) ? DESTINATIONS[href] : undefined;
  if (!practice) return null;
  if (area === "seasonal") return practice === "year_arcana" ? { goal: "home_year_click", params: { practice } } : null;
  if (area === "daily") return practice === "moon" || practice === "taro_day" ? { goal: "home_daily_click", params: { practice } } : null;
  return { goal: "home_practice_click", params: { practice, area } };
}

// Listen only to links inside the relevant home sections. No URLs, dates, form
// values or other personal inputs are sent; only a fixed destination identifier.
export function HomeNavigationAnalytics() {
  useEffect(() => {
    const home = document.querySelector("main.home");
    if (!home) return;
    function onClick(event: Event) {
      if (event.type === "auxclick" && (!(event instanceof MouseEvent) || event.button !== 1)) return;
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest("a[href]");
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href) return;
      const dialog = link.closest(".obs-nav-dialog");
      const area = dialog ? (dialog.querySelector('input[type="search"]') ? "search" : "menu")
        : link.closest("#observatory-workbench") ? "observatory"
        : link.closest(".home-solar") ? "highlight"
        : link.closest(".home-seasonal") ? "seasonal"
        : link.closest(".home-daily") ? "daily"
        : link.closest(".home-intents") ? "intent"
        : link.closest(".home-practices") ? "catalog" : null;
      if (!area) return;
      const entry = homeNavigationGoal(href, area);
      if (entry) reachGoal(entry.goal, entry.params);
    }
    home.addEventListener("click", onClick);
    home.addEventListener("auxclick", onClick);
    return () => {
      home.removeEventListener("click", onClick);
      home.removeEventListener("auxclick", onClick);
    };
  }, []);
  return null;
}
