import { ARCANA } from "@oracle/content";
import { describe, expect, test } from "vitest";
import { arcanumEditorial, firstCompleteSentence } from "./arcana-seo";

describe("public arcanum editorial", () => {
  test("every arcanum has a unique, complete and appropriately sized snippet and example", () => {
    const pages = ARCANA.map(arcanumEditorial);
    expect(pages).toHaveLength(22);
    for (const key of ["title", "description", "example"] as const) {
      expect(new Set(pages.map((page) => page[key])).size).toBe(22);
    }
    for (const [i, arcanum] of ARCANA.entries()) {
      const page = pages[i]!;
      expect(page.title).toContain(`${arcanum.number} аркан в матрице судьбы`);
      expect(page.title).toContain(arcanum.name);
      expect(page.description.length).toBeLessThanOrEqual(160);
      expect(page.description).toMatch(/[.!?]$/);
      expect(page.example.length).toBeGreaterThan(90);
    }
  });

  test("the FAQ sentence is complete, not truncated to a character limit", () => {
    expect(firstCompleteSentence("Сначала важна опора. Затем — действие.")).toBe("Сначала важна опора.");
    expect(firstCompleteSentence("Слова без знака препинания")).toBe("Слова без знака препинания");
  });
});
