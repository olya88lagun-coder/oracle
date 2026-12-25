import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";

// Платная часть страницы зависит от флагов продажи; здесь они выключены
const sales = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/server/payments-deps", () => ({ salesEnabled: () => sales.enabled }));

const { default: LilaPage } = await import("./page");

describe("/lila", () => {
  const html = renderToStaticMarkup(<LilaPage />);

  test("the first screen offers the trial roll next to «Играть бесплатно» and keeps the explanation as a link", () => {
    const hero = /<div class="lila-hero">[\s\S]*?<\/div>/.exec(html)?.[0] ?? "";
    expect(hero).toContain('href="/lila/igra"');
    expect(hero).toContain('Играть бесплатно');
    expect(hero).toMatch(/href="#try"[^>]*>\s*Попробовать бросок/);
    expect(hero).toMatch(/href="#how">Как это устроено/);
  });

  test("the targets of those links exist", () => {
    expect(html).toContain('id="try"');
    expect(html).toContain('id="how"');
    expect(html).toContain("стреле с клетки 54");
    expect(html).toContain('href="/blog/kak-igrat-v-lilu-onlain"');
    expect(html.match(/<h1/g)).toHaveLength(1);
    const heading = /<h1[^>]*>(.*?)<\/h1>/.exec(html)?.[1]?.replace(/<[^>]+>/g, "");
    expect(heading).toBe("Игра Лила онлайн — путь по 72 клеткам");
    expect(html.match(/href="\/lila\/kletki\//g)).toHaveLength(72);
    expect(html).toContain('id="field"');
    expect(html).toContain('id="lila-faq"');
    expect(html).not.toContain('id="modes-title"');
    expect(html).not.toContain('href="/lila/primer"');
  });

  test("shows the field before paid modes, keeps the full comparison and sample PDF available when sales are enabled", () => {
    sales.enabled = true;
    try {
      const paidHtml = renderToStaticMarkup(<LilaPage />);
      expect(paidHtml.indexOf('id="field"')).toBeLessThan(paidHtml.indexOf('id="modes-title"'));
      expect(paidHtml).toContain('class="lila-home-details lila-home-comparison"');
      expect(paidHtml).toContain('class="lila-modes-table"');
      expect(paidHtml).toContain('href="/lila/primer"');
      expect(paidHtml).toContain('href="/lila/igra?mode=guided"');
      expect(paidHtml).toContain('id="guide-demo"');
      expect(paidHtml).toContain('href="/examples/lila.pdf"');
      expect(paidHtml).toContain("Намерение и путь");
      expect(paidHtml.match(/href="\/lila\/kletki\//g)).toHaveLength(72);
      expect(paidHtml).toContain('id="closing-title"');
    } finally {
      sales.enabled = false;
    }
  });
});
