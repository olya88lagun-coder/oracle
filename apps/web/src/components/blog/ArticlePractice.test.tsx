import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { articlePractice, CycleExample } from "./ArticlePractice";

test("seven articles send readers to a relevant calculation or sample", () => {
  const paths = {
    "liniya-deneg-v-matritse-sudby": "/matrica-sudby",
    "prednaznachenie-v-matritse-sudby": "/matrica-sudby",
    "rasshifrovka-matritsy-sudby": "/matrica-sudby",
    "doma-v-natalnoy-karte": "/natalnaya-karta",
    "devyatiletniy-tsikl-v-numerologii": "/numerologiya/grafik-sudby",
    "lila-s-ii-provodnikom": "/lila/primer",
    "matritsa-sovmestimosti-rasshifrovka": "/sovmestimost",
  };
  for (const [slug, path] of Object.entries(paths)) {
    expect(articlePractice(slug)?.href, slug).toBe(path);
  }
  expect(articlePractice("masti-taro")).toBeNull();
});

test("worked examples match the numbers in the articles", () => {
  const example = (slug: string) => renderToStaticMarkup(<>{articlePractice(slug)?.example}</>);
  expect(example("matritsa-sovmestimosti-rasshifrovka")).toContain("11 + 10 = 21");
  expect(example("prednaznachenie-v-matritse-sudby")).toContain("17, социальное — 16, духовное — 6");
  expect(example("liniya-deneg-v-matritse-sudby")).toContain("одно число — 8");
  expect(renderToStaticMarkup(<CycleExample />)).toContain("2027 — личный год 9, 2028 — личный год 1");
});


test("the Lila example interprets the player note, not the route summary", () => {
  const html = renderToStaticMarkup(<>{articlePractice("lila-s-ii-provodnikom")?.example}</>);
  expect(html).toContain("Запись игрока, ход 2");
  expect(html).toContain("Сравниваю свой темп с чужим.");
  expect(html).toContain("на втором ходу");
  expect(html).toContain("Заблуждение");
  expect(html).toContain("планирования рабочей недели");
  expect(html).not.toContain("Первая клетка");
});
