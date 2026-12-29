import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LilaGuideSummary } from "./LilaGuideSummary";

describe("LilaGuideSummary", () => {
  const html = renderToStaticMarkup(<LilaGuideSummary />);

  test("distinguishes the free game from the paid guide without promising predictions", () => {
    expect(html).toContain("Бесплатно доступны все 72 клетки");
    expect(html).toContain("комментарии ИИ");
    expect(html).toContain("четырёх глав");
    expect(html).toContain("шагом на неделю");
  });

  test("links to the public example without leaving the intention form", () => {
    expect(html).toContain('href="/lila/primer"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).not.toContain("<button");
  });
});
