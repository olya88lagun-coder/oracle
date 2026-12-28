import { calculateLifeThread, personalMonthsOf } from "@oracle/core";
import { buildThreadReport } from "@oracle/content/thread-report";
import { numerologyText } from "@oracle/content/numerology";
import { describe, expect, test } from "vitest";
import { prepareReading } from "./thread-edition";
import { themes } from "./thread-themes";

const date = (iso: string) => iso.split("-").reverse().join(".");
function sample(birth: string, year: number) {
  const thread = calculateLifeThread(birth, new Date(Date.UTC(year, 11, 27)))!;
  const chapters = buildThreadReport(thread, numerologyText);
  const reading = prepareReading(thread, chapters);
  return { thread, chapters, reading, text: JSON.stringify(chapters.map(reading.entries)) };
}

describe("paid thread edition", () => {
  test("all nine years retain twelve linked months, seven future readings and personal questions", () => {
    const values = new Set<number>();
    for (let year = 2026; year < 2035; year++) {
      const { thread, chapters, reading, text } = sample("1992-02-29", year);
      expect(reading.updated).toBe(true);
      const current = reading.book!.year;
      values.add(current.value);
      const months = reading.entries(chapters[0]!).slice(reading.monthStart);
      expect(months.map(m => m.heading?.split(" · ")[0])).toEqual(
        personalMonthsOf(thread.birth, current).map(m => date(m.start) + " — " + date(m.end))
      );
      expect(new Set(months.map(m => m.paragraphs[0])).size).toBe(12);
      expect(reading.entries(chapters[1]!)).toHaveLength(7);
      expect(text).toContain("Деньги и ценность работы");
      expect(text).not.toMatch(/undefined|NaN|бесплатный расчёт уже показывает|Число месяца снова/);
    }
    expect(values.size).toBe(9);
  });

  test("explains overlapping cycles and distinguishes the previous year with the same number", () => {
    const { text } = sample("1990-11-26", 2026);
    expect(text).toContain("26.11.2017 — 25.11.2018");
    expect(text).toContain("26.11.2033 — 25.11.2034");
    expect(text).toContain("передаёте обязанности");
    expect(text).toContain("8 + 1 → 9");
    expect(text).not.toContain("2025-го");
  });

  test("preserves custom advice and does not silently switch years", () => {
    const { thread, chapters } = sample("1990-01-31", 2026);
    const edited = chapters.map(ch => ch.id === "rules" ? { ...ch, blocks: [{ paragraphs: ["Сохранённое дополнение"] }] } : ch);
    const old = prepareReading(thread, edited);
    expect(old.updated).toBe(false);
    expect(old.entries(edited.at(-1)!)[0]?.paragraphs).toEqual(["Сохранённое дополнение"]);
    expect(prepareReading(sample("1990-01-31", 2027).thread, chapters).updated).toBe(false);
  });

  test("works without a previous cycle and after the fourth period begins", () => {
    for (const birth of ["2026-01-31", "1900-01-01"]) {
      const { reading, text } = sample(birth, 2026);
      expect(reading.updated).toBe(true);
      expect(text).not.toMatch(/undefined|NaN/);
    }
  });
});

describe("editorial quality", () => {
  test("all nine years have five substantial areas, with distinct practical advice", () => {
    for (const theme of Object.values(themes)) {
      expect(theme.areas).toHaveLength(5);
      for (const area of theme.areas) {
        expect(area.paragraphs.length).toBeGreaterThanOrEqual(3);
        expect(area.paragraphs.join(" ").split(/\s+/).length).toBeGreaterThanOrEqual(70);
        expect(new Set(area.paragraphs).size).toBe(area.paragraphs.length);
      }
      expect(theme.steps).toHaveLength(3);
    }
  });

  test("the published edition has no duplicated paragraphs across eighteen profiles", () => {
    const births = [
      "1990-07-15", "1988-02-29", "1992-12-31", "1990-12-27",
      "1991-12-28", "1950-01-31", "1900-01-01", "2005-12-27",
      "2026-12-27", ...Array.from({ length: 9 }, (_, i) => `1990-01-0${i + 1}`),
    ];
    for (const birth of births) {
      const { chapters, reading } = sample(birth, 2026);
      expect(reading.updated).toBe(true);
      const entries = chapters.flatMap(ch => reading.entries(ch));
      const paragraphs = entries.flatMap(b => b.paragraphs);
      expect(new Set(paragraphs).size, birth).toBe(paragraphs.length);
      expect(paragraphs.every(p => p.trim().length > 0), birth).toBe(true);
      expect(reading.entries(chapters[0]!).length - reading.monthStart, birth).toBe(12);
    }
  });
});

describe("editorial grammar", () => {
  test("declines first-period duration and avoids nested question punctuation in all nine paths", () => {
    const periods = new Set<number>();
    for (let i = 1; i <= 9; i++) {
      const { thread, text } = sample(`1990-01-0${i}`, 2026);
      const length = 36 - thread.lifePath;
      periods.add(length);
      const expected = length === 31 ? "год" : length >= 32 && length <= 34 ? "года" : "лет";
      expect(text).toContain(`= ${length} ${expected}.`);
      expect(text).not.toMatch(/\?»\?/);
    }
    expect(periods.size).toBe(9);
    const { text } = sample("1990-07-15", 2026);
    expect(text).toContain("31 год.");
    expect(text).toContain("Вернитесь к вопросу:");
  });
});
