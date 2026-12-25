import { LILA_CELLS } from "@oracle/content/lila";
import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { lilaCellImage, lilaCellPath, lilaParam, LILA_PATH } from "@/lib/lila-paths";
import { SITE_URL } from "@/lib/site";
import { LILA_CELL_SUMMARIES, LILA_EDITORIAL_UPDATED, LILA_HOME_DESCRIPTION, LILA_HOME_TITLE, lilaEditorialDescription, lilaEditorialTitle } from "./lila-seo";
import LilaCellPage, { generateMetadata, generateStaticParams } from "./kletki/[cell]/page";

describe("Public Lila editorial SEO", () => {
  test("the landing targets free online play and the guide without changing game routes", () => {
    expect(LILA_HOME_TITLE).toContain("Игра Лила онлайн бесплатно");
    expect(LILA_HOME_DESCRIPTION).toContain("без регистрации");
    expect(LILA_HOME_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  test("all 72 cells have unique, complete and indexable metadata", async () => {
    expect(Object.keys(LILA_CELL_SUMMARIES)).toHaveLength(72);
    expect(generateStaticParams()).toHaveLength(72);
    expect(new Set(Object.values(LILA_CELL_SUMMARIES)).size).toBe(72);
    expect(new Set(LILA_CELLS.map(lilaEditorialTitle)).size).toBe(72);
    expect(new Set(LILA_CELLS.map(lilaEditorialDescription)).size).toBe(72);
    for (const cell of LILA_CELLS) {
      const summary = LILA_CELL_SUMMARIES[cell.number];
      if (!summary) throw new Error(`Missing editorial summary for cell ${cell.number}: ${cell.name}`);
      expect(summary.endsWith(".")).toBe(true);
      const description = lilaEditorialDescription(cell);
      expect(description).toContain(summary);
      expect(description.length).toBeLessThanOrEqual(160);
      const metadata = await generateMetadata({ params: Promise.resolve({ cell: lilaParam(cell) }) });
      expect(metadata).toMatchObject({
        title: { absolute: lilaEditorialTitle(cell) },
        description,
        alternates: { canonical: lilaCellPath(cell) },
        robots: { index: true, follow: true },
        openGraph: { title: lilaEditorialTitle(cell), description, url: lilaCellPath(cell), images: [{ url: lilaCellImage(cell) }] },
      });
    }
  });

  test.each([1, 12, 54, 56, 68, 72])("cell %i renders the answer, breadcrumbs and original questions", async (number) => {
    const cell = LILA_CELLS.find((item) => item.number === number)!;
    const html = renderToStaticMarkup(await LilaCellPage({ params: Promise.resolve({ cell: lilaParam(cell) }) }));
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(`Клетка ${number} в игре Лила`);
    expect(html).toContain(LILA_CELL_SUMMARIES[number]);
    expect(html).toContain(`Значение клетки ${number} в Лиле`);
    expect(html).toContain("Вопросы для размышления");
    expect(html).toContain(`href="${LILA_PATH}#cells"`);
    expect(html).toContain('href="/lila/igra"');
    expect(html).toContain("BreadcrumbList");
    expect(html).toContain(`"dateModified":"${LILA_EDITORIAL_UPDATED}"`);
    expect(html).toContain(`"mainEntityOfPage":"${SITE_URL}${lilaCellPath(cell)}"`);
  });
});
