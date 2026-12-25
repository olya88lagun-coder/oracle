import { afterEach, expect, test, vi } from "vitest";
import { clearYearReturn, readYearReturn, rememberYearReturn } from "./year-return";

afterEach(() => {
  clearYearReturn();
  vi.unstubAllGlobals();
});

test("Back restores only the originating entry without writing birth data to history", () => {
  const history = {
    state: { route: "year" },
    replaceState(value: { route: string }) { this.state = value; },
  };
  vi.stubGlobal("window", { history, crypto: { randomUUID: () => "unique-entry" } });
  rememberYearReturn("1992-03-14", "offer");
  const origin = history.state;
  expect(origin).toEqual({ route: "year", oracleYearReturn: "unique-entry" });
  history.state = { route: "year" };
  expect(readYearReturn()).toBeUndefined();
  history.state = origin;
  expect(readYearReturn()).toMatchObject({ iso: "1992-03-14", target: "offer" });
  clearYearReturn();
  expect(readYearReturn()).toBeUndefined();
});

test("unavailable history does not block the link", () => {
  vi.stubGlobal("window", { crypto: { randomUUID: () => "key" }, history: {
    replaceState() { throw new Error("denied"); },
  } });
  rememberYearReturn("1992-03-14", "year");
  expect(readYearReturn()).toBeUndefined();
});
