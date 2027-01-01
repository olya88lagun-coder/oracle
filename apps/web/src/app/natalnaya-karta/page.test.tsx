import { ACCEPTED_BATCHES, NATAL_HOUSE_PAGES, NATAL_PAGES } from "@oracle/content/natal";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, test, vi } from "vitest";
import { PUBLIC_PATHS } from "@/lib/seo";
import { ECLIPSE_PATH } from "./zatmeniya-2027/calendar";

// Страница читает вход и портрет: без базы и cookies проверяем разметку гостя и то, что у вошедшего портрет запрашивается по его id
const mocks = vi.hoisted(() => ({
  currentUser: vi.fn(),
  loadPortrait: vi.fn(),
  salesEnabled: vi.fn(() => false),
  isOwnerUser: vi.fn(async () => false),
}));
vi.mock("@/server/viewer", () => ({ currentUser: mocks.currentUser }));
vi.mock("@/server/db", () => ({ getDb: () => ({}) }));
vi.mock("@/server/profile-service", () => ({ loadPortrait: mocks.loadPortrait }));
vi.mock("@/server/payments-deps", () => ({ salesEnabled: mocks.salesEnabled }));
vi.mock("@/server/owner", () => ({ isOwnerUser: mocks.isOwnerUser }));

const { default: NatalPage, metadata } = await import("./page");

describe("/natalnaya-karta page", () => {
  let markup = "";
  beforeAll(async () => {
    mocks.currentUser.mockResolvedValue(null);
    markup = renderToStaticMarkup(await NatalPage());
  });

  test("a guest does not trigger a portrait lookup", () => {
    expect(mocks.loadPortrait).not.toHaveBeenCalled();
  });

  test("a signed-in person gets the portrait of their own id and the same empty form", async () => {
    mocks.currentUser.mockResolvedValue({ id: "11111111-1111-4111-8111-111111111111", displayName: "Аня" });
    mocks.loadPortrait.mockResolvedValue({ birthDate: { year: 1990, month: 3, day: 7 }, time: "12:05", place: { name: "Москва", latitude: 55.75, longitude: 37.62, zone: "Europe/Moscow" } });

    const signedIn = renderToStaticMarkup(await NatalPage());

    expect(mocks.loadPortrait).toHaveBeenCalledWith(expect.anything(), "11111111-1111-4111-8111-111111111111");
    expect(signedIn).toBe(markup);
  });

  test("has one main and exactly one h1 with the intro under it", () => {
    expect(markup.match(/<main/g)).toHaveLength(1);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    expect(markup).toContain('<header class="natal-intro"><p class="natal-free-intro__kicker">Бесплатный расчёт · без регистрации</p><h1>Натальная карта</h1><p>Введите дату, время и город рождения. Получите интерактивное колесо, положения планет и расшифровку Солнца, Луны и асцендента. Без предсказаний.</p>');
    const intro = markup.slice(markup.indexOf('<header class="natal-intro">'), markup.indexOf('</header>'));
    expect(intro).toContain(`href="${ECLIPSE_PATH}"`);
    expect(intro).toContain('href="/natalnaya-karta/solyar"');
    expect(markup.split(`href="${ECLIPSE_PATH}"`)).toHaveLength(2);
    expect(markup.indexOf(ECLIPSE_PATH)).toBeLessThan(markup.indexOf('class="natal-form"'));
  });

  test("puts the sprite once, then the calculator form, then the disclaimer", () => {
    expect(markup.match(/class="natal-sprite"/g)).toHaveLength(1);
    expect(markup.indexOf("natal-sprite")).toBeLessThan(markup.indexOf('class="natal-form"'));
    expect(markup.indexOf('class="natal-form"')).toBeLessThan(markup.indexOf("natal-disclaimer"));
    expect(markup).toContain('<p class="natal-disclaimer">Практики — инструмент самопознания, а не предсказание и не консультация.</p>');
    expect(markup.endsWith("</p></main>")).toBe(true);
  });

  test("links every open meaning page and the example in the server markup, so a crawler reaches them without a calculation", () => {
    for (const page of NATAL_PAGES.filter((item) => ACCEPTED_BATCHES.has(item.batch))) expect(markup, page.slug).toContain(`href="/natalnaya-karta/${page.slug}"`);
    expect(markup).toContain('href="/natalnaya-karta/primer"');
  });

  test("lists every open «planet in house» page above the sign catalog, grouped Sun, Moon, Venus, Mars", () => {
    const houses = NATAL_HOUSE_PAGES.filter((page) => ACCEPTED_BATCHES.has(page.batch));
    expect(houses).toHaveLength(12);
    const section = markup.slice(markup.indexOf('id="natal-houses-title"'), markup.indexOf('id="natal-catalog-title"'));
    expect(section).toContain(">Планеты в домах</h2>");
    for (const page of houses) expect(section, page.slug).toMatch(new RegExp(`href="/natalnaya-karta/${page.slug}">[^<]+ в ${page.house} доме</a>`));
    expect(section).toContain('href="/natalnaya-karta/venera-v-7-dome">Венера в 7 доме</a>');
    const order = ["Солнце", "Луна", "Венера", "Марс"].map((name) => section.indexOf(`>${name}</h3>`));
    expect(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1]!))).toBe(true);
  });

  test("is server-rendered as an empty form: no result yet", () => {
    expect(markup).not.toContain("natal-result");
    expect(markup).toContain("Рассчитать карту");
  });

  test("is open to search engines and keeps its canonical address", () => {
    expect(String(metadata.title)).toContain("Натальная карта онлайн бесплатно с расшифровкой");
    expect(String(metadata.description)).toContain("Бесплатно: колесо, планеты в знаках и домах, аспекты");
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.alternates?.canonical).toBe("/natalnaya-karta");
    expect(String(metadata.description)).not.toMatch(/предскажем|узнайте будущее|судьб/i);
  });

  test("is in the sitemap paths together with the pages of the accepted batches, and no others", () => {
    expect(PUBLIC_PATHS).toContain("/natalnaya-karta");
    // Кроме страниц значений в карте сайта — пример разбора, две страницы быстрых расчётов (асцендент, лунный знак) и словарь терминов
    const extra = ["/natalnaya-karta/primer", "/natalnaya-karta/ascendent", "/natalnaya-karta/lunnyy-znak", "/natalnaya-karta/slovar-terminov"];
    for (const path of extra) expect(PUBLIC_PATHS).toContain(path);
    const meaning = PUBLIC_PATHS.filter((path) => path.startsWith("/natalnaya-karta/") && !extra.includes(path));
    expect(meaning).toHaveLength([...NATAL_PAGES, ...NATAL_HOUSE_PAGES].filter((page) => ACCEPTED_BATCHES.has(page.batch)).length);
    expect(meaning).toContain("/natalnaya-karta/solntse-v-ovne");
    const closed = NATAL_PAGES.find((page) => !ACCEPTED_BATCHES.has(page.batch));
    if (closed) expect(PUBLIC_PATHS).not.toContain(`/natalnaya-karta/${closed.slug}`);
  });
});
