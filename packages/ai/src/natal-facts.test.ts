import { describe, expect, test } from "vitest";
import { matchesNatalFacts } from "./natal-facts";
import type { NatalChapterInput } from "./natal-input";

// Регрессия реального разбора 23.08.1992 (Москва): Плутон в 1 доме, не в 11.
const input: NatalChapterInput = {
  chapter: "aspects", title: "Главные аспекты", intro: "", material: [],
  facts: [
    { name: "Венера", sign: "Дева", signIn: "Деве", house: 11 },
    { name: "Плутон", sign: "Скорпион", signIn: "Скорпионе", house: 1 },
    { name: "Юпитер", sign: "Дева", signIn: "Деве", house: 11 },
  ],
  aspectFacts: [
    "Венера в Деве, 11 дом — секстиль — Плутон в Скорпионе, 1 дом (орбис 0,5°)",
    "Юпитер в Деве, 11 дом — секстиль — Плутон в Скорпионе, 1 дом (орбис 0,6°)",
  ],
  houseFacts: [{ house: 2, cusp: "Скорпион", ruler: "Плутон", rulerHouse: 1 }],
};
const good = input.aspectFacts!.join(". ");
describe("проверка фактов натальной карты", () => {
  test("принимает два точных аспекта с разными орбисами", () => {
    expect(matchesNatalFacts(input, good)).toBe(true);
    expect(matchesNatalFacts(input, good.replaceAll(" — ", " - ").replaceAll(",5°", ".5°"))).toBe(true);
  });
  test("не пропускает неверный дом даже после правильных данных", () => {
    expect(matchesNatalFacts(input, good.replace("Плутон в Скорпионе, 1 дом", "Плутон в Скорпионе, 11 дом"))).toBe(false);
    expect(matchesNatalFacts(input, good + ". Плутон в одиннадцатом доме.")).toBe(false);
    expect(matchesNatalFacts(input, good + ". Плутон в 11-м доме.")).toBe(false);
  });
  test("не пропускает неправильный знак, управителя, аспект или орбис", () => {
    expect(matchesNatalFacts(input, good + ". Венера в Рыбах.")).toBe(false);
    expect(matchesNatalFacts(input, good + ". Дом 2 начинается в знаке Рыбы.")).toBe(false);
    expect(matchesNatalFacts(input, good + ". Второй дом находится в Рыбах.")).toBe(false);
    expect(matchesNatalFacts(input, good + ". Дом 2 начинается в знаке Скорпион; его управитель — Венера.")).toBe(false);
    expect(matchesNatalFacts(input, good.replace("секстиль", "трин"))).toBe(false);
    expect(matchesNatalFacts(input, good.replace("0,5°", "0,1°"))).toBe(false);
    expect(matchesNatalFacts(input, input.aspectFacts![0]!)).toBe(false);
  });
  test("не принимает добавленный аспект, даже если все ожидаемые присутствуют", () => {
    expect(matchesNatalFacts(input, good + ". Венера в Деве, 11 дом — квадрат — Юпитер в Деве, 11 дом (орбис 1,1°).")).toBe(false);
  });
  test("не принимает ошибку в обычной главе, допускает корректный факт и бытовое число", () => {
    const chapter = { ...input, chapter: "work" as const, aspectFacts: undefined };
    expect(matchesNatalFacts(chapter, "Плутон в Скорпионе, 1 дом. Договоритесь о цене на 11 правок.")).toBe(true);
    expect(matchesNatalFacts(chapter, "Плутон в Скорпионе, 11 дом.")).toBe(false);
  });
});

test("checks the direct house-ruler formula with ordinals and numeric houses", () => {
  const work = { ...input, chapter: "work" as const, aspectFacts: undefined };
  expect(matchesNatalFacts(work, "Управитель второго дома — Плутон.")).toBe(true);
  expect(matchesNatalFacts(work, "Управитель второго дома — Венера.")).toBe(false);
  expect(matchesNatalFacts(work, "Управитель 2-го дома — Венера.")).toBe(false);
  expect(matchesNatalFacts(work, "Управитель дома 2 — Плутон.")).toBe(true);
});
