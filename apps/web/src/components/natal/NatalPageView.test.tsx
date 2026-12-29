import { NATAL_HOUSE_PAGES, natalHouseText, natalPageBySlug, natalText } from "@oracle/content/natal";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { acceptedHousePage, acceptedHousePages, acceptedNatalPage, acceptedNatalPages } from "@/lib/natal-pages";
import { NatalPageView } from "./NatalPageView";

// cover: undefined — как на сайте (из списка обложек), null — без обложки, чтобы проверять эмблему
function render(slug: string, cover?: string | null): string {
  const page = acceptedNatalPage(slug) ?? acceptedHousePage(slug);
  const text = page?.kind === "house" ? natalHouseText(slug) : natalText(slug);
  if (!page || !text) throw new Error(`нет страницы ${slug}`);
  return renderToStaticMarkup(cover === undefined ? <NatalPageView page={page} text={text} /> : <NatalPageView page={page} text={text} cover={cover} />);
}

const count = (markup: string, pattern: RegExp): number => markup.match(pattern)?.length ?? 0;

describe("NatalPageView: Sun in Aries", () => {
  const markup = render("solntse-v-ovne");

  test("has one main, one h1 with the name of the position and the keywords under it", () => {
    expect(count(markup, /<main/g)).toBe(1);
    expect(count(markup, /<h1/g)).toBe(1);
    expect(markup).toContain('<h1 id="meaning-title">Солнце <span class="natal-meaning-title__position">в Овне</span></h1>');
    expect(markup).toContain('<p class="natal-meaning-hero__intro">Инициатива · прямота · первый шаг</p>');
  });

  test("shows the five sections with their titles, in order, and links the table of contents to them", () => {
    const titles = ["Суть", "Как это может проявляться", "Подводные камни", "Вопросы для размышления", "Границы трактовки"];
    const positions = titles.map((title) => markup.indexOf(`>${title}</h2>`));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(count(markup, /class="natal-section"/g)).toBe(5);
    for (const key of ["essence", "manifestation", "pitfalls", "questions", "limits"]) expect(markup).toContain(`href="#sun-${key}"`);
    expect(count(markup, /<li>В какой|<li>Какие|<li>Что/g)).toBeGreaterThan(0);
  });

  test("the emblem (without a cover) pairs the Sun glyph with the sign glyph and has an accessible name", () => {
    const aries = render("solntse-v-ovne", null);
    expect(aries).toContain('data-variant="sun" role="img" aria-label="Солнце и знак Овна"');
    expect(aries).toContain('<use href="#glyph-sun"></use>');
    expect(aries).toContain("<figcaption>Солнце · Овен</figcaption>");
  });

  test("invites to the calculator with a link, and lists the Sun in all twelve signs with the current one marked", () => {
    expect(markup).toContain('<h2 id="sun-calculate">Рассчитайте свою карту</h2>');
    expect(markup).toContain('<a class="natal-button natal-button--calculate" href="/natalnaya-karta#natal-form">Рассчитать карту</a>');
    expect(count(markup, /class="natal-signs-grid__item"/g)).toBe(12 + NATAL_HOUSE_PAGES.filter((page) => page.body === "sun").length); // двенадцать знаков и блок «Солнце в домах»
    expect(count(markup, /aria-current="page"/g)).toBe(2); // хлебная крошка и текущий знак
    expect(markup).toContain('href="/natalnaya-karta/solntse-v-rybah"');
    expect(markup).toContain("<span>Солнце во Льве</span>");
  });

  test("the pager names the previous and the next sign", () => {
    expect(markup).toContain("Предыдущий знак</span>Солнце в Рыбах");
    expect(markup).toContain("Следующий знак</span>Солнце в Тельце");
  });

  test("puts the sprite once, ends with the disclaimer and carries no calculator data", () => {
    expect(count(markup, /class="natal-sprite"/g)).toBe(1);
    expect(markup.endsWith('<p class="natal-disclaimer">Практики — инструмент самопознания, а не предсказание и не консультация.</p></main>')).toBe(true);
    expect(markup).not.toContain("<form");
    expect(markup).not.toContain('id="natal-form"');
  });

  test("every id on the page is unique", () => {
    const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("NatalPageView: ascendant in Cancer (without a cover)", () => {
  const markup = render("ascendent-v-rake", null);

  test("uses the AC mark instead of a body glyph and the ascendant wording", () => {
    expect(markup).toContain('<h1 id="meaning-title">Асцендент <span class="natal-meaning-title__position">в Раке</span></h1>');
    expect(markup).toContain('data-variant="asc" role="img" aria-label="Асцендент и знак Рака"');
    expect(markup).toContain('<span class="natal-emblem__axis" aria-hidden="true">AC</span>');
    expect(markup).toContain("<figcaption>Асцендент · Рак</figcaption>");
    expect(markup).toContain('href="#ascendant-essence"');
  });
});

describe("NatalPageView: Leo", () => {
  test("says «во Льве» in the title of the page and in the links", () => {
    const markup = render("luna-vo-lve");
    expect(markup).toContain('<h1 id="meaning-title">Луна <span class="natal-meaning-title__position">во Льве</span></h1>');
    expect(markup).toContain("<span>Луна во Льве</span>");
  });
});

describe("NatalPageView: north node in Aries (emblem, without a cover)", () => {
  const page = natalPageBySlug("severnyy-uzel-v-ovne");
  const text = natalText("severnyy-uzel-v-ovne");
  const markup = page && text ? renderToStaticMarkup(<NatalPageView page={page} text={text} cover={null} />) : "";

  test("has its own title, the node glyph from the sprite and a readable name for the emblem", () => {
    expect(markup).toContain('<h1 id="meaning-title">Северный узел <span class="natal-meaning-title__position">в Овне</span></h1>');
    expect(markup).toContain('data-variant="node" role="img" aria-label="Северный узел и знак Овна"');
    expect(markup).toContain('<use href="#glyph-node"></use>');
    expect(markup).toContain("<figcaption>Северный узел · Овен</figcaption>");
    expect(markup).toContain('href="#northNode-essence"');
  });

  test("shows the axis: the north sign, the opposite south sign and a short explanation", () => {
    expect(markup).toContain(">Ось узлов</h2>");
    expect(markup).toContain("<dt>Северный узел</dt>");
    expect(markup).toContain("<dt>Южный узел</dt>");
    expect(markup).toContain("<span>Овен</span>");
    expect(markup).toContain("<span>Весы</span>");
    expect(markup).toContain("Южный узел всегда стоит напротив северного");
    expect(markup).toContain('href="/natalnaya-karta/severnyy-uzel-v-vesah"');
    expect(markup).toContain("Та же ось с другого конца: Северный узел в Весах");
  });

  test("the list of other signs is named after the node", () => {
    expect(markup).toContain("Северный узел в других знаках");
  });
});

describe("NatalPageView: hero with the cover", () => {
  test("a page with a cover shows the picture with its size and a name, instead of the emblem", () => {
    const markup = render("solntse-v-rybah");
    expect(markup).toContain('class="natal-cover"');
    expect(markup).toMatch(/<img[^>]*alt="Иллюстрация к странице «Солнце в Рыбах»"/);
    expect(markup).toMatch(/<img[^>]*width="640"[^>]*height="640"/);
    expect(markup).toContain("solntse-v-rybah.webp");
    expect(markup).not.toContain("natal-emblem");
  });

  test("a page without a cover keeps the emblem and has no picture", () => {
    const markup = render("solntse-vo-lve", null);
    expect(markup).toContain("natal-emblem");
    expect(markup).not.toContain("natal-cover");
    expect(markup).not.toContain("<img");
  });

  test("every page has a caption over the title and a link to the calculator in the hero, and the title has no line break", () => {
    const sun = render("solntse-v-ovne");
    expect(sun).toContain('<p class="natal-meaning-hero__eyebrow">Планета в знаке</p>');
    expect(sun).toContain('class="natal-meaning-hero__link"');
    expect(sun).toContain("Рассчитать свою карту");
    expect(sun).toContain("Бесплатно · без регистрации");
    expect(sun).toContain('class="natal-meaning-hero__link" href="/natalnaya-karta#natal-form"');
    expect(render("ascendent-v-rake")).toContain("Узнайте свой асцендент");
    expect(sun).toContain('<h1 id="meaning-title">Солнце <span class="natal-meaning-title__position">в Овне</span></h1>');
    expect(render("ascendent-v-rake")).toContain(">Асцендент в знаке</p>");
    const page = natalPageBySlug("severnyy-uzel-v-ovne");
    const text = natalText("severnyy-uzel-v-ovne");
    expect(page && text && renderToStaticMarkup(<NatalPageView page={page} text={text} />)).toContain(">Северный узел в знаке</p>");
  });
});


test("all published meaning headings preserve their text and keep the position together", () => {
  const pages = [...acceptedNatalPages(), ...acceptedHousePages()];
  expect(pages.length).toBeGreaterThanOrEqual(156);
  for (const { slug } of pages) {
    const heading = render(slug).match(/<h1 id="meaning-title">(.+?)<\/h1>/u)?.[1];
    expect(heading, slug).toMatch(/ <span class="natal-meaning-title__position">в(?:о)? .+<\/span>$/u);
    expect(heading?.replace(/<[^>]+>/g, ""), slug).toBe((natalText(slug) ?? natalHouseText(slug))?.name);
  }
});
