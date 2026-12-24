import { ARCANA } from "@oracle/content";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { arcanumParam } from "@/lib/arcana-paths";
import Page, { generateMetadata } from "./page";

const params = (arkan: string) => ({ params: Promise.resolve({ arkan }) });

describe("/matrica-sudby/[arkan]", () => {
  test("every description names the number the way people search for it, completes its thought and fits 160 chars", async () => {
    for (const arcanum of ARCANA) {
      const metadata = await generateMetadata(params(arcanumParam(arcanum)));
      const description = String(metadata.description);
      expect(description, arcanum.slug).toMatch(new RegExp(`^Число ${arcanum.number} в матрице судьбы — аркан `));
      const title = String(metadata.title);
      expect(title, arcanum.slug).toContain(`${arcanum.number} аркан в матрице судьбы — ${arcanum.name}: плюс и минус`);
      expect(description.length, arcanum.slug).toBeLessThanOrEqual(160);
      expect(description, arcanum.slug).toMatch(/[.!?]$/u);
    }
  });

  test("every page answers the four questions and publishes the same visible questions and full answers as FAQPage", async () => {
    for (const arcanum of ARCANA) {
      const pageParams = params(arcanumParam(arcanum));
      const html = renderToStaticMarkup(await Page(pageParams));
      const description = String((await generateMetadata(pageParams)).description);
      expect(html, arcanum.slug).toContain(renderToStaticMarkup(createElement("p", { className: "detail-note arcanum-lead" }, description)));
      expect(html, arcanum.slug).toContain(`${arcanum.number} аркан — ${arcanum.name}: значение в матрице судьбы`);

      const section = html.match(/<section[^>]*aria-labelledby="arcanum-faq"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? "";
      expect(section, arcanum.slug).not.toBe("");
      const questions = [...section.matchAll(/<h3>([^<]+)<\/h3>/g)].map((match) => match[1]);
      expect(questions, arcanum.slug).toEqual([
        `Что значит число ${arcanum.number} в матрице судьбы?`,
        `Что значит ${arcanum.number} в личности?`,
        `Что значит ${arcanum.number} в центре матрицы?`,
        `Как отличить проявления ${arcanum.number} аркана в плюсе и минусе?`,
      ]);
      const faq = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((match) => match[1]!).find((json) => json.includes("FAQPage"))!);
      const entries: Array<{ name: string; acceptedAnswer: { text: string } }> = faq.mainEntity;
      expect(entries.map((item) => item.name), arcanum.slug).toEqual(questions);
      expect(entries[0]?.acceptedAnswer.text, arcanum.slug).toContain(`Число ${arcanum.number} в матрице судьбы — это аркан «${arcanum.name}».`);
      for (const item of entries) {
        expect(item.acceptedAnswer.text, arcanum.slug).toMatch(/[.!?]$/u);
        expect(section, arcanum.slug).toContain(renderToStaticMarkup(createElement("p", null, item.acceptedAnswer.text)));
      }
    }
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
