import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { savedProfileToInput } from "@/lib/natal-save";
import { houseExcerpts } from "@/components/natal/houseExcerpts";
import { natalPrice } from "@/components/natal/NatalSales";
import { calculateSolarReturn } from "./solar-return";
import { SolarExperience } from "./SolarExperience";
import { SolarResult, type Reading } from "./SolarResult";
import { THEMES, theme } from "./content";

const input = savedProfileToInput({
  date: "1990-03-07", time: "12:25",
  place: { name: "Москва", latitude: 55.7558, longitude: 37.6173, zone: "Europe/Moscow" },
});
const defaults = { enabled: true, signedIn: false, free: false, excerpts: [], passages: houseExcerpts };
function read(time: string, place = input.city): Reading {
  const birth = { ...input, time };
  const result = calculateSolarReturn(birth, 2027, place);
  if (result.kind !== "ok") throw new Error(result.kind);
  return { input: birth, result, place, year: 2027, demo: false };
}
const sample = read("12:25");

function render(reading: Reading, props: Partial<Parameters<typeof SolarResult>[0]> = {}) {
  return renderToStaticMarkup(<SolarResult {...defaults} reading={reading} selector={null} book={false}
    back={() => {}} open={() => {}} {...props} />);
}

describe("Соляр от формы до книги", () => {
  test("в исходной разметке нет сохранённых данных и формы оплаты", () => {
    const html = renderToStaticMarkup(<SolarExperience currentYear={2027} {...defaults} saved={{
      date: input.date, time: input.time, place: input.city,
    }} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain("Рассчитать соляр на 2027 год");
    expect(html).toContain("Выбрать 2028 год");
    expect(html).toContain("Город рождения");
    expect(html).not.toContain(input.date);
    expect(html).not.toContain("12:25");
    expect(html).not.toContain("solar-order");
  });

  test("у каждого дома есть своя бесплатная трактовка, вопрос и практика", () => {
    expect(THEMES).toHaveLength(12);
    for (const key of ["title", "reading", "question", "practice"] as const) {
      expect(new Set(THEMES.map(t => t[key])).size).toBe(12);
    }
    expect(THEMES.every(t => t.question.endsWith("?"))).toBe(true);
  });

  test("результат содержит карты, прошлый цикл и нужную главу", () => {
    const html = render(sample);
    expect(html).toContain("11:43");
    expect(html).toContain("При рождении");
    expect(html).toContain(theme(10).question);
    expect(html).toContain(theme(1).title);
    expect(html).toContain("Глава 5");
    expect(html).toContain("Заглянуть в главу «Дело и деньги»");
    expect(html).toContain("Вспомните последний законченный проект");
    expect(html).toContain("10-й дом начинается");
    expect(html).toContain("Из примера книги на вымышленных данных");
    expect(html).toContain(natalPrice);
    expect(html).not.toContain("solar-order");
  });

  test("при переезде оформление использует исходную карту", () => {
    const place = { ...input.city, name: "Челябинск", zone: "Asia/Yekaterinburg", latitude: 55.1644, longitude: 61.4368 };
    const away = read("12:25", place);
    expect(render(away)).toContain("13:43");
    const html = render(away, { book: true });
    expect(html).toContain("Глава 2 из 9");
    expect(html).toContain("Мышление и общение");
    expect(html).toContain("Солнце в Рыбах");
    expect(html).toContain("Москва");
    expect(html).not.toContain("Челябинск");
    expect(html).toContain("К теме соляра");
    expect(html).not.toContain("К теме затмения");
    expect(html).toContain("book=natal");
    expect(html).not.toMatch(/href="[^"]*(?:1990|Москва|Челябинск|12:25)/);
  });

  test("пограничный результат или выключенные продажи исключают рекомендацию", () => {
    for (const time of ["00:40", "01:20"]) {
      const html = render(read(time), { book: true });
      expect(html).toContain("Солнце у границы домов");
      expect(html).not.toContain("Заглянуть");
      expect(html).not.toContain("Из примера книги");
      expect(html).not.toContain("solar-order");
    }
    expect(render(sample, { enabled: false, book: true })).not.toContain("Натальная книга");
  });

  test("сценарии примера, покупателя и владельца разделены", () => {
    const demo = render({ ...sample, demo: true }, { book: true });
    expect(demo).toContain("Рассчитать для себя");
    expect(demo).not.toContain("book=natal");
    expect(demo).not.toContain('type="email"');
    const buyer = render(sample, { book: true, signedIn: true });
    expect(buyer).toContain("10-й дом начинается");
    expect(buyer).toContain('type="email"');
    expect(buyer).not.toContain("book=natal");
    const owner = render(sample, { book: true, signedIn: true, free: true });
    expect(owner).toContain("Бесплатно для вас");
    expect(owner).not.toContain(natalPrice);
    expect(owner).not.toContain('type="email"');
  });
});
