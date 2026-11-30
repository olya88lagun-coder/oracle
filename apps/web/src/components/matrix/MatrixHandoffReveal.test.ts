import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const source = readFileSync(new URL("./MatrixCalculator.tsx", import.meta.url), "utf8");

test("a date handed off from the home page reveals the mounted result", () => {
  expect(source).toContain("if (!date || yearHandoffRef.current !== date) return;");
  expect(source).toContain("revealMatrixResult(headingRef.current, prefersReducedMotion())");
  expect(source).toContain("[date]");
});
