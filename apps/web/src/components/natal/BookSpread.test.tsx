import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { natalChapterOutline } from "@oracle/core/natal-report";
import { BOOK_TOPICS } from "./bookTopics";
import { BookSpread } from "./BookSpread";
import { chapterForSun, firstPage } from "./firstPage";
import { sampleChart } from "./sample-chart.test-support";
import { NatalInvitation } from "./NatalSales";

test("personal page comes from the chapter, fictional sample is separate, no order or birth details", () => {
  const chart = sampleChart(true);
  const chapter = chapterForSun(chart);
  expect(chapter.id).toBe("work");
  const html = renderToStaticMarkup(<BookSpread chart={chart} chapter={chapter} house={10} source="solar" free={false} excerpts={["", "", "", "", "Демонстрационный абзац"]} />);
  expect(html).toContain("10-й дом начинается");
  expect(html).toContain("Попробуйте сегодня");
  const detail = chapter.houseDetails.find(d => d.house === 10)!;
  expect(firstPage(chapter, 10)?.portrait).toMatchObject({ body: detail.ruler, sign: detail.rulerSign });
  expect(html).toMatch(/По вашей карте рождения.*Из примера книги на вымышленных данных.*Демонстрационный абзац/s);
  expect(html).not.toMatch(/1990|Москва|type="email"|book=natal/);
  const demo = renderToStaticMarkup(<BookSpread chart={chart} chapter={chapter} source="solar" free={false} demo />);
  expect(demo).not.toContain("По вашей карте рождения");
});

test("all seven supported chapters have a distinct page, signs change the focus", () => {
  const outline = natalChapterOutline(sampleChart(true));
  const pages = outline.map(c => firstPage(c)).filter(Boolean);
  expect(pages).toHaveLength(7);
  expect(new Set(pages.map(p => p?.question)).size).toBe(7);
  const work = outline[4]!;
  expect(firstPage(work, 2)?.placement).toContain("2-й дом");
  const changed = { ...work, houseDetails: work.houseDetails.map(d => ({ ...d, cuspSign: d.cuspSign === "leo" ? "virgo" as const : "leo" as const })) };
  expect(firstPage(work)?.focus).not.toBe(firstPage(changed)?.focus);
});

test("a chart without time has no purchase invitation, owner has no price", () => {
  const render = (known: boolean, free: boolean) => renderToStaticMarkup(<NatalInvitation chart={sampleChart(known)} anchor="order" free={free} />);
  expect(render(false, false)).not.toMatch(/Заглянуть|490|href=/);
  expect(render(true, true)).not.toContain("490 ₽");
  expect(render(true, false)).toMatch(/490 ₽.*Заглянуть в мою книгу/);
});

test("each choice opens the matching natal chapter and only its own sample and recommendation", () => {
  const chart = sampleChart(true);
  const outline = natalChapterOutline(chart);
  const suggested = chapterForSun(chart);
  const excerpts = outline.map(c => `Демо из главы «${c.title}»`);
  expect(new Set(BOOK_TOPICS.map(item => item.chapter)).size).toBe(7);
  for (const topic of BOOK_TOPICS) {
    const chapter = outline.find(c => c.id === topic.chapter)!;
    const html = renderToStaticMarkup(
      <BookSpread chart={chart} chapter={suggested} house={10} selection={[topic.id, () => {}]}
        source="solar" free={false} excerpts={excerpts}>Связь с соляром</BookSpread>,
    );
    const page = firstPage(chapter, chapter.id === suggested.id ? 10 : null)!;
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/<button /g)).toHaveLength(7);
    expect(html).toContain("В книге все 9 глав");
    expect(html).toContain(page.placement);
    expect(html).toContain(page.question);
    expect(html).toContain(page.story);
    expect(html).toContain(page.practice);
    expect(html.match(/Демо из главы «[^»]+»/g)).toEqual([`Демо из главы «${chapter.title}»`]);
    expect(html.includes("Связь с соляром")).toBe(chapter.id === suggested.id);
  }
});
