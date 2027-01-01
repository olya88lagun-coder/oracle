import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { adParams, canLoadCounter, checkoutParams, CONSENT_KEY, GOALS, hitUrl, reachGoal, reachGoalThenNavigate, readChoice, sanitizePath, sanitizeReferrer, saveChoice } from "./analytics";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

const brokenStorage = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("cookie choice", () => {
  test("reads only known values", () => {
    expect(readChoice(memoryStorage({ [CONSENT_KEY]: "all" }))).toBe("all");
    expect(readChoice(memoryStorage({ [CONSENT_KEY]: "necessary" }))).toBe("necessary");
    expect(readChoice(memoryStorage({ [CONSENT_KEY]: "yes" }))).toBeNull();
    expect(readChoice(memoryStorage())).toBeNull();
  });

  test("survives a storage that refuses access", () => {
    expect(readChoice(brokenStorage)).toBeNull();
    expect(() => saveChoice(brokenStorage, "all")).not.toThrow();
  });

  test("saves the choice under the consent key", () => {
    const storage = memoryStorage();

    saveChoice(storage, "necessary");

    expect(storage.getItem(CONSENT_KEY)).toBe("necessary");
  });
});

describe("sanitizePath", () => {
  test.each([
    "/portret/razbor/bc146faf-3591-42d3-a282-48fcfa7748bc",
    "/lila/igra/oplata/bc146faf-3591-42d3-a282-48fcfa7748bc",
    "/portret/lila/BC146FAF-3591-42D3-A282-48FCFA7748BC",
  ])("redacts the private UUID segment in %s", (path) => {
    expect(sanitizePath(path)).toBe(path.slice(0, path.lastIndexOf("/") + 1) + ":id");
  });

  test("redacts encoded UUIDs and middle segments, keeping public slugs and trailing slash", () => {
    expect(sanitizePath("/portret/razbor/%62c146faf-3591-42d3-a282-48fcfa7748bc/pdf/?email=private#x")).toBe("/portret/razbor/:id/pdf/");
    expect(sanitizePath("/natalnaya-karta/solnce-v-ovne")).toBe("/natalnaya-karta/solnce-v-ovne");
    expect(sanitizePath("/lila/kletki/12")).toBe("/lila/kletki/12");
    expect(sanitizePath("/broken/%ZZ")).toBe("/broken/%ZZ");
  });

  test("redacts private IDs in hits and internal referrers while preserving safe campaign tags", () => {
    const path = "/portret/razbor/bc146faf-3591-42d3-a282-48fcfa7748bc";
    expect(hitUrl("https://oracle.test", path, "?utm_source=yandex&email=private")).toBe("https://oracle.test/portret/razbor/:id?utm_source=yandex");
    expect(sanitizeReferrer(`https://oracle.test${path}?email=private`, "https://oracle.test")).toBe("https://oracle.test/portret/razbor/:id");
  });

  test("drops the query and the hash", () => {
    expect(sanitizePath("/portret?from=login#date")).toBe("/portret");
    expect(sanitizePath("")).toBe("/");
  });
});

describe("ad parameters", () => {
  test("keeps only the Direct and UTM tags", () => {
    expect(adParams("?yclid=123456&utm_source=yandex&utm_campaign=matrix-test&from=login&next=%2Fportret")).toBe("?yclid=123456&utm_source=yandex&utm_campaign=matrix-test");
  });

  test("keeps the VK Ads click id, but only as hex digits and dashes", () => {
    const id = "250423487-1794283804-339353313-0-" + "d119f78280a79a09".repeat(6);
    expect(adParams(`?rb_clickid=${id}&from=vk`)).toBe(`?rb_clickid=${id}`);
    expect(adParams("?rb_clickid=a%40b.ru")).toBe("");
  });

  test("keeps readable Cyrillic and spaces in a tag", () => {
    expect(adParams("?utm_term=%D0%BC%D0%B0%D1%82%D1%80%D0%B8%D1%86%D0%B0+%D1%81%D1%83%D0%B4%D1%8C%D0%B1%D1%8B")).toBe("?utm_term=%D0%BC%D0%B0%D1%82%D1%80%D0%B8%D1%86%D0%B0+%D1%81%D1%83%D0%B4%D1%8C%D0%B1%D1%8B");
  });

  test("drops a tag whose value could carry personal data", () => {
    expect(adParams("?utm_source=a%40b.ru")).toBe("");
    expect(adParams("?utm_term=" + "x".repeat(101))).toBe("");
    expect(adParams("?utm_content=1988-11-18%2F%3Fq")).toBe("");
  });

  test("is empty without tags or without a query", () => {
    expect(adParams("")).toBe("");
    expect(adParams("?birthDate=1988-11-18")).toBe("");
  });

  test("the hit address is the path plus the tags and nothing else", () => {
    expect(hitUrl("https://oracle.test", "/matrica-sudby", "?yclid=99&birthDate=1988-11-18")).toBe("https://oracle.test/matrica-sudby?yclid=99");
    expect(hitUrl("https://oracle.test", "/portret", "?from=login")).toBe("https://oracle.test/portret");
  });
});

describe("sanitizeReferrer", () => {
  test("keeps our own path without the query and only the origin of other sites", () => {
    expect(sanitizeReferrer("https://oracle.test/portret?from=login", "https://oracle.test")).toBe("https://oracle.test/portret");
    expect(sanitizeReferrer("https://yandex.ru/search/?text=матрица", "https://oracle.test")).toBe("https://yandex.ru");
  });

  test("is empty for no or broken referrers", () => {
    expect(sanitizeReferrer("", "https://oracle.test")).toBeUndefined();
    expect(sanitizeReferrer("not a url", "https://oracle.test")).toBeUndefined();
  });
});

describe("reachGoal", () => {
  test("sends the goal to the loaded counter", () => {
    const ym = vi.fn();
    vi.stubGlobal("window", { ym });

    reachGoal("login", undefined, 123);

    expect(ym).toHaveBeenCalledWith(123, "reachGoal", "login", undefined);
  });

  test("does nothing without a counter id or before Metrika is loaded", () => {
    const ym = vi.fn();
    vi.stubGlobal("window", { ym });

    reachGoal("login", undefined, null);
    vi.stubGlobal("window", {});
    reachGoal("birth_date_saved", undefined, 123);

    expect(ym).not.toHaveBeenCalled();
  });

  test("reports whether the counter accepted the goal", () => {
    vi.stubGlobal("window", { ym: vi.fn() });
    expect(reachGoal("login", undefined, 123)).toBe(true);
    vi.stubGlobal("window", {});
    expect(reachGoal("login", undefined, 123)).toBe(false);
    expect(reachGoal("login", undefined, null)).toBe(false);
  });

  test("the funnel goals of plans 1, 2a, 3a and 3b", () => {
    expect(GOALS).toEqual(["login", "birth_date_saved", "matrix_calculated", "matrix_save_click", "matrix_share", "arcana_to_calculator", "report_offer_view", "report_offer_click", "report_sticky_click", "report_paid", "report_opened", "report_pdf_download", "lila_start", "lila_finish", "lila_save", "lila_offer_click", "lila_paid", "compat_calculated", "compat_share", "compat_pdf", "compat_offer_view", "compat_offer_click", "compat_sticky_click", "taro_draw", "taro_share", "lila_offer_view", "lila_login_click", "vk_login_start", "checkout_redirect", "checkout_error", "natal_calculated", "natal_save_click", "natal_share", "natal_to_calculator", "natal_offer_view", "natal_offer_click", "natal_paid", "natal_report_opened", "taro_spread", "taro_to_practice", "year_arcana_calculated", "year_arcana_save", "year_arcana_share", "year_arcana_offer_view", "year_arcana_offer_click", "year_arcana_to_matrix", "year_arcana_love_matrix", "year_arcana_money_matrix", "year_arcana_task_matrix", "year_arcana_vk", "year_arcana_reading_view", "year_arcana_love_open", "year_arcana_money_open", "year_arcana_task_open", "year_arcana_bridge_view", "year_arcana_matrix_open", "year_arcana_pdf_click", "numerology_calculated", "numerology_card_view", "numerology_card_click", "numerology_to_matrix", "personal_year_calculated", "personal_year_to_arkan", "pythagoras_calculated", "pythagoras_to_matrix", "pythagoras_compat_calculated", "pythagoras_matrix_view", "pythagoras_compat_view", "pythagoras_to_compat", "thread_calculated", "thread_poster", "thread_offer_view", "thread_offer_click", "thread_paid", "thread_report_opened", "moon_to_natal", "home_practice_click", "home_matrix_start", "home_year_click", "home_daily_click", "paid_vk_redirect", "paid_login_return", "paid_example_open", "checkout_form_start", "checkout_email_error", "checkout_submit", "paid_date_error", "lila_guided_select", "lila_cta_view", "year_book_view", "year_book_preview", "year_book_offer_view", "year_book_offer_click", "year_book_paid", "year_book_opened"]);
  });
});

describe("checkoutParams", () => {
  test("carries the product, the catalog price and, for errors, a code", () => {
    expect(checkoutParams("lila")).toEqual({ product: "lila", price: 490 });
    expect(checkoutParams("matrix", "rate_limited")).toEqual({ product: "matrix", price: 390, error: "rate_limited" });
  });
});

describe("canLoadCounter", () => {
  test("loads only on the production origin over HTTPS", () => {
    expect(canLoadCounter({ protocol: "https:", origin: "https://oracle.test" })).toBe(true);
    expect(canLoadCounter({ protocol: "http:", origin: "https://oracle.test" })).toBe(false);
    expect(canLoadCounter({ protocol: "https:", origin: "https://localhost:3000" })).toBe(false);
    expect(canLoadCounter({ protocol: "https:", origin: "https://oracle.test" }, "https://oracle.test", null)).toBe(false);
  });
});

describe("reachGoalThenNavigate", () => {
  test("a broken counter does not block sign-in or checkout", () => {
    vi.stubGlobal("window", { ym: () => { throw new Error("blocked"); } });
    expect(reachGoal("checkout_submit", checkoutParams("matrix"), 123)).toBe(false);
    const navigate = vi.fn();
    reachGoalThenNavigate("paid_vk_redirect", checkoutParams("natal"), "/vk", navigate, 123);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/vk");
  });

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("navigates at once when there is no counter", () => {
    vi.stubGlobal("window", {});
    const navigate = vi.fn();
    reachGoalThenNavigate("checkout_redirect", { product: "lila" }, "/pay", navigate, 123);
    expect(navigate).toHaveBeenCalledWith("/pay");
  });

  test("waits for the counter's callback and navigates exactly once", () => {
    const ym = vi.fn();
    vi.stubGlobal("window", { ym });
    const navigate = vi.fn();

    reachGoalThenNavigate("checkout_redirect", { product: "matrix" }, "/pay", navigate, 123);
    expect(navigate).not.toHaveBeenCalled();
    ym.mock.calls[0]![4]();
    vi.advanceTimersByTime(1000);

    expect(ym).toHaveBeenCalledWith(123, "reachGoal", "checkout_redirect", { product: "matrix" }, expect.any(Function));
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  test("navigates after the fallback delay when the counter never answers", () => {
    vi.stubGlobal("window", { ym: vi.fn() });
    const navigate = vi.fn();
    reachGoalThenNavigate("checkout_redirect", { product: "lila" }, "/pay", navigate, 123);
    vi.advanceTimersByTime(300);
    expect(navigate).toHaveBeenCalledTimes(1);
  });
});
