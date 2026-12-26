import { expect, test, type Page } from "@playwright/test";

async function expectResult(page: Page, id: string) {
  const title = page.locator("#" + id);
  await expect(title).toBeVisible();
  await expect(title).toBeFocused();
  await expect.poll(() => title.evaluate(node => {
    const top = node.getBoundingClientRect().top;
    return top >= 0 && top <= 150;
  })).toBe(true);
}

for (const width of [390, 1366]) {
  test.describe(`Numerology results at ${width}px`, () => {
    test.use({ viewport: { width, height: 844 } });
    for (const [card, id] of [
      ["Личный год 2027", "personal-year-result-title"],
      ["Квадрат Пифагора", "square-result-title"],
      ["Квадрат пары", "pair-result-title"],
    ] as const) {
      test(card, async ({ page }) => {
        await page.goto("/numerologiya");
        await page.getByLabel("Дата рождения", { exact: true }).fill("1990-03-07");
        await page.getByRole("button", { name: "Узнать число судьбы" }).click();
        await expect(page.getByText(/Для расчётов возьмём дату 07\.03\.1990/)).toBeVisible();
        await page.getByRole("link", { name: new RegExp("Бесплатно " + card) }).click();
        const pair = id === "pair-result-title";
        if (pair) {
          await expect(page.getByLabel("Ваша дата рождения")).toHaveValue("1990-03-07");
          await page.getByLabel("Дата рождения партнёра").fill("1992-06-18");
          await page.getByRole("button", { name: "Сравнить квадраты" }).click();
        }
        await expectResult(page, id);
        if (id === "personal-year-result-title") return;

        const name = pair ? "Узнать общий аркан бесплатно" : "Открыть мою Матрицу бесплатно";
        await page.getByRole("link", { name }).first().click();
        await expect(page).toHaveURL(pair ? /^https?:\/\/[^/]+\/sovmestimost$/ : /\/matrica-sudby$/);
        await page.goBack();
        await expectResult(page, id);
        await expect(page.locator('input[type="date"]').first()).toHaveValue("1990-03-07");
        if (pair) await expect(page.getByLabel("Дата рождения партнёра")).toHaveValue("1992-06-18");
      });
    }
  });
}
