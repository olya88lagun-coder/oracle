import { expect, test, type Page } from "@playwright/test";
import { signIn, uniqueName } from "./helpers";

// Цели Метрики (apps/web/src/lib/analytics.ts). Локально счётчик не грузится, поэтому подставляем свой window.ym и записываем
// вызовы в sessionStorage: так они переживают переход на страницу входа. Нужен dev:web; платные блоки — PAID_REPORTS=on, PAID_LILA=on
type Call = { goal: string; hasParams: boolean; params?: Record<string, string> };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("oracle-cookie-consent", "necessary");
    (window as unknown as { ym: (id: number, method: string, goal?: string, params?: unknown) => void }).ym = (_id, method, goal, params) => {
      if (method !== "reachGoal") return;
      const calls = JSON.parse(sessionStorage.getItem("test-goals") ?? "[]");
      calls.push({ goal, hasParams: params !== undefined, params: params as Record<string, string> | undefined });
      sessionStorage.setItem("test-goals", JSON.stringify(calls));
    };
  });
});

const goals = async (page: Page): Promise<Call[]> => page.evaluate(() => JSON.parse(sessionStorage.getItem("test-goals") ?? "[]"));
const names = async (page: Page) => (await goals(page)).map((call) => call.goal);

async function scrollThrough(page: Page, selector: string) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
}

test("the matrix funnel fires its goals with only the product and the price", async ({ page }) => {
  await page.goto("/matrica-sudby");
  await expect(async () => {
    await page.getByRole("textbox", { name: "Дата рождения" }).fill("1988-11-18");
    await page.getByRole("button", { name: "Рассчитать матрицу", exact: true }).first().click();
    await expect(page.locator("#report-offer-title")).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 25_000 });
  await scrollThrough(page, "#report-offer-title");
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(["matrix_calculated", "report_offer_view"]));

  await page.getByRole("link", { name: /Войти и купить разбор/ }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await names(page)).toEqual(expect.arrayContaining(["report_offer_click", "vk_login_start"]));
  // В параметрах только продукт и цена: ни даты рождения, ни почты
  for (const call of await goals(page)) {
    if (!call.hasParams) continue;
    expect(call.params).toEqual({ product: "matrix", price: 390 });
  }
});

test("the natal chart fires its calculated goal with the product and price, and share without personal data", async ({ page }) => {
  await page.goto("/natalnaya-karta");
  // Поля, заполненные до гидрации страницы, сбрасываются: повторяем, пока карта не построится
  await expect(async () => {
    await page.getByRole("textbox", { name: "Дата рождения" }).fill("1990-03-07");
    await page.getByLabel("Время рождения", { exact: true }).fill("12:00");
    const city = page.getByRole("combobox", { name: "Место рождения" });
    if ((await city.inputValue()) !== "Москва") {
      await city.fill("Москва");
      await page.getByRole("option", { name: "Москва" }).first().click({ timeout: 4000 });
    }
    await page.getByRole("button", { name: "Рассчитать карту" }).click({ timeout: 2000 });
    await expect(page.getByRole("heading", { name: "Ваша натальная карта" })).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 25_000 });
  await expect.poll(() => names(page)).toContain("natal_calculated");

  await page.getByRole("button", { name: "Поделиться" }).click();
  await expect.poll(() => names(page)).toContain("natal_share");

  await page.getByRole("link", { name: "Войти и сохранить" }).click();
  await expect(page).toHaveURL(/\/login/);
  expect(await names(page)).toContain("natal_save_click");
  const fired = await goals(page);
  expect(fired.find((call) => call.goal === "natal_calculated")?.params).toEqual({ product: "natal", price: 490 });
  // Сохранение и «Поделиться» без параметров: ни даты, ни времени, ни города
  for (const goal of ["natal_share", "natal_save_click"]) expect(fired.find((call) => call.goal === goal)?.hasParams).toBe(false);
});

test("the compatibility funnel has its own offer goals", async ({ page }) => {
  await page.goto("/sovmestimost");
  await expect(async () => {
    await page.getByLabel("Ваша дата рождения").fill("1988-11-18");
    await page.getByLabel("Дата рождения партнёра").fill("2000-01-01");
    await page.getByRole("button", { name: "Рассчитать совместимость" }).click();
    await expect(page.locator("#report-offer-title")).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 25_000 });
  await scrollThrough(page, "#report-offer-title");
  await expect.poll(() => names(page)).toEqual(expect.arrayContaining(["compat_calculated", "compat_offer_view"]));

  await page.getByRole("link", { name: /Войти и купить разбор/ }).click();
  await expect(page).toHaveURL(/\/login/);
  const fired = await names(page);
  expect(fired).toEqual(expect.arrayContaining(["compat_offer_click", "vk_login_start"]));
  // Предложение под совместимостью не засчитывается как предложение под матрицей
  expect(fired).not.toContain("report_offer_view");
  expect(fired).not.toContain("report_offer_click");
  for (const call of await goals(page)) {
    if (!call.hasParams) continue;
    expect(call.params).toEqual({ product: "compat", price: 390 });
  }
});

test("drawing a card and starting a Lila game fire their goals", async ({ page }) => {
  // У рубашек бесконечная анимация, Playwright ждал бы, пока они остановятся: на время выбора карты просим «меньше движения»
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/taro/karta-dnya");
  await expect(async () => {
    await page.getByRole("button", { name: "Карта 2" }).click();
    await expect(page.getByRole("heading", { level: 2, name: "Как прожить день" })).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 25_000 });
  expect(await names(page)).toContain("taro_draw");
  await page.emulateMedia({ reducedMotion: null });

  await page.goto("/lila/igra");
  await page.getByRole("textbox", { name: "Ваше намерение" }).fill("Почему мне трудно принять решение о работе?");
  await page.getByRole("button", { name: /^Играть/ }).click();
  await expect(page.locator(".game-intention")).toBeVisible();
  expect(await names(page)).toContain("lila_start");
  expect((await goals(page)).every((call) => !call.hasParams)).toBe(true);
});

test("a guest viewing the guide offer and heading to login fires two Lila offer goals without data", async ({ page }) => {
  await page.goto("/lila/igra?mode=guided");
  await scrollThrough(page, "#lila-offer-title");
  await expect.poll(async () => names(page)).toContain("lila_offer_view");

  await page.getByRole("link", { name: /Войти через VK · 490 ₽/ }).click();
  await expect(page).toHaveURL(/\/login/);
  const fired = await goals(page);
  expect(fired.map((call) => call.goal)).toContain("lila_login_click");
  expect(fired.map((call) => call.goal)).toContain("vk_login_start");
  expect(fired.find((call) => call.goal === "lila_login_click")?.params).toEqual({ product: "lila", price: 490 });
});

test("buying the guide with necessary cookies fires checkout goals but no paid goal", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await signIn(browser, uniqueName("Метрика"));
  await page.addInitScript(() => {
    localStorage.setItem("oracle-cookie-consent", "necessary");
    (window as unknown as { ym: (id: number, method: string, goal?: string, params?: unknown) => void }).ym = (_id, method, goal, params) => {
      if (method !== "reachGoal") return;
      const calls = JSON.parse(sessionStorage.getItem("test-goals") ?? "[]");
      calls.push({ goal, hasParams: params !== undefined, params });
      sessionStorage.setItem("test-goals", JSON.stringify(calls));
    };
  });
  await page.goto("/lila/igra?mode=guided");
  await page.getByRole("textbox", { name: "Ваше намерение" }).fill("Почему мне трудно принять решение о работе?");
  await page.getByRole("textbox", { name: "E-mail для чека" }).fill("test@example.ru");
  await page.getByRole("button", { name: "Перейти к оплате · 490 ₽" }).click();
  await expect(page).toHaveURL(/\/dev\/pay\//);
  const redirect = (await goals(page)).find((call) => call.goal === "checkout_redirect");
  expect(redirect?.params).toEqual({ product: "lila", price: 490 });

  await page.getByRole("button", { name: "Оплатить" }).click();
  await expect(page).toHaveURL(/\/lila\/igra$/, { timeout: 30_000 });
  const fired = await names(page);
  // Paid goals wait for SDK readiness (getClientID). A bare ym stub does not signal it; the HTTPS suite covers that path.
  expect(fired.filter((goal) => goal === "lila_paid")).toHaveLength(0);
  expect(fired).toContain("lila_offer_click");
  await context.close();
});

test("buying the report with necessary cookies emits neither a paid goal nor an analytics-ready open goal", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await signIn(browser, uniqueName("Метрика разбор"));
  await page.addInitScript(() => {
    localStorage.setItem("oracle-cookie-consent", "necessary");
    (window as unknown as { ym: (id: number, method: string, goal?: string, params?: unknown) => void }).ym = (_id, method, goal, params) => {
      if (method !== "reachGoal") return;
      const calls = JSON.parse(sessionStorage.getItem("test-goals") ?? "[]");
      calls.push({ goal, hasParams: params !== undefined, params });
      sessionStorage.setItem("test-goals", JSON.stringify(calls));
    };
  });
  await page.goto("/matrica-sudby");
  await page.getByRole("textbox", { name: "Дата рождения" }).fill("1988-11-18");
  await page.getByRole("button", { name: "Рассчитать матрицу" }).click();
  const offer = page.getByRole("region", { name: "Разбор всей матрицы — 390 ₽" });
  await offer.getByRole("textbox", { name: "E-mail для чека" }).fill("test@example.ru");
  await offer.getByRole("button", { name: "Купить разбор — 390 ₽" }).click();
  await expect(page).toHaveURL(/\/dev\/pay\//);
  await page.getByRole("button", { name: "Оплатить" }).click();
  await expect(page).toHaveURL(/\/portret\/razbor\/[0-9a-f-]{36}$/);

  // The report is ready, but necessary cookies and a bare ym function do not make analytics ready.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ваша книга Матрицы", { timeout: 60_000 });
  expect((await names(page)).filter((goal) => goal === "report_opened")).toHaveLength(0);
  expect((await names(page)).filter((goal) => goal === "report_paid")).toHaveLength(0);

  // Повторное открытие той же покупки в этом браузере не засчитывает продажу второй раз
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ваша книга Матрицы");
  const fired = await goals(page);
  expect(fired.filter((call) => call.goal === "report_paid")).toHaveLength(0);
  // Ни у продажи, ни у открытия нет параметров: ни дат, ни почты, ни номера покупки
  for (const call of fired.filter((c) => c.goal === "report_paid" || c.goal === "report_opened")) expect(call.hasParams).toBe(false);
  await context.close();
});
