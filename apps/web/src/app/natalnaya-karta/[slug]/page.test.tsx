import { ACCEPTED_BATCHES, NATAL_HOUSE_PAGES, NATAL_PAGES } from "@oracle/content/natal";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { natalEditorialSummary, natalRelatedGroups } from "../meaning-seo";
import NatalMeaningPage, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });
const NOT_FOUND = /NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/;
// Принятые партии открыты, остальные (если ещё есть) закрыты настоящим 404
const accepted = [...NATAL_PAGES, ...NATAL_HOUSE_PAGES].filter((page) => ACCEPTED_BATCHES.has(page.batch));
const closed = NATAL_PAGES.find((page) => !ACCEPTED_BATCHES.has(page.batch));

describe("/natalnaya-karta/[slug]", () => {
  test("builds only the pages of the accepted batches and answers 404 to everything else", () => {
    expect(dynamicParams).toBe(false);
    const slugs = generateStaticParams().map((item) => item.slug);
    expect(slugs).toHaveLength(accepted.length);
    expect(slugs).toContain("solntse-v-ovne");
    if (closed) expect(slugs).not.toContain(closed.slug);
  });

  test("an address of a closed batch or an unknown one is a real 404", async () => {
    if (closed) {
      await expect(NatalMeaningPage(params(closed.slug))).rejects.toThrow(NOT_FOUND);
      expect(await generateMetadata(params(closed.slug))).toEqual({});
    }
    await expect(NatalMeaningPage(params("net-takoy"))).rejects.toThrow(NOT_FOUND);
    expect(await generateMetadata(params("net-takoy"))).toEqual({});
  });

  test("has its own title, a description of up to 160 characters, a canonical address and index,follow", async () => {
    const metadata = await generateMetadata(params("solntse-v-ovne"));
    expect(metadata.title).toBe("Солнце в Овне: значение в натальной карте");
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
    expect(String(metadata.description).length).toBeGreaterThan(60);
    expect(metadata.alternates?.canonical).toBe("/natalnaya-karta/solntse-v-ovne");
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  test("every accepted page has a different title and description", async () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const summaries = new Set<string>();
    for (const { slug } of generateStaticParams()) {
      const metadata = await generateMetadata(params(slug));
      const page = accepted.find((item) => item.slug === slug)!;
      const summary = natalEditorialSummary(page);
      expect(summary, slug).toBeTruthy();
      summaries.add(summary!);
      const description = String(metadata.description);
      expect(description.length, slug).toBeGreaterThan(60);
      expect(description.length, slug).toBeLessThanOrEqual(160);
      expect(description, slug).toContain(String(metadata.title).split(":")[0]);
      expect(metadata.alternates?.canonical, slug).toBe(`/natalnaya-karta/${slug}`);
      titles.add(String(metadata.title));
      descriptions.add(description);
    }
    expect(titles.size).toBe(accepted.length);
    expect(descriptions.size).toBe(accepted.length);
    expect(summaries.size).toBe(accepted.length);
  });

  test("all related groups point only at distinct, accepted pages connected by sign, house or planet", () => {
    const slugs = new Set(accepted.map((page) => page.slug));
    for (const page of accepted) {
      const links = natalRelatedGroups(page).flatMap((group) => group.pages);
      expect(links.length, page.slug).toBeGreaterThan(0);
      expect(new Set(links.map((item) => item.slug)).size, page.slug).toBe(links.length);
      for (const item of links) {
        expect(slugs.has(item.slug), item.slug).toBe(true);
        expect(item.slug).not.toBe(page.slug);
        if (page.kind === "house") {
          expect(item.kind === "house" ? item.house === page.house : item.body === page.body).toBe(true);
        } else {
          expect(item.kind !== "house" && item.sign === page.sign && item.body !== page.body).toBe(true);
        }
      }
    }
  });

  test("renders specific editorial answers and contextual links for sign and house pages", async () => {
    const sign = renderToStaticMarkup(await NatalMeaningPage(params("solntse-v-ovne")));
    expect(sign).toContain('class="natal-meaning-summary">Инициатива, прямота');
    expect(sign).toContain('Другие положения в знаке «Овен»');
    expect(sign).toContain('href="/natalnaya-karta/luna-v-ovne"');
    expect(sign).toContain('href="/natalnaya-karta/ascendent-v-ovne"');
    const house = renderToStaticMarkup(await NatalMeaningPage(params("venera-v-7-dome")));
    expect(house).toContain('Ценность партнёрства, дипломатия');
    expect(house).toContain('Другие планеты в 7 доме');
    expect(house).toContain('href="/natalnaya-karta/mars-v-7-dome"');
    expect(house).toContain('href="/natalnaya-karta/venera-v-ovne"');
  });

  test("renders the Article and BreadcrumbList markup before the page", async () => {
    const markup = renderToStaticMarkup(await NatalMeaningPage(params("luna-v-rake")));
    const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(markup)?.[1] ?? "";
    const graph = JSON.parse(json.replace(/\\u003c/g, "<"))["@graph"] as { "@type": string; headline?: string; description?: string; dateModified?: string; itemListElement?: { name: string }[] }[];
    expect(graph.map((item) => item["@type"])).toEqual(["Article", "BreadcrumbList"]);
    expect(graph[0]?.headline).toBe("Луна в Раке: значение в натальной карте");
    expect(graph[0]?.description).toBe((await generateMetadata(params("luna-v-rake"))).description);
    expect(graph[0]?.dateModified).toBe("2026-12-25");
    expect(graph[1]?.itemListElement?.map((item) => item.name)).toEqual(["Натальная карта", "Луна в Раке"]);
    expect(markup.indexOf("application/ld+json")).toBeLessThan(markup.indexOf("<main"));
  });
});
