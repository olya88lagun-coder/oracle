import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "./natalnaya-karta/zatmeniya-2027/calendar";
import { HOME_PRINCIPLES, HOME_PRINCIPLES_TITLE } from "@/lib/home-principles";

// Платные предложения в строке под «Практиками» зависят от флагов продажи; здесь они выключены
vi.mock("@/server/payments-deps", () => ({ salesEnabled: () => false }));
// Автономный SSR-рендер в Vitest выполняется вне App Router. Навигация
// обсерватории использует реальный useRouter в приложении; здесь она не запускается.
vi.mock("next/navigation", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/navigation")>(),
  useRouter: () => ({ push: vi.fn() }),
}));

const { default: HomePage } = await import("./page");
function renderAt(instant: string) {
  vi.useFakeTimers({ now: new Date(instant), toFake: ["Date"] });
  try {
    return renderToStaticMarkup(<HomePage />);
  } finally {
    vi.useRealTimers();
  }
}

const markup = renderAt("2027-01-31T20:59:59Z");

describe("home page", () => {
  test("keeps one h1 and both responsive matrix entry points in the observatory", () => {
    expect(markup.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(markup.match(/>Рассчитать матрицу бесплатно<\/a>/g)).toHaveLength(2);
    expect(markup).toMatch(/<a[^>]*href="\/matrica-sudby"[^>]*class="primary obs-short-start"[^>]*>Рассчитать матрицу бесплатно<\/a>/);
    expect(markup).toMatch(/<a[^>]*href="\/matrica-sudby"[^>]*class="primary obs-matrix-link"[^>]*>Рассчитать матрицу бесплатно<\/a>/);
  });

  test("renders all six medallions, with matrix selected and its form available", () => {
    const hero = markup.slice(markup.indexOf('class="oracle-observatory"'), markup.indexOf('class="home-seasonal"'));
    for (const practice of ["matrix", "taro", "lila", "natal", "moon", "compat"]) {
      expect(hero).toContain(`data-node="${practice}"`);
    }
    expect(hero.match(/data-node=/g)).toHaveLength(6);
    expect(hero).toMatch(/data-node="matrix"[^>]*aria-pressed="true"/);
    expect(hero).toContain('id="home-birth-date"');
    expect(hero).toContain('id="observatory-workbench"');
  });

  test("shows the branded homepage navigation before the observatory", () => {
    const nav = markup.slice(markup.indexOf('class="obs-home-header"'), markup.indexOf('class="oracle-observatory"'));
    expect(nav).toContain('class="obs-brand"');
    expect(nav).toContain("Твой ");
    expect(nav).toContain("<em>Оракул</em>");
    expect(markup.indexOf('class="obs-brand"')).toBeLessThan(markup.indexOf("<h1"));
  });

  test("shows what sets the site apart, after the practices and before the portrait", () => {
    expect(markup).toContain(`<h2 id="home-principles">${HOME_PRINCIPLES_TITLE}</h2>`);
    for (const item of HOME_PRINCIPLES) expect(markup).toContain(item.text);
    expect(markup.indexOf('id="home-principles"')).toBeGreaterThan(markup.indexOf('id="practices"'));
    expect(markup.indexOf('id="home-principles"')).toBeLessThan(markup.indexOf("Ваши сохранённые практики"));
    expect(markup).toContain('href="/metodika"');
  });

  test("has the Moon tile after the hero and before the practices, linking to the Moon today page once", () => {
    expect(markup).toMatch(/<h2 id="moon-portal-title">/);
    expect(markup.indexOf('id="moon-portal"')).toBeGreaterThan(markup.indexOf('class="oracle-observatory"'));
    expect(markup.indexOf('id="moon-portal"')).toBeLessThan(markup.indexOf('id="practices"'));
    const daily = markup.slice(markup.indexOf('id="home-daily-title"'), markup.indexOf('id="practices"'));
    expect(daily.match(/href="\/luna-segodnya"/g)).toHaveLength(1);
  });

  test("numerology is one of the practice cards on the home page", () => {
    const practices = markup.slice(markup.indexOf('id="practices"'), markup.indexOf('id="home-principles"'));
    expect(practices).toContain('href="/numerologiya"');
    expect(practices).toContain("/practices/numerology.webp");
  });

  test("links the seasonal free 2027 arcana once, above the catalog, without an extra matrix call to action", () => {
    expect(markup.match(/href="\/arkan-2027"/g)).toHaveLength(1);
    expect(markup).toContain(">Узнать аркан 2027</a>");
    expect(markup.indexOf('href="/arkan-2027"')).toBeGreaterThan(markup.indexOf('class="oracle-observatory"'));
    expect(markup.indexOf('href="/arkan-2027"')).toBeLessThan(markup.indexOf('id="practices"'));
    expect(markup.indexOf('href="/arkan-2027"')).toBeLessThan(markup.indexOf('id="home-principles"'));
    const seasonal = markup.slice(markup.indexOf('class="home-seasonal"'), markup.indexOf('id="home-intents"'));
    expect(seasonal).not.toContain(">Рассчитать матрицу бесплатно</a>");
  });

  test.each(["2027-01-31T20:59:59Z", "2027-01-31T21:00:00Z", "2027-03-15T12:00:00Z", "2027-07-15T12:00:00Z"])(
    "keeps a separate solar card and menu entry all year at %s", instant => {
      const html = renderAt(instant);
      const top = html.slice(html.indexOf("stack home-content"), html.indexOf('id="home-intents"'));
      expect(top).toContain('id="home-solar-title"');
      expect(top.split(SOLAR_PATH)).toHaveLength(2);
      expect(top).toContain("Рассчитать соляр бесплатно");
      expect(html.slice(html.indexOf("<dialog"), html.indexOf("</dialog>"))).toContain(SOLAR_PATH);
    },
  );

  test("links to the eclipse calendar separately from the natal card and in the menu, even off season", () => {
    const offSeason = renderAt("2027-03-15T12:00:00Z");
    expect(offSeason).not.toContain('class="home-seasonal"');
    for (const html of [markup, offSeason]) {
      const nav = html.slice(html.indexOf("<dialog"), html.indexOf("</dialog>"));
      const cards = html.slice(html.indexOf('id="practices"'), html.indexOf('id="home-principles"'));
      const natal = cards.split("</li>").find(item => item.includes("/practices/natal.webp"));
      expect(nav).toContain(`href="${ECLIPSE_PATH}"`);
      expect(natal).toContain('href="/natalnaya-karta"');
      expect(natal).toContain(`href="${ECLIPSE_PATH}"`);
      expect(natal!.indexOf("</a>")).toBeLessThan(natal!.indexOf(ECLIPSE_PATH));
    }
  });

  test("groups the daily entry points without removing the direct routes", () => {
    expect(markup.indexOf('id="home-daily-title"')).toBeLessThan(markup.indexOf('id="moon-portal"'));
    expect(markup).toContain('href="/taro/karta-dnya"');
    expect(markup).toContain(">Вытянуть карту дня</a>");
    expect(markup).toContain('href="/taro/rasklady/vybor"');
    expect(markup.indexOf('id="home-daily-title"')).toBeLessThan(markup.indexOf('id="practices"'));
  });

  test("states the AI mark of the guide in the same words as the game", () => {
    expect(markup).toContain("Абзацы проводника пишет ИИ.");
  });
});
