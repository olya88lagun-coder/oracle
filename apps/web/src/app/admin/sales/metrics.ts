import { journeyFor, stepsFor, windows, type Segment } from "./journeys";
import { goalIds } from "./goals";
import type { Period } from "./model";

// Только на сервере после requireOwner. Доступ к отчётам только на чтение.
export async function loadMetrics(p: Period, key?: string) {
  const token = process.env.ORACLE_METRIKA_TOKEN?.trim();
  if (!token) return { state: "offline" } as const;
  async function request(params: URLSearchParams, size: number) {
    params.set("ids","113068094");
    params.set("accuracy","full");
    const res = await fetch("https://api-metrika.yandex.net/stat/v1/data?" + params, {
      headers: { Authorization: "OAuth " + token }, redirect: "error",
      signal: AbortSignal.timeout(5000), cache: "no-store",
    });
    if (!res.ok) throw new Error("metrics");
    const { totals, sampled, data } = await res.json();
    if (sampled || !Array.isArray(totals) || totals.length !== size ||
        !totals.every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error("metrics");
    return { totals: totals as number[], data };
  }
  async function batch(ids: number[]) {
    const params = new URLSearchParams({
      date1:p.first,date2:p.last,metrics:ids.map(id => "ym:s:goal" + id + "visits").join(","),
    });
    return (await request(params, ids.length)).totals;
  }
  const route = journeyFor(key);
  async function segment({first,last}: {first:string; last:string}): Promise<Segment | null> {
    if (route.base[2] && last < route.base[2]) return null;
    const metrics = ["ym:s:visits", ...stepsFor(route).map(([id]) => "ym:s:goal" + id + "visits")];
    try {
      const params = new URLSearchParams({
        date1:first, date2:last, metrics:metrics.join(","), lang:"ru",
        filters:route.key === "landing"
          ? "ym:s:startURL=~'^https://tvoy-orakul[.]ru/arkan-2027/?([?#]|$)'"
          : `EXISTS(ym:s:goal==${route.base[0]})`,
        dimensions:"ym:s:lastTrafficSource", sort:"-ym:s:visits", limit:"10",
      });
      const { totals, data } = await request(params, metrics.length);
      const visits = totals[0] ?? 0;
      const counts = totals.slice(1);
      if (counts.some(n => n > visits)) return null;
      const sources: Segment["sources"] = [];
      for (const row of Array.isArray(data) ? data : []) {
        const name = row?.dimensions?.[0]?.name;
        const count = row?.metrics?.[0];
        const paid = row?.metrics?.[metrics.length-1];
        if (typeof name === "string" && Number.isSafeInteger(count) && count > 0 &&
            Number.isSafeInteger(paid) && paid >= 0 && paid <= count) {
          sources.push({ name, visits:count, paid });
        }
      }
      return { visits, counts, sources };
    } catch {
      return null;
    }
  }
  try {
    const rows = await Promise.all([batch(goalIds.slice(0, 16)), batch(goalIds.slice(16))]);
    const [current, previous] = await Promise.all(windows(p).map((dates,i) =>
      i === 1 && p.last === p.today ? null : segment(dates)
    ));
    return { state: "live", visits: rows.flat(), current, previous } as const;
  } catch {
    return { state: "error" } as const;
  }
}
