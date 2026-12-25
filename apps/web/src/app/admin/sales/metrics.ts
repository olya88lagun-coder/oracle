import { goalIds } from "./goals";
import type { Period } from "./model";

// Только на сервере после requireOwner. Доступ к отчётам только на чтение.
export async function loadMetrics(p: Period) {
  const token = process.env.ORACLE_METRIKA_TOKEN?.trim();
  if (!token) return { state: "offline" } as const;
  async function batch(ids: number[]) {
    const params = new URLSearchParams({
      ids: "113068094", date1: p.first, date2: p.last, accuracy: "full",
      metrics: ids.map(id => "ym:s:goal" + id + "visits").join(","),
    });
    const res = await fetch("https://api-metrika.yandex.net/stat/v1/data?" + params, {
      headers: { Authorization: "OAuth " + token }, redirect: "error",
      signal: AbortSignal.timeout(5000), cache: "no-store",
    });
    if (!res.ok) throw new Error("metrics");
    const { totals, sampled } = await res.json();
    if (sampled || !Array.isArray(totals) || totals.length !== ids.length ||
        !totals.every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error("metrics");
    return totals as number[];
  }
  try {
    const rows = await Promise.all([batch(goalIds.slice(0, 16)), batch(goalIds.slice(16))]);
    return { state: "live", visits: rows.flat() } as const;
  } catch {
    return { state: "error" } as const;
  }
}
