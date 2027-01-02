import { natalSource, type NatalSource } from "@oracle/core";
import { METRIKA_ID } from "./analytics";
import { hasAnalyticsConsent } from "./analytics-runtime";

// В каждом значении есть источник. В одном визите могут быть открыты обе практики.
type BookStep = "book_open" | "to_order";
type Step = BookStep | "calculated" | "no_time" | "offer" | "login" | "buy" | "email" | "invalid_email" | "submit" | "redirect" | "error";

export function natalStep(source: NatalSource, step: Step) {
  return { source, natal_step: source + "_" + step };
}

export function orderSource(source: NatalSource, free: boolean) {
  return free || !hasAnalyticsConsent() ? undefined : natalSource("natal_report", source);
}

// Превью и переход к форме не означают нажатия «Купить». В Метрике это параметры визита.
export function bookAction(source: NatalSource, step: BookStep, demo: boolean, free: boolean): void {
  if (demo || !orderSource(source, free) || METRIKA_ID === null || typeof window === "undefined") return;
  try {
    const ym = (window as Window & { ym?: (id: number, method: "params", params: Record<string, string>) => void }).ym;
    ym?.(METRIKA_ID, "params", natalStep(source, step));
  } catch {
    // Недоступность счётчика не должна мешать открыть книгу.
  }
}
