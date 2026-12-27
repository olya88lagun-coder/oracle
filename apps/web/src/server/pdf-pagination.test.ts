import { expect, test } from "vitest";
import { planReadingPages } from "./pdf-pagination";

test("keeps a short final practice with the preceding block, even on three pages", () => {
  const heights = [165, 165, 180, 180, 180, 32];
  const pages = planReadingPages(heights, 360, 400)!;
  expect(pages).toEqual([2, 4, 6]);
  expect(planReadingPages([120, 110, 35], 300, 400)).toEqual([3]);
});
test("returns null for a block larger than even a continuation", () => {
  expect(planReadingPages([600], 300, 400)).toBeNull();
});
