import { TAROT_DECK, tarotCardText } from "@oracle/content/tarot";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { TaroCardView } from "./TaroCardView";

describe("TaroCardView quick answer", () => {
  test("puts a short practical answer before the detailed reference sections", () => {
    const card = tarotCardText("mag");
    if (!card) throw new Error("no card");
    const markup = renderToStaticMarkup(<TaroCardView card={card} />);

    expect(markup).toContain('aria-labelledby="taro-quick-title"');
    expect(markup).toContain('<h2 id="taro-quick-title">Значение карты</h2>');
    expect(markup).toContain(card.action);
    expect(markup.indexOf('id="taro-quick-title"')).toBeLessThan(markup.indexOf('id="razdel-essence"'));
    expect(markup).toContain('href="#razdel-essence"');
  });

  test("all cards expose the title, art, real short meanings and detailed links in that order", () => {
    for (const ref of TAROT_DECK) {
      const card = tarotCardText(ref.slug)!;
      const markup = renderToStaticMarkup(<TaroCardView card={card} />);
      expect(markup.match(/<h1[ >]/g), ref.slug).toHaveLength(1);
      expect(markup.indexOf("<h1"), ref.slug).toBeLessThan(markup.indexOf("taro-card-art"));
      expect(markup.indexOf("taro-card-art"), ref.slug).toBeLessThan(markup.indexOf("taro-card-overview"));
      expect(markup).toContain(card.resource[0]);
      expect(markup).toContain(card.distortion[0]);
      expect(markup).toContain('href="#razdel-love"');
      expect(markup).toContain('href="#razdel-money"');
    }
  });
});
