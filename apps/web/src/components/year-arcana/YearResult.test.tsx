import { arcanumByNumber } from "@oracle/content";
import { calculateYearArcana } from "@oracle/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { yearPrompts } from "@/lib/year-prompts";
import { offerSolarDate, takeSolarDate } from "./solarTransfer";
import { YearResult } from "./YearResult";

test("all 22 cards have a unique introduction and a follow-up question", () => {
  const cards = Array.from({ length: 22 }, (_, index) => yearPrompts[index + 1]);
  for (const index of [0, 1] as const) {
    const lines = cards.map(card => card?.[index]?.trim());
    expect(lines.every(Boolean)).toBe(true);
    expect(new Set(lines).size).toBe(22);
  }
});

test("the free reading and personal matrix precede the paid offer", () => {
  const iso = "1992-03-14";
  const result = calculateYearArcana(iso, new Date("2026-12-25"))!;
  const html = renderToStaticMarkup(<YearResult iso={iso} day={14} month={3}
    result={result} arcanum={arcanumByNumber(result.arcanum)} />);
  expect(html).toContain(yearPrompts[result.arcanum]![0]);
  expect(html).toMatch(/year-prompt.*Отношения.*Деньги и работа.*Самореализация.*Открыть Матрицу бесплатно.*Три практических совета.*Полный разбор Матрицы/s);
  for (const topic of ["love", "money", "task"]) expect(html).toContain(`id="year-link-${topic}"`);
  expect(html.match(/href="\/matrica-sudby"/g)).toHaveLength(5);
  expect(html).toMatch(/year-prompt.*id="year-link-year".*Моя Матрица — бесплатно.*year-share-card.*year-topics/s);
  expect(html.match(/id="year-link-year"/g)).toHaveLength(1);
  expect(html).toContain("Листать фрагменты бесплатно");
  expect(html).toContain(`Центр · ${result.center} · ${arcanumByNumber(result.center).name}`);
  expect(html).toContain('href="/examples/matrix.pdf"');
  expect(html).toContain('id="year-link-offer"');
  expect(html).toMatch(/Три практических совета.*Рассчитать соляр бесплатно.*Полный разбор Матрицы/s);
  expect(html.match(/href="\/natalnaya-karta\/solyar"/g)).toHaveLength(1);
  expect(html).not.toContain(iso);
});

test("solar date is one-shot, replaced by the latest action and expires even in a suspended tab", () => {
  vi.useFakeTimers();
  try {
    offerSolarDate("1990-03-07");
    offerSolarDate("2000-05-01");
    expect(takeSolarDate()).toBe("2000-05-01");
    expect(takeSolarDate()).toBeUndefined();
    offerSolarDate("1990-03-07");
    vi.setSystemTime(Date.now() + 61_000);
    expect(takeSolarDate()).toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});
