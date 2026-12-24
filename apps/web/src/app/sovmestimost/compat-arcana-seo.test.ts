import { ARCANA } from "@oracle/content";
import { describe, expect, test } from "vitest";
import { compatArcanaEditorial } from "./compat-arcana-seo";

describe("compatibility arcanum editorial", () => {
  test("all 22 pair pages have distinct, complete metadata, practical examples and bespoke questions", () => {
    const pages = ARCANA.map(compatArcanaEditorial);
    expect(pages).toHaveLength(22);
    for (const key of ["title", "description", "example"] as const) {
      expect(new Set(pages.map((page) => page[key])).size).toBe(22);
    }
    expect(new Set(pages.map((page) => page.faq[2]!.question)).size).toBe(22);
    expect(new Set(pages.map((page) => page.faq[2]!.answer)).size).toBe(22);
    for (const [i, arcanum] of ARCANA.entries()) {
      const page = pages[i]!;
      expect(page.title).toContain(`${arcanum.number} аркан в совместимости`);
      expect(page.title).toContain(arcanum.name);
      expect(page.description.length).toBeLessThanOrEqual(160);
      expect(page.description).toMatch(/[.!?]$/);
      expect(page.example.length).toBeGreaterThan(90);
      expect(page.faq).toHaveLength(3);
      expect(page.faq[0]!.question).toContain("в центре матрицы совместимости");
      for (const { question, answer } of page.faq) {
        expect(question).toMatch(/\?$/);
        expect(answer).toMatch(/[.!?]$/);
      }
    }
  });
});
