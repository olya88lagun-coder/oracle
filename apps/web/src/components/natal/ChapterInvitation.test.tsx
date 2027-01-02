import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { DEMO_NATAL_AI_CHAPTERS } from "@/server/natal-demo-ai";
import { BookSpread } from "./BookSpread";
import { ChapterInvitation } from "./ChapterInvitation";
import { firstPage } from "./firstPage";
import { houseOpening, HOUSE_OPENINGS, recommend } from "./houseChapter";
import { houseExcerpts } from "./houseExcerpts";
import { sampleChart } from "./sample-chart.test-support";

const chart = sampleChart(true);
const expected = [1, 5, 2, 1, 4, 5, 3, 3, 2, 5, 6, 7];

describe("переход от дома к Натальной книге", () => {
  test("у каждого расчёта свой вопрос для каждого дома", () => {
    expect(HOUSE_OPENINGS).toHaveLength(12);
    expect(new Set(HOUSE_OPENINGS.flatMap(o => [o.solar, o.eclipse])).size).toBe(24);
    expect(new Set(houseExcerpts).size).toBe(12);
    expect(() => houseOpening(0)).toThrow(RangeError);
    expect(() => houseOpening(13)).toThrow(RangeError);
    const questions = expected.map((_, i) => {
      const { chapter, opening } = recommend(chart, i + 1);
      return firstPage(chapter, i + 1, opening)?.question;
    });
    expect(new Set(questions).size).toBe(12);
  });

  for (const source of ["solar", "eclipse"] as const) {
    test.each(expected.map((number, index) => ({ house: index + 1, number })))(source + ", дом $house → глава $number", ({ house, number }) => {
      const hint = recommend(chart, house);
      const { chapter, opening } = hint;
      expect(hint.number).toBe(number);
      const example = houseExcerpts[house - 1]!;
      expect(example.length).toBeGreaterThan(50);
      const original = DEMO_NATAL_AI_CHAPTERS.find(c => c.id === chapter.id)!;
      expect(original.paragraphs?.some(text => text.includes(example))).toBe(true);
      const page = firstPage(chapter, house, opening)!;
      if (opening.body) {
        expect(page.portrait).toEqual(chapter.points.find(p => p.body === opening.body));
      } else {
        expect(page.placement).toContain(house + "-й дом начинается");
      }
      const card = renderToStaticMarkup(<ChapterInvitation source={source} chart={chart} house={house}
        chapter={chapter} excerpt={example} free={false} demo={false} invitation={null} onOpen={() => {}} />);
      expect(card).toContain(opening[source]);
      expect(card).toContain(page.placement);
      expect(card).toContain("Заглянуть в главу «" + chapter.title + "»");
      expect(card).toContain("Из примера книги на вымышленных данных");
      expect(card).toContain(example);
      expect(card).toContain("490 ₽");
      expect(card).not.toMatch(/book=natal|type="email"|1990|Москва|<form/);
      const spread = renderToStaticMarkup(<BookSpread source={source} chart={chart} chapter={chapter}
        opening={opening} house={house} free={false} />);
      expect(spread).toContain("Глава " + number + " из 9");
      expect(spread).toContain(page.placement);
      expect(spread).toContain(page.question);
      expect(spread).toContain(page.practice);
    });
  }

  test("после смены темы не остаётся вопрос от затмения, положение берётся из карты рождения", () => {
    const { chapter, opening } = recommend(chart, 8);
    const html = renderToStaticMarkup(<BookSpread source="eclipse" chart={chart} chapter={chapter}
      opening={opening} house={8} free={false} selection={["mind", () => {}]} />);
    expect(html).toContain("Глава 2 из 9");
    expect(html).toContain("Меркурий");
    expect(html).not.toContain(opening.page![0]);
  });

  test("у карты без времени нет перехода к покупке", () => {
    const { chapter } = recommend(chart, 3);
    expect(renderToStaticMarkup(<ChapterInvitation source="eclipse" chart={sampleChart(false)} house={3}
      chapter={chapter} free={false} demo={false} invitation={null} onOpen={() => {}} />)).toBe("");
  });
});
