import { afterEach, describe, expect, test, vi } from "vitest";
import { reportPdfParams, exampleProduct, startPaidVk, takePaidReturn, hasPaidSent, markPaidLogin, paidParams, PAID_LOGIN_KEY, PAID_SENT_KEY, purchasePaidParams, rememberPaidLogin, rememberPaidSent, takePaidLogin } from "./paid-funnel";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const brokenStorage = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
  removeItem: () => {
    throw new Error("denied");
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("paid params", () => {
  test("names the product and the catalog price in rubles", () => {
    expect(paidParams("matrix")).toEqual({ product: "matrix", price: 390 });
    expect(paidParams("compat")).toEqual({ product: "compat", price: 390 });
    expect(paidParams("lila")).toEqual({ product: "lila", price: 490 });
    expect(paidParams("natal")).toEqual({ product: "natal", price: 490 });
    expect(paidParams("thread")).toEqual({ product: "thread", price: 490 });
  });

  test("uses the paid amount of a purchase, including kopecks", () => {
    expect(purchasePaidParams("matrix_report", 39_000)).toEqual({ product: "matrix", price: 390 });
    expect(purchasePaidParams("natal_report", 47_550)).toEqual({ product: "natal", price: 475.5 });
    expect(purchasePaidParams("thread_report", 49_000)).toEqual({ product: "thread", price: 490 });
    expect(purchasePaidParams("lila_session", 49_000)).toEqual({ product: "lila", price: 490 });
  });
});

describe("paid login mark", () => {
  const now = Date.parse("2026-12-09T12:00:00Z");

  test("returns the product once and then forgets it", () => {
    const storage = memoryStorage();
    markPaidLogin(storage, "compat", now);
    expect(takePaidLogin(storage, now)).toEqual({ product: "compat", price: 390 });
    expect(storage.getItem(PAID_LOGIN_KEY)).toBeNull();
    expect(takePaidLogin(storage, now)).toBeNull();
  });

  test("drops an expired, future, or foreign mark", () => {
    const storage = memoryStorage();
    markPaidLogin(storage, "matrix", now);
    expect(takePaidLogin(storage, now + 30 * 60 * 1000 + 1)).toBeNull();

    markPaidLogin(storage, "matrix", now);
    expect(takePaidLogin(storage, now - 61_000)).toBeNull();

    storage.setItem(PAID_LOGIN_KEY, JSON.stringify({ product: "tarot", price: 390, at: now }));
    expect(takePaidLogin(storage, now)).toBeNull();
    storage.setItem(PAID_LOGIN_KEY, "not-json");
    expect(takePaidLogin(storage, now)).toBeNull();
    expect(storage.getItem(PAID_LOGIN_KEY)).toBeNull();
  });

  test("survives a storage that refuses access", () => {
    expect(() => markPaidLogin(brokenStorage, "lila")).not.toThrow();
    expect(takePaidLogin(brokenStorage)).toBeNull();
  });

  test("writes the mark into the tab storage", () => {
    const storage = memoryStorage();
    vi.stubGlobal("sessionStorage", storage);
    rememberPaidLogin("natal");
    expect(takePaidLogin(storage)).toEqual({ product: "natal", price: 490 });
  });
});

describe("paid VK handoff", () => {
  test.each([
    ["matrix", "/matrica-sudby"],
    ["compat", "/matrica-sudby"],
    ["natal", "/natalnaya-karta"],
    ["thread", "/numerologiya/grafik-sudby"],
    ["lila", "/lila/igra"],
  ] as const)("attributes %s only after a matching handoff and once", (product, path) => {
    const storage = memoryStorage();
    markPaidLogin(storage, product, 100);
    expect(takePaidReturn(path, storage, 110)).toBeNull();
    expect(startPaidVk(path, storage, 120)).toEqual(paidParams(product));
    expect(takePaidReturn(path, storage, 130)).toEqual(paidParams(product));
    expect(takePaidReturn(path, storage, 140)).toBeNull();
  });

  test("discards wrong, stale and unavailable sessions", () => {
    const storage = memoryStorage();
    markPaidLogin(storage, "matrix", 1);
    expect(startPaidVk("/portret", storage, 2)).toBeNull();
    expect(startPaidVk("/matrica-sudby", storage, 3)).toBeNull();
    markPaidLogin(storage, "matrix", 4);
    startPaidVk("/matrica-sudby", storage, 5);
    expect(takePaidReturn("/portret", storage, 6)).toBeNull();
    markPaidLogin(storage, "matrix", 7);
    startPaidVk("/matrica-sudby", storage, 8);
    expect(takePaidReturn("/matrica-sudby", storage, 1800009)).toBeNull();
    expect(startPaidVk("/matrica-sudby", brokenStorage)).toBeNull();
    expect(startPaidVk("/matrica-sudby", null)).toBeNull();
    expect(takePaidReturn("/matrica-sudby", null)).toBeNull();
  });

  test("counts only public examples", () => {
    expect(exampleProduct("/matrica-sudby/primer")).toBe("matrix");
    expect(exampleProduct("/natalnaya-karta/primer")).toBe("natal");
    expect(exampleProduct("/numerologiya/grafik-sudby/primer")).toBe("thread");
    expect(exampleProduct("/lila/primer")).toBe("lila");
    expect(exampleProduct("/report/private")).toBeNull();
  });
});

describe("paid goal dedup", () => {
  test("remembers a sent payment and ignores it on the next read", () => {
    const storage = memoryStorage();
    const id = "bc146faf-3591-42d3-a282-48fcfa7748bc";
    expect(hasPaidSent(storage, id)).toBe(false);
    rememberPaidSent(storage, id);
    expect(hasPaidSent(storage, id)).toBe(true);
    rememberPaidSent(storage, id);
    expect(JSON.parse(storage.getItem(PAID_SENT_KEY) ?? "[]")).toEqual([id]);
  });

  test("drops a broken list and a storage that refuses access", () => {
    const storage = memoryStorage({ [PAID_SENT_KEY]: "{}" });
    expect(hasPaidSent(storage, "x")).toBe(false);
    expect(() => rememberPaidSent(brokenStorage, "x")).not.toThrow();
    expect(hasPaidSent(brokenStorage, "x")).toBe(false);
  });

  test("keeps only the latest ids", () => {
    const storage = memoryStorage();
    for (let index = 0; index < 55; index += 1) rememberPaidSent(storage, `id-${index}`);
    const ids = JSON.parse(storage.getItem(PAID_SENT_KEY) ?? "[]") as string[];
    expect(ids).toHaveLength(50);
    expect(ids[0]).toBe("id-5");
    expect(hasPaidSent(storage, "id-0")).toBe(false);
    expect(hasPaidSent(storage, "id-54")).toBe(true);
  });
});

test("guided VK login returns to the Lila pathname exactly once", () => {
  const storage = memoryStorage();
  markPaidLogin(storage, "lila");
  expect(startPaidVk("/lila/igra?mode=guided", storage)).toEqual(paidParams("lila"));
  expect(takePaidReturn("/lila/igra", storage)).toEqual(paidParams("lila"));
  expect(takePaidReturn("/lila/igra", storage)).toBeNull();
});

test("PDF clicks distinguish all products without purchase or personal data", () => {
  expect(reportPdfParams("matrix_report")).toEqual({ product: "matrix" });
  expect(reportPdfParams("natal_report")).toEqual({ product: "natal" });
  expect(reportPdfParams("thread_report")).toEqual({ product: "thread" });
  expect(reportPdfParams("lila_session")).toEqual({ product: "lila", kind: "lila" });
});
