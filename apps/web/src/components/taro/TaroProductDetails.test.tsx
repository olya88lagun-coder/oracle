import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { TARO_SPREADS } from "@/lib/taro-spreads";
import { TARO_PRODUCT_DETAILS, taroPracticeHref } from "@/lib/taro-product";
import { TaroProductDetails } from "./TaroProductDetails";

describe("Taro product continuation", () => {
  test("all twelve spread destinations have truthful optional paid-product details", () => {
    expect(TARO_SPREADS).toHaveLength(12);
    for (const spread of TARO_SPREADS) {
      const detail = TARO_PRODUCT_DETAILS[spread.next.href];
      expect(detail).toBeDefined();
      expect(detail?.description).toMatch(/платн/);
      const markup = renderToStaticMarkup(<TaroProductDetails href={spread.next.href} from={spread.slug} />);
      expect(markup).toContain(detail?.description);
      if (detail?.example) expect(markup).toContain(`href="${detail.example.href}"`);
      else expect(markup).not.toContain("<a ");
    }
  });
  test("preserves free routes and links directly to the natal form", () => {
    expect(taroPracticeHref("/natalnaya-karta")).toBe("/natalnaya-karta#natal-form");
    for (const path of ["/matrica-sudby", "/sovmestimost", "/lila", "/arkan-2027"]) {
      expect(taroPracticeHref(path)).toBe(path);
    }
  });
  test("unknown destinations do not show a misleading offer", () => {
    expect(renderToStaticMarkup(<TaroProductDetails href="/unknown" from="test" />)).toBe("");
  });
});
