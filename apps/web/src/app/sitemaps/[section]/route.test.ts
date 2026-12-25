import { TAROT_DECK } from "@oracle/content/tarot";
import { describe, expect, test } from "vitest";
import { spreadPath, TARO_SPREADS } from "@/lib/taro-spreads";
import { SITE_URL } from "@/lib/site";
import sitemap from "../../sitemap";
import { GET, generateStaticParams } from "./route";

const locs = async (section: string) => {
  const response = await GET(new Request(`http://localhost/sitemaps/${section}`), { params: Promise.resolve({ section }) });
  return [...(await response.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]!);
};

describe("section sitemaps", () => {
  test("together list every address of sitemap.xml exactly once", async () => {
    const all = (await Promise.all(generateStaticParams().map(({ section }) => locs(section)))).flat();
    expect(all.sort()).toEqual(sitemap().map((entry) => entry.url).sort());
  });

  test("each section holds only its own pages", async () => {
    expect((await locs("lila.xml")).every((url) => url.includes("/lila"))).toBe(true);
    expect(await locs("matrica.xml")).toContain(`${SITE_URL}/arkan-na-god/arkan-19-solnce`);
    expect(await locs("obshchee.xml")).toContain(SITE_URL);
  });

  test("the lunar section holds the moon pages and the months, not per-date pages, and the general one holds none of them", async () => {
    const moon = await locs("luna.xml");
    expect(moon).toContain(`${SITE_URL}/luna-segodnya`);
    expect(moon.filter((url) => /\/lunnyy-kalendar\/[a-z]+-\d{4}$/.test(url))).toHaveLength(15);
    expect(moon.some((url) => /\/lunnyy-kalendar\/\d{1,2}-[a-z]+-\d{4}$/.test(url))).toBe(false);
    for (const path of ["/lunnyy-kalendar/24-noyabrya-2026", "/lunnyy-kalendar/1-maya-2027", "/lunnyy-kalendar/12-dekabrya-2026"]) expect(moon).not.toContain(`${SITE_URL}${path}`);
    expect(moon.every((url) => /\/(luna|luna-segodnya|lunnyy-kalendar|dni-nedeli)(\/|$)/.test(url))).toBe(true);
    expect((await locs("obshchee.xml")).some((url) => /\/(luna|luna-segodnya|lunnyy-kalendar|dni-nedeli)(\/|$)/.test(url))).toBe(false);
  });

  test("the tarot section lists hubs, every spread and all 78 cards exactly once", async () => {
    const taro = await locs("taro.xml");
    expect(TAROT_DECK).toHaveLength(78);
    const expected = [
      `${SITE_URL}/taro`,
      `${SITE_URL}/taro/karta-dnya`,
      `${SITE_URL}/taro/rasklady`,
      ...TARO_SPREADS.map((spread) => `${SITE_URL}${spreadPath(spread)}`),
      ...TAROT_DECK.map((card) => `${SITE_URL}/taro/karty/${card.slug}`),
    ];
    expect(taro.sort()).toEqual(expected.sort());
  });
});
