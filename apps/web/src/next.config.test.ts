import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";
import nextConfig from "../next.config";

const require = createRequire(import.meta.url);
const { getPathMatch } = require("next/dist/shared/lib/router/utils/path-match") as {
  getPathMatch: (path: string) => (pathname: string) => false | Record<string, string>;
};

describe("response headers", () => {
  test("per-date lunar pages send X-Robots-Tag noindex, follow; month pages do not match that rule", async () => {
    const rules = await nextConfig.headers?.();
    const rule = rules?.find((item) => item.headers?.some((header) => header.key === "X-Robots-Tag"));
    expect(rule).toEqual({
      source: "/lunnyy-kalendar/:date(\\d{1,2}-[a-z]+-\\d{4})",
      headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
    });
    const match = getPathMatch(rule!.source);
    for (const path of ["/lunnyy-kalendar/24-noyabrya-2026", "/lunnyy-kalendar/1-maya-2027", "/lunnyy-kalendar/12-dekabrya-2026"]) {
      expect(match(path), path).not.toBe(false);
    }
    for (const path of ["/lunnyy-kalendar/noyabr-2026", "/lunnyy-kalendar/dekabr-2026", "/lunnyy-kalendar", "/luna-segodnya"]) {
      expect(match(path), path).toBe(false);
    }
  });
});


test("redirects the legacy thread PDF to the generated example", async () => {
  const rules = await nextConfig.redirects?.();
  expect(rules).toContainEqual({ source: "/examples/thread.pdf", destination: "/numerologiya/grafik-sudby/primer/pdf", permanent: true });
});
