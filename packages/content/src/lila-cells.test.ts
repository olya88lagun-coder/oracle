import { describe, expect, test } from "vitest";
import { checkLilaCells } from "./lila-check";
import { LILA_CELLS, lilaCellByNumber, lilaCellBySlug } from "./lila-cells";

describe("the shipped Lila texts", () => {
  test("pass every content check", () => {
    expect(checkLilaCells(LILA_CELLS)).toEqual([]);
  });

  test("keeps search-focused explanations substantial on four queried cells", () => {
    for (const number of [4, 6, 8, 68]) {
      const words = lilaCellByNumber(number).about.trim().split(/\\s+/);
      expect(words.length, `cell ${number}`).toBeGreaterThanOrEqual(55);
    }
  });

  test("explains that the arrow from cell 20 arrives at cell 32", () => {
    expect(lilaCellByNumber(32).about).toContain("На клетку 32 приходит стрела с клетки 20");
  });

  test("are found by number and by slug", () => {
    expect(lilaCellByNumber(12).name).toBe("Зависть");
    expect(lilaCellBySlug(lilaCellByNumber(12).slug)?.number).toBe(12);
    expect(lilaCellBySlug("net-takoy")).toBeUndefined();
    expect(() => lilaCellByNumber(99)).toThrow();
  });
});
