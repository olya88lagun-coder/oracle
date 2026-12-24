import { describe, expect, test } from "vitest";
import { lilaFaq } from "./LilaFaq";

describe("Lila FAQ search intent", () => {
  test("explains that the free game can be played alone", () => {
    expect(lilaFaq(false)).toContainEqual({
      question: "Можно ли играть в Лилу одному?",
      answer: "Да. Для самостоятельной игры не нужен второй участник: выберите своё намерение, бросайте кубик и проходите поле в собственном темпе. На клетках вас ждут темы и вопросы для личных записей и размышления.",
    });
  });
});
