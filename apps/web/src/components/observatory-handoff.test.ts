import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { takeHomeHandoff, writeHomeHandoff } from "./observatory-handoff";

describe("observatory handoff", () => {
  let records: Map<string, string>;
  beforeEach(() => {
    records = new Map();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => records.get(key) ?? null,
      setItem: (key: string, value: string) => records.set(key, value),
      removeItem: (key: string) => records.delete(key),
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  test("a single square pre-fills only the first date of the pair, once", () => {
    const input = { a: "1990-03-07" };
    expect(writeHomeHandoff("squarePair", input)).toBe(true);
    expect(takeHomeHandoff("compat")).toBeNull();
    expect(takeHomeHandoff("squarePair")).toEqual(input);
    expect(takeHomeHandoff("squarePair")).toBeNull();
  });

  test("the gallery only supplies the selected calculator once", () => {
    for (const key of ["personalYear", "thread", "square", "squarePair"] as const) {
      const value = { a: "1990-03-07" };
      expect(writeHomeHandoff(key, value)).toBe(true);
      expect(takeHomeHandoff("compat")).toBeNull();
      expect(takeHomeHandoff(key)).toEqual(value);
      expect(takeHomeHandoff(key)).toBeNull();
    }
  });

  test("passes both dates in the tab only, and consumes them once", () => {
    const input = { a: "1990-05-12", b: "1989-04-06" };
    expect(writeHomeHandoff("compat", input)).toBe(true);
    expect(takeHomeHandoff("spread")).toBeNull();
    expect(takeHomeHandoff("compat")).toEqual(input);
    expect(takeHomeHandoff("compat")).toBeNull();
    expect(records.size).toBe(0);
  });

  test("drops expired input instead of replaying it", () => {
    vi.useFakeTimers();
    vi.setSystemTime(100000);
    writeHomeHandoff("spread", { question: "Что важно?" });
    vi.setSystemTime(100000 + 5 * 60 * 1000 + 1);
    expect(takeHomeHandoff("spread")).toBeNull();
    expect(records.size).toBe(0);
  });

  test("returns a failure without another storage mechanism when disabled", () => {
    vi.stubGlobal("sessionStorage", { setItem: () => { throw new Error("disabled"); } });
    expect(writeHomeHandoff("spread", { question: "Что важно?" })).toBe(false);
    expect(takeHomeHandoff("spread")).toBeNull();
  });
});

