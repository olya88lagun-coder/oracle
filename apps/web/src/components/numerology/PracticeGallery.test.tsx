import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { PracticeGallery } from "./PracticeGallery";

test("six free practices, with no date in destinations", () => {
  const html = renderToStaticMarkup(<PracticeGallery iso="1990-03-07" pairHref="/pair" threadHref="/thread" />);
  expect(html.match(/class="practice-tile"/g)).toHaveLength(6);
  expect(html).toContain("07.03.1990");
  expect(html).not.toContain("1990-03-07");
  for (const path of ["/pair", "/thread", "/numerologiya/chasy", "/numerologiya/kvadrat-pifagora", "/numerologiya/lichnyy-god-2027", "/matrica-sudby"]) {
    expect(html).toContain(`href="${path}"`);
  }
});

test("draft practices stay unpublished", () => {
  const html = renderToStaticMarkup(<PracticeGallery />);
  expect(html.match(/class="practice-tile"/g)).toHaveLength(4);
  expect(html).not.toContain("Совместимость пары");
  expect(html).not.toContain("Нить судьбы");
});
