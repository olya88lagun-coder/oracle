import { TAROT_DECK } from "@oracle/content/tarot";
import { describe, expect, test } from "vitest";
import { generateMetadata } from "./page";

const params = (card: string) => ({ params: Promise.resolve({ card }) });
// К заголовку страницы layout добавляет « — Твой оракул» (14 знаков); в выдаче целиком помещается около 60
const TITLE_SUFFIX_LENGTH = " — Твой оракул".length;
const SERP_TITLE_LIMIT = 60;

describe("/taro/karty/[card] metadata", () => {
  test("the title of every card, with the site name, fits into the search results", async () => {
    for (const card of TAROT_DECK) {
      const metadata = await generateMetadata(params(card.slug));
      const title = String(metadata.title);
      expect(title, card.slug).toMatch(/^Карта Таро .+ — значение( и сочетания)?$/);
      expect(title.length + TITLE_SUFFIX_LENGTH, card.slug).toBeLessThanOrEqual(SERP_TITLE_LIMIT);
    }
  });

  test("all cards have a unique description, self canonical and indexable metadata", async () => {
    const descriptions = new Set<string>();
    for (const card of TAROT_DECK) {
      const metadata = await generateMetadata(params(card.slug));
      expect(metadata.description).toContain(card.name);
      expect(metadata.description!.length).toBeLessThanOrEqual(160);
      expect(metadata.alternates?.canonical).toBe(`/taro/karty/${card.slug}`);
      expect(metadata.robots).toMatchObject({ index: true, follow: true });
      descriptions.add(metadata.description!);
    }
    expect(descriptions.size).toBe(78);
  });

  test("major arcana with combinations mention them in the title when it fits", async () => {
    expect(String((await generateMetadata(params("smert"))).title)).toBe("Карта Таро Смерть — значение и сочетания");
    expect(String((await generateMetadata(params("zhezly-dvoyka"))).title)).not.toMatch(/сочетания/);
  });
});
