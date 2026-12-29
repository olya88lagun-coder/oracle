import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { MatrixBookEntry } from "./MatrixBookEntry";

test.each(["guest", "buy", "save_first"] as const)("offers the same non-payment link for %s", (kind) => {
  const html = renderToStaticMarkup(<MatrixBookEntry kind={kind} />);
  expect(html).toContain("390 ₽ разово");
  expect(html).toContain("семь глав");
  expect(html).toContain('href="#report-offer-title"');
  expect(html).not.toContain("/login");
  expect(html).not.toContain("<form");
});

test("the owner sees only the free price, and existing books or disabled sales do not get an upsell", () => {
  const html = renderToStaticMarkup(<MatrixBookEntry kind="buy" free />);
  expect(html).toContain("Бесплатно для вас");
  expect(html).not.toContain("390 ₽");
  expect(renderToStaticMarkup(<MatrixBookEntry kind="open" />)).toBe("");
  expect(renderToStaticMarkup(<MatrixBookEntry kind="hidden" />)).toBe("");
});
