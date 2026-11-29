import { describe, expect, test } from "vitest";
import { activeGamesFirst, filterReports, historyWindow, portraitTab } from "./portrait-history";

describe("portrait navigation and history", () => {
  test("accepts known tabs and defaults to the daily practice", () => {
    expect(portraitTab("reports")).toBe("reports");
    expect(portraitTab("lila")).toBe("lila");
    expect(portraitTab("overview")).toBe("overview");
    expect(portraitTab("day")).toBe("day");
    expect(portraitTab(null)).toBe("day");
    expect(portraitTab("<script>")).toBe("day");
  });

  test("filters without merging purchases with the same date and product", () => {
    const reports = [
      { id: "first", product: "natal_report", birthDate: "1990-03-07" },
      { id: "second", product: "natal_report", birthDate: "1990-03-07" },
      { id: "matrix", product: "matrix_report", birthDate: "1990-03-07" },
    ];
    expect(filterReports(reports, "natal_report").map((r) => r.id)).toEqual(["first", "second"]);
    expect(filterReports(reports, "all")).toEqual(reports);
    expect(filterReports(reports, "thread_report")).toEqual([]);
  });

  test("starts with six entries and retains every entry when expanded", () => {
    const items = Array.from({ length: 15 }, (_, id) => ({ id }));
    expect(historyWindow(items, 6)).toEqual(items.slice(0, 6));
    expect(historyWindow(items, 12)).toHaveLength(12);
    expect(historyWindow(items, 18)).toEqual(items);
  });

  test("puts active games first while preserving recency within each group and input order", () => {
    const games = [{ id: "new", status: "finished" }, { id: "active-new", status: "active" }, { id: "old", status: "finished" }, { id: "active-old", status: "active" }];
    expect(activeGamesFirst(games).map((g) => g.id)).toEqual(["active-new", "active-old", "new", "old"]);
    expect(games[0]?.id).toBe("new");
  });
});
