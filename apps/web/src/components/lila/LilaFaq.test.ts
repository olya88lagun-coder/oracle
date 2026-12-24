import { describe, expect, test } from "vitest";
import { lilaFaq } from "./LilaFaq";

describe("Lila FAQ search intent", () => {
  test("describes both valid ways to reach the goal cell", () => {
    const goal = lilaFaq(false).find((item) => item.question === "Как заканчивается игра?");
    expect(goal?.answer).toContain("точным броском");
    expect(goal?.answer).toContain("стреле с клетки 54");
  });

  test("explains that the free game can be played alone", () => {
    expect(lilaFaq(false)).toContainEqual({
      question: "Можно ли играть в Лилу одному?",
      answer: "Да. Для самостоятельной игры не нужен второй участник: выберите своё намерение, бросайте кубик и проходите поле в собственном темпе. На клетках вас ждут темы и вопросы для личных записей и размышления.",
    });
  });
});
