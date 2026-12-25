import { reachGoal, type Goal } from "./analytics";
import { isAnalyticsReady, whenAnalyticsReady } from "./analytics-runtime";

type YearGoal = Extract<Goal, `year_arcana_${string}`>;

// Do not replay clicks made before consent or SDK readiness. Views wait while mounted.
export function reachYearGoal(goal: YearGoal): boolean {
  return isAnalyticsReady() && reachGoal(goal);
}

export function observeYearView(element: HTMLElement, goal: Extract<YearGoal, `${string}_view` | "year_arcana_matrix_open">, onSent?: () => void) {
  if (typeof IntersectionObserver === "undefined") return () => {};
  let visible = false;
  let sent = false;
  const send = () => {
    if (!visible || sent || !reachYearGoal(goal)) return;
    sent = true;
    observer.disconnect();
    onSent?.();
  };
  const observer = new IntersectionObserver(entries => {
    visible = (entries[entries.length - 1]?.intersectionRatio ?? 0) >= 0.5;
    send();
  }, { threshold: 0.5 });
  observer.observe(element);
  const stop = whenAnalyticsReady(send);
  return () => { stop(); observer.disconnect(); };
}
