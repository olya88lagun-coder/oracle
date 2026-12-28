import { expect, test, type Page } from "@playwright/test";
import { signIn, uniqueName } from "./helpers";

// Нужны PAYMENTS=fake, PAID_LILA=on и DEV_LOGIN=1 у сайта и запущенный воркер (pnpm dev:worker).
// Ключа GigaChat нет: абзацы отмечаются «none», итог собирается из запасных текстов
const INTENTION = "Почему мне трудно принять решение о работе?";

async function ownRoll(page: Page, value: number) {
  const group = page.getByRole("group", { name: "Что выпало на вашем кубике" });
  // Страница после оплаты может ещё гидратироваться: первый клик по «Играю со своим кубиком» тогда не срабатывает, поэтому повторяем
  await expect(async () => {
    if (!(await group.isVisible())) await page.getByRole("button", { name: "Играю со своим кубиком" }).click();
    await expect(group).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await group.getByRole("button", { name: `Выпало ${value}` }).click();
}

async function buy(page: Page, outcome: "Оплатить" | "Отменить") {
  await page.goto("/lila/igra?mode=guided");
  await page.getByRole("textbox", { name: "Ваше намерение" }).fill(INTENTION);
  await page.getByRole("textbox", { name: "E-mail для чека" }).fill("test@example.ru");
  await page.getByRole("button", { name: "Перейти к оплате · 490 ₽" }).click();
  await expect(page).toHaveURL(/\/dev\/pay\//);
  await page.getByRole("button", { name: outcome }).click();
}

test("a guest is offered to log in before buying the guide", async ({ page }) => {
  await page.goto("/lila/igra");
  await expect(page.getByRole("button", { name: "Играть без проводника" })).toBeVisible();
  await page.getByRole("group", { name: "Как играть" }).getByRole("button", { name: /С проводником/ }).click();
  await expect(page.getByRole("link", { name: /Войти через VK · 490 ₽/ })).toHaveAttribute("href", "/login?next=%2Flila%2Figra%3Fmode%3Dguided");
  await expect(page.getByText(/GigaChat, ПАО Сбербанк/)).toBeVisible();
});

test("a signed-in player buys the guide, plays ten moves and reads the conclusion", async ({ browser }) => {
  // Оплата, десять ходов и итог от воркера: под нагрузкой полного прогона общего лимита в 90 секунд не хватает
  test.setTimeout(180_000);
  const { context, page } = await signIn(browser, uniqueName("Проводник"));
  await buy(page, "Оплатить");
  await expect(page).toHaveURL(/\/lila\/igra$/, { timeout: 30_000 });
  await expect(page.locator(".game-intention")).toHaveText(INTENTION);

  await ownRoll(page, 6);
  // Ключа GigaChat нет: воркер отмечает абзац как «none», ожидание исчезает без ошибки
  await expect(page.getByText("Проводник пишет…")).toBeHidden({ timeout: 30_000 });
  for (let i = 0; i < 9; i += 1) await ownRoll(page, 1);
  await expect(page.getByText("10 ходов", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Завершить партию" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Завершить партию" }).click();
  await expect(page).toHaveURL(/\/portret\/lila\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  const book = page.getByRole("region", { name: "Книга Лилы" });
  await expect(book.getByRole("heading", { level: 2, name: "Книга моего пути" })).toBeVisible({ timeout: 60_000 });
  const chapterButtons = book.getByRole("navigation", { name: "Оглавление" }).getByRole("button");
  await expect(chapterButtons).toHaveCount(5);
  for (let i = 1; i <= 4; i++) {
    await chapterButtons.nth(i).click();
    await expect(book.locator(".lv-leaf h2")).toBeVisible();
    await expect(book.locator(".lv-copy")).not.toBeEmpty();
  }
  await expect(page.getByRole("link", { name: "Скачать PDF" })).toBeVisible();

  const gameId = new URL(page.url()).pathname.split("/").pop();
  const pdf = await page.request.get(`/api/lila/games/${gameId}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect(pdf.headers()["content-disposition"]).toContain("attachment");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");

  const { context: strangerContext, page: stranger } = await signIn(browser, uniqueName("Чужой"));
  expect((await stranger.goto(`/portret/lila/${gameId}`))?.status()).toBe(404);
  expect((await stranger.request.get(`/api/lila/games/${gameId}/pdf`)).status()).toBe(404);
  expect((await stranger.request.get(`/api/lila/games/${gameId}/conclusion`)).status()).toBe(404);
  await strangerContext.close();
  await context.close();
});

test("a canceled payment offers to try again and keeps the intention", async ({ browser }) => {
  const { context, page } = await signIn(browser, uniqueName("Отмена"));
  await buy(page, "Отменить");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Оплата не прошла");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Попробовать снова" }).click();
  await expect(page).toHaveURL(/\/dev\/pay\//);
  await context.close();
});

test("a player with an active game cannot buy another one", async ({ browser }) => {
  const { context, page } = await signIn(browser, uniqueName("Занят"));
  await page.goto("/lila/igra");
  await page.getByRole("textbox", { name: "Ваше намерение" }).fill(INTENTION);
  await page.getByRole("button", { name: "Играть без проводника" }).click();
  await expect(page.locator(".game-intention")).toHaveText(INTENTION);
  const response = await page.request.post("/api/purchases", {
    data: { product: "lila_session", email: "a@b.ru", intention: INTENTION },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(response.status()).toBe(409);
  await context.close();
});

test("a finished free game points to the guide for the conclusion and PDF", async ({ browser }) => {
  const { context, page } = await signIn(browser, uniqueName("Свободная"));
  await page.goto("/lila/igra");
  await page.getByRole("textbox", { name: "Ваше намерение" }).fill(INTENTION);
  await page.getByRole("button", { name: "Играть без проводника" }).click();

  // Завершить партию можно после десяти ходов
  await ownRoll(page, 6);
  for (let i = 0; i < 9; i += 1) await ownRoll(page, 1);
  await expect(page.getByText("10 ходов", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Завершить партию" }).first().click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Завершить партию" }).click();
  await expect(page.getByRole("heading", { name: "Следующая партия с проводником" })).toBeVisible();

  await page.goto("/portret");
  await page.getByRole("link", { name: "Открыть партию" }).first().click();
  await expect(page).toHaveURL(/\/portret\/lila\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("link", { name: "в новой игре с проводником" })).toHaveAttribute("href", "/lila/igra?mode=guided");
  await expect(page.getByRole("link", { name: "Скачать PDF" })).toHaveCount(0);
  await context.close();
});
