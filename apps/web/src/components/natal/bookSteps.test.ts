import { afterEach, expect, test, vi } from "vitest";
import { METRIKA_ID } from "@/lib/analytics";
import { setAnalyticsConsent } from "@/lib/analytics-runtime";
import { noteStep } from "./bookSteps";

afterEach(() => {
  setAnalyticsConsent(false);
  vi.unstubAllGlobals();
});

test("only a fixed parameter is sent and only with consent, without paid goals", () => {
  const ym = vi.fn();
  vi.stubGlobal("window", { ym });
  expect(noteStep("arcana_solar_view")).toBe(false);
  setAnalyticsConsent(true);
  expect(noteStep("natal_invitation", true)).toBe(false);
  expect(noteStep("arcana_solar_click")).toBe(true);
  expect(ym).toHaveBeenCalledExactlyOnceWith(METRIKA_ID, "params", { natal_step: "arcana_solar_click" });
  setAnalyticsConsent(false);
  expect(noteStep("eclipse_page_view")).toBe(false);
  expect(ym).toHaveBeenCalledTimes(1);
});

test("blocked analytics cannot interrupt reading", () => {
  setAnalyticsConsent(true);
  vi.stubGlobal("window", { ym: () => { throw new Error("blocked"); } });
  expect(noteStep("solar_invitation")).toBe(false);
  vi.stubGlobal("window", {});
  expect(noteStep("natal_example")).toBe(false);
});

test("changing a chapter reports the source alone, excluding examples and free orders", () => {
  const ym = vi.fn();
  vi.stubGlobal("window", { ym });
  expect(noteStep("natal_chapter_change")).toBe(false);
  setAnalyticsConsent(true);
  expect(noteStep("solar_chapter_change", true)).toBe(false);
  expect(noteStep("eclipse_chapter_change")).toBe(true);
  expect(ym).toHaveBeenCalledExactlyOnceWith(METRIKA_ID, "params", { natal_step: "eclipse_chapter_change" });
});
