import { afterEach, describe, expect, test, vi } from "vitest";
import { dashboard, period, rate, type Order } from "./model";
import { goalIds, parseSnapshot, visibleCount } from "./goals";
import { journeys, stepsFor } from "./journeys";
import { loadMetrics } from "./metrics";

const now = Date.parse("2026-12-25T22:30Z");
const p = period(now);
const order: Order = { product: "matrix_report", amount: 39000, issued: true,
  created: new Date(p.start), paid: new Date(p.stop-1), status: "succeeded" };

describe("owner sales", () => {
  test("Moscow dates, completed days by default, same time for today", () => {
    expect([p.first,p.last,p.today]).toEqual(["2026-11-26","2026-12-25","2026-12-26"]);
    expect(period(now,"7","2026-02-30").last).toBe(p.last);
    expect(period(now,"90","2035-01-01").last).toBe(p.last);
    const d = period(now,"1");
    expect(d.stop-d.start).toBe(5400000);
    expect(d.previousStop-d.previous).toBe(d.stop-d.start);
    expect(period(now,"7","2026-12-01").first).toBe("2026-11-25");
  });
  test("payment date and order cohort are independent, free grants excluded", () => {
    const data = dashboard([order, { ...order, amount: 0 }, { ...order, created: new Date(p.start-1) },
      { ...order, status: "pending", paid: null, issued: false },
      { ...order, product: "thread_report", paid: new Date(p.stop) },
      { ...order, product: "lila_session", status: "canceled", paid: null }], p);
    expect(data.current).toMatchObject({ sales: 2, revenue: 78000, attempts: 4, converted: 1, canceled: 1, average: 39000, issued: 3 });
    expect(data.previous).toMatchObject({ attempts: 1, converted: 0, sales: 0 });
    expect(data.current.daily[p.last]).toBe(78000);
    expect(data.rows[0]?.current.attempts).toBe(2);
    expect(rate(0,0)).toBe("—");
    expect(rate(1,4)).toBe("25%");
  });
  test("does not read untracked days as zero or accept a mismatched report", () => {
    const line = ["OR1",p.first,p.last,...goalIds.map(()=>0)].join(" ");
    expect(parseSnapshot(line,p)).toHaveLength(29);
    expect(parseSnapshot(line,period(now,"7"))).toBeNull();
    expect(parseSnapshot(line+" 0",p)).toBeNull();
    expect(visibleCount(12,"2026-12-24",goalIds)).toBe("н/д");
    expect(visibleCount(0,p.last)).toBe("—");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  test("keeps orders available when Yandex is offline or unavailable", async () => {
    vi.stubEnv("ORACLE_METRIKA_TOKEN","");
    expect((await loadMetrics(p)).state).toBe("offline");
    vi.stubEnv("ORACLE_METRIKA_TOKEN","test");
    vi.stubGlobal("fetch",async () => new Response(null,{status:403}));
    expect((await loadMetrics(p)).state).toBe("error");
    vi.stubGlobal("fetch",async (url: string) => Response.json({totals: new URL(url).searchParams.get("metrics")!.split(",").map(()=>1)}));
    expect((await loadMetrics(p)).visits).toHaveLength(29);
  });

  test("keeps both periods scoped to the selected goal and uses visits, not reaches", async () => {
    const requests: URLSearchParams[] = [];
    vi.stubEnv("ORACLE_METRIKA_TOKEN","test");
    vi.stubGlobal("fetch",async (url: string) => {
      const query = new URL(url).searchParams;
      const totals = query.get("metrics")!.split(",").map(()=>1);
      if (query.has("filters")) {
        requests.push(query);
        totals[0] = 8;
      }
      return Response.json({ totals, data:[{ dimensions:[{name:"Поиск"}], metrics:totals }] });
    });
    const result = await loadMetrics(p,"square");
    expect(requests.map(q => q.get("date1"))).toEqual(["2026-11-26","2026-10-27"]);
    expect(requests.every(q => q.get("filters") === "EXISTS(ym:s:goal==679924592)")).toBe(true);
    expect(result.current?.sources).toEqual([{name:"Поиск",visits:8,paid:1}]);
    expect(result.previous?.visits).toBe(8);
    for (const route of journeys) expect(stepsFor(route).length + 1).toBeLessThanOrEqual(20);
  });
  test("bad segment data cannot erase the overall totals", async () => {
    vi.stubEnv("ORACLE_METRIKA_TOKEN","test");
    vi.stubGlobal("fetch",async (url: string) => {
      const q = new URL(url).searchParams;
      const totals = q.get("metrics")!.split(",").map(()=>1);
      if (q.has("filters")) totals[0] = 0;
      return Response.json({ totals });
    });
    const result = await loadMetrics(p);
    expect(result.visits).toHaveLength(29);
    expect(result.current).toBeNull();
  });
});
