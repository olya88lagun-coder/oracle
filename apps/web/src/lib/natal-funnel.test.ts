import { afterEach, expect, test, vi } from "vitest";
import { setAnalyticsConsent } from "./analytics-runtime";
import { bookAction, orderSource } from "./natal-funnel";

afterEach(() => { setAnalyticsConsent(false); vi.unstubAllGlobals(); });

test("keeps the source and the action together without firing a purchase or an offer click", () => {
  setAnalyticsConsent(true);
  const ym = vi.fn();
  vi.stubGlobal("window", { ym });
  bookAction("solar", "book_open", false, false);
  bookAction("eclipse", "to_order", false, false);
  expect(ym.mock.calls).toEqual([
    [113068094, "params", { source: "solar", natal_step: "solar_book_open" }],
    [113068094, "params", { source: "eclipse", natal_step: "eclipse_to_order" }],
  ]);
  expect(orderSource("solar", false)).toBe("solar");
  expect(orderSource("natal", false)).toBe("natal");
  expect(orderSource("eclipse", false)).toBe("eclipse");
});

test("skips demos, free access and requests without consent", () => {
  const ym = vi.fn();
  vi.stubGlobal("window", { ym });
  setAnalyticsConsent(true);
  bookAction("eclipse", "book_open", true, false);
  bookAction("solar", "to_order", false, true);
  expect(orderSource("solar", true)).toBeUndefined();
  setAnalyticsConsent(false);
  bookAction("solar", "book_open", false, false);
  expect(orderSource("solar", false)).toBeUndefined();
  expect(ym).not.toHaveBeenCalled();
});

test("a blocked counter cannot break the path to the book", () => {
  setAnalyticsConsent(true);
  vi.stubGlobal("window", { ym: () => { throw Error("blocked"); } });
  expect(() => bookAction("solar", "book_open", false, false)).not.toThrow();
});
