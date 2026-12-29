import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { TARO_FAQ } from "@/components/taro/TaroGuide";
import { FEATURED_SPREADS } from "@/lib/taro-spreads";
import TaroPage, { metadata } from "./page";

const markup = renderToStaticMarkup(<TaroPage />);
const jsonLd = [...markup.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) => JSON.parse(match[1]!.replace(/\\u003c/g, "<")) as Record<string, unknown>);
const text = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim();
const faqSection = /<section[^>]*aria-labelledby="taro-faq"[\s\S]*?<\/section>/.exec(markup)?.[0] ?? "";

describe("/taro", () => {
  test("title leads with «Таро онлайн» and names the card of the day and the 78 cards", () => {
    expect(metadata.title).toBe("Таро онлайн: карта дня и значения 78 карт");
  });

  test("description is a snippet of up to 160 characters, with a canonical address and index,follow", () => {
    const description = String(metadata.description);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description.length).toBeGreaterThan(100);
    expect(description).toContain("Карта дня онлайн");
    expect(description).toContain("78 карт");
    expect(description).toContain("Бесплатно");
    expect(metadata.alternates?.canonical).toBe("/taro");
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  test("links the free 2027 arcana once, after the spreads promo and before the closing call to action", () => {
    expect(markup.match(/href="\/arkan-2027"/g)).toHaveLength(1);
    expect(markup.indexOf('href="/arkan-2027"')).toBeGreaterThan(markup.indexOf('id="taro-about"'));
    expect(markup.indexOf('href="/arkan-2027"')).toBeLessThan(markup.indexOf('id="taro-cta"'));
  });

  test("keeps the single «Таро и карта дня» heading that the e2e tests rely on", () => {
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(text(/<h1[\s\S]*?<\/h1>/.exec(markup)![0])).toBe("Таро и карта дня");
  });

  test("the FAQ has at least seven questions and each one is on the page and in the FAQPage markup, word for word", () => {
    expect(TARO_FAQ.length).toBeGreaterThanOrEqual(7);
    const faq = jsonLd.find((item) => item["@type"] === "FAQPage") as { mainEntity: { name: string; acceptedAnswer: { text: string } }[] };
    expect(faq.mainEntity.map((item) => item.name)).toEqual(TARO_FAQ.map((item) => item.question));
    expect(faq.mainEntity.map((item) => item.acceptedAnswer.text)).toEqual(TARO_FAQ.map((item) => item.answer));
    for (const item of TARO_FAQ) {
      expect(text(faqSection)).toContain(item.question);
      expect(text(faqSection)).toContain(item.answer);
    }
  });

  test("answers the search words «расклад» and «гадание» honestly: free, no registration, no prediction", () => {
    const item = TARO_FAQ.find((entry) => /расклад/i.test(entry.question) && /погадать/i.test(entry.question));
    expect(item?.answer).toMatch(/бесплатно и без регистрации/);
    expect(item?.answer).toMatch(/расклады на три карты/i);
    expect(item?.answer).not.toMatch(/пока не делаем/);
    expect(item?.answer).toMatch(/не предсказывают будущее/);
  });

  test("leads to the spreads from the first screen", () => {
    expect(markup).toContain('href="/taro/rasklady"');
    expect(text(markup)).toContain("Расклады Таро");
  });

  test("offers the main spreads under the first screen, before the catalog", () => {
    const promo = /<section[^>]*taro-spreads-promo[\s\S]*?<\/section>/.exec(markup)?.[0] ?? "";
    expect(text(/<h2[\s\S]*?<\/h2>/.exec(promo)![0])).toBe("Расклады Таро");
    for (const spread of FEATURED_SPREADS) {
      expect(promo).toContain(`href="/taro/rasklady/${spread.slug}"`);
      expect(promo).toContain(`aria-label="Сделать расклад: ${spread.name}"`);
      expect(text(promo)).toContain(spread.short);
      expect(text(promo)).toContain(spread.teaser);
    }
    expect(promo.match(/<svg/g)).toHaveLength(FEATURED_SPREADS.length);
    expect(promo).toContain('href="/taro/rasklady"');
    expect(text(promo)).toContain("Все расклады Таро");
    expect(markup.indexOf("taro-spreads-promo")).toBeGreaterThan(markup.indexOf("taro-cat-hero"));
    expect(markup.indexOf("taro-spreads-promo")).toBeLessThan(markup.indexOf('id="znacheniya"'));
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  test("offers the matrix book example after free spreads and before the catalog", () => {
    expect(markup).toContain('href="/matrica-sudby/primer"');
    expect(markup.indexOf('id="taro-home-bridge"')).toBeGreaterThan(markup.indexOf("taro-spreads-promo"));
    expect(markup.indexOf('id="taro-home-bridge"')).toBeLessThan(markup.indexOf('id="znacheniya"'));
  });

  test("offers a read-only daily ritual and keeps all 78 catalog links with keyword captions", () => {
    const day = /<section[^>]*aria-labelledby="taro-home-day-title"[\s\S]*?<\/section>/.exec(markup)?.[0] ?? "";
    expect(day).toContain("Ваш ежедневный ритуал");
    expect(day).toContain('href="/taro/karta-dnya"');
    expect(day).toContain("Выбрать карту дня");
    expect(day.match(/\/taro\/rubashka\.webp/g)).toHaveLength(3);
    expect(new Set([...markup.matchAll(/href="(\/taro\/karty\/[^"]+)"/g)].map(match => match[1])).size).toBe(78);
    expect(markup.match(/class="taro-cat__keywords"/g)).toHaveLength(78);
  });

  test("does not promise a prediction", () => {
    expect(text(faqSection)).not.toMatch(/точн(ый|ое|ого) (прогноз|ответ)|гарантир|узнаете будущее|вернётся ли|что он чувствует/i);
  });
});
