import { tarotCardText } from "@oracle/content/tarot";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { TaroCardView } from "./TaroCardView";

describe("TaroCardView quick answer", () => {
  test("puts a short practical answer before the detailed reference sections", () => {
    const card = tarotCardText("mag");
    if (!card) throw new Error("no card");
    const markup = renderToStaticMarkup(<TaroCardView card={card} />);

    expect(markup).toContain('aria-labelledby="taro-quick-title"');
    expect(markup).toContain('<h2 id="taro-quick-title">Если карта выпала вам</h2>');
    expect(markup).toContain(card.action);
    expect(markup.indexOf('id="taro-quick-title"')).toBeLessThan(markup.indexOf('id="razdel-essence"'));
    expect(markup).toContain('href="#razdel-essence"');
  });
});
