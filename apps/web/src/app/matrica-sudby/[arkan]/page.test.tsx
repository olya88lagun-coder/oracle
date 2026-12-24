import { ARCANA } from "@oracle/content";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { arcanumParam } from "@/lib/arcana-paths";
import Page, { generateMetadata } from "./page";

const params = (arkan: string) => ({ params: Promise.resolve({ arkan }) });

describe("/matrica-sudby/[arkan]", () => {
  test("every description names the number the way people search for it and fits 160 chars", async () => {
    for (const arcanum of ARCANA) {
      const description = String((await generateMetadata(params(arcanumParam(arcanum)))).description);
      expect(description, arcanum.slug).toMatch(new RegExp(`^Число ${arcanum.number} в матрице судьбы — аркан `));
      const title = String((await generateMetadata(params(arcanumParam(arcanum)))).title);
      expect(title, arcanum.slug).toContain(`${arcanum.number} аркан в матрице судьбы: значение ${arcanum.name}`);
      expect(description.length, arcanum.slug).toBeLessThanOrEqual(160);
    }
  });

  test("the page answers «what does number N mean» and publishes the same questions as FAQPage", async () => {
    const html = renderToStaticMarkup(await Page(params("arkan-6-vlyublennye")));
    expect(html).toContain("Число 6 в матрице судьбы — это аркан Влюблённые");
    expect(html).toContain("6 аркан — Влюблённые: значение в матрице судьбы");
    const questions = [...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(questions).toEqual(["Что значит число 6 в матрице судьбы?", "Что значит 6 в личности?", "Что значит 6 в центре матрицы?"]);
    const faq = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((match) => match[1]!).find((json) => json.includes("FAQPage"))!);
    expect(faq.mainEntity.map((item: { name: string }) => item.name)).toEqual(questions);
  });

  test("every arcanum page ends its sections with a worked example, and the contents list links to it", async () => {
    for (const arcanum of ARCANA) {
      const html = renderToStaticMarkup(await Page(params(arcanumParam(arcanum))));
      expect(html, arcanum.slug).toContain('id="arcanum-example"');
      expect(html, arcanum.slug).toContain('href="#arcanum-example"');
      expect(html, arcanum.slug).toContain(`День рождения ${arcanum.number} — это уже аркан ${arcanum.number}`);
    }
  });
});
