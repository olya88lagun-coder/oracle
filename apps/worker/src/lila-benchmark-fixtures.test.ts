import { describe, expect, it } from "vitest";
import { lilaBenchmarkFixtures } from "./lila-benchmark-fixtures";

describe("Lila benchmark fixtures", () => {
  it("covers five distinct synthetic game journeys", () => {
    const fixtures = lilaBenchmarkFixtures();
    expect(fixtures).toHaveLength(5);
    const byId = new Map(fixtures.map(f => [f.id, f.moves]));
    expect(byId.get("demo")!.some(m => m.note)).toBe(true);
    expect(byId.get("no-notes")!.every(m => m.note === null)).toBe(true);
    expect(byId.get("before-entry")!.every(m => m.wasted && m.to === 0)).toBe(true);
    const snakes = byId.get("snake-repeat")!.filter(m => m.transition === "snake");
    expect(snakes.length).toBeGreaterThan(1);
    expect(new Set(snakes.map(m => m.to)).size).toBeLessThan(snakes.length);
    expect(byId.get("goal")!.at(-1)?.reachedGoal).toBe(true);
  });
});
