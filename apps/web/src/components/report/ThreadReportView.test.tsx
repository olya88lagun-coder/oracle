import { buildThreadReport } from "@oracle/content/thread-report";
import { numerologyText } from "@oracle/content/numerology";
import { calculateLifeThread, THREAD_CHAPTER_IDS, THREAD_CHAPTER_TITLES } from "@oracle/core";
import type { StoredThreadChapter } from "@oracle/db";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ThreadReportView } from "./ThreadReportView";

const chapters: StoredThreadChapter[] = THREAD_CHAPTER_IDS.map((id) => ({
  id,
  source: "fallback",
  blocks: [{ heading: id === "years" ? "2027 · год 6 · забота" : undefined, paragraphs: [`Текст главы ${id}.`] }],
}));
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("ThreadReportView", () => {
  const html = renderToStaticMarkup(<ThreadReportView chapters={chapters} birthDate="1990-07-15" />);

  test("one h1, six chapter titles as h2, block heading as h3", () => {
    expect(count(html, /<h1[ >]/g)).toBe(1);
    expect(html).toContain("Разбор нити");
    for (const id of THREAD_CHAPTER_IDS) expect(html).toContain(THREAD_CHAPTER_TITLES[id]);
    expect(count(html, /<h2[ >]/g)).toBeGreaterThanOrEqual(6);
    expect(html).toMatch(/<h3[^>]*>2027 · год 6 · забота<\/h3>/);
  });

  test("table of contents links to each chapter anchor", () => {
    for (const id of THREAD_CHAPTER_IDS) {
      expect(html).toContain(`href="#thread-chapter-${id}"`);
      expect(html).toContain(`id="thread-chapter-${id}"`);
    }
  });

  test("a bought report links to its PDF, the example links to the generated sample route", () => {
    expect(renderToStaticMarkup(<ThreadReportView chapters={chapters} birthDate="1990-07-15" purchaseId="abc" />)).toContain('href="/api/reports/abc/pdf"');
    expect(html).toContain('href="/numerologiya/grafik-sudby/primer/pdf"');
  });

  test("shows the thread picture", () => {
    expect(html).toContain("thread-chart");
  });

  test("no evaluating words", () => {
    for (const word of ["плох", "спад", "приговор"]) expect(html).not.toContain(word);
  });

  test("an empty chapter list renders only the heading and does not crash", () => {
    const empty = renderToStaticMarkup(<ThreadReportView chapters={[]} birthDate="1990-07-15" />);
    expect(count(empty, /<h1[ >]/g)).toBe(1);
    expect(empty).not.toContain("<h3");
  });

  test("a broken date skips the picture", () => {
    const bad = renderToStaticMarkup(<ThreadReportView chapters={chapters} birthDate="nope" />);
    expect(bad).not.toContain("thread-chart");
  });

  test("the chart's current year follows `today`, not the real clock", () => {
    const label = (today: Date) => renderToStaticMarkup(<ThreadReportView chapters={chapters} birthDate="1990-07-15" today={today} />).match(/Вы здесь · год (\d)/)?.[1];
    // личный год 15.07.1990: 2026 → 5, 2027 → 6; разбор куплен в 2026, смотреть его можно позже
    expect(label(new Date("2026-11-18T12:00:00Z"))).toBe("5");
    expect(label(new Date("2027-11-18T12:00:00Z"))).toBe("6");
  });
});

describe("personal calendar", () => {
  const today = new Date("2026-11-18T12:00:00Z");
  const render = (birthDate: string, date = today) => {
    const report = buildThreadReport(calculateLifeThread(birthDate, today)!, numerologyText);
    return renderToStaticMarkup(<ThreadReportView chapters={report} birthDate={birthDate} today={date} />);
  };

  test("the cover changes with the personal year on the birthday", () => {
    const before = render("1990-07-15", new Date("2027-07-14T12:00:00Z"));
    const after = render("1990-07-15", new Date("2027-07-15T12:00:00Z"));
    expect(before).toContain('/thread-book/covers/year-5.jpg');
    expect(after).toContain('/thread-book/covers/year-6.jpg');
  });

  test("links the twelve dates to their texts and back", () => {
    const html = render("1990-07-15");
    expect(html).toContain("15.07 — 14.08");
    expect(html).toContain("Личный год 5 · перемены");
    expect(count(html, /href="#thread-calendar"/g)).toBe(12);
    for (let i = 1; i <= 12; i++) {
      expect(html).toContain(`href="#thread-month-${i}"`);
      expect(html).toContain(`id="thread-month-${i}"`);
    }
  });

  test("shows four periods, six chapter scenes and the earlier cycle", () => {
    const html = render("1990-07-15");
    for (const id of THREAD_CHAPTER_IDS) expect(html).toContain(`/thread-book/${id}.jpg`);
    expect(html).toContain("IV · Мудрость");
    expect(html).toContain("15.07.2018 — 14.07.2019");
    expect(html).toContain("Вспомните конкретную мелочь");
  });

  test("explains periods once without changing saved readings", () => {
    const sentence = "Период считается по дате рождения.";
    const blocks = [1, 2, 3, 4].map((i) => ({ heading: String(i), paragraphs: [`Совет ${i}. ${sentence}`] }));
    const html = renderToStaticMarkup(<ThreadReportView chapters={[{ id: "periods", source: "fallback", blocks }]} birthDate="1990-07-15" />);
    expect(count(html, /Период считается по дате рождения/g)).toBe(1);
    expect(html).toContain("Совет 4.");
    expect(blocks[3]?.paragraphs[0]).toContain(sentence);
  });

  test("keeps stored advice and removes repeated definitions from older editions", () => {
    const old = chapters.map((ch) => ch.id === "years" ? {
      ...ch, blocks: [{ heading: "2027 · год 6 · забота", paragraphs: ["Сохранённый совет. Личный год считается от дня рождения и идёт до следующего."] }],
    } : ch);
    const html = renderToStaticMarkup(<ThreadReportView chapters={old} birthDate="1990-07-15" today={today} />);
    expect(html).toContain("Сохранённый совет.");
    expect(html).not.toContain("Личный год считается от дня рождения");
    expect(old.find((ch) => ch.id === "years")?.blocks[0]?.paragraphs[0]).toContain("Личный год считается");
  });

  test("uses the calculated start for leap birthdays", () => {
    expect(render("1992-02-29")).toContain("01.03 — 31.03");
  });

  test("does not attach a different year's calendar to stored chapters", () => {
    expect(render("1990-07-15", new Date("2027-11-18T12:00:00Z"))).not.toContain('id="thread-calendar"');
  });
});
