import { expect, test } from "@playwright/test";

// Нужен только dev:web. Рекламные заходы VK приходят на /arkan-2027: из результата должен быть понятный бесплатный путь в матрицу

test("the 2027 arcanum result bridges into the free matrix with the date handed over", async ({ page }) => {
  await page.goto("/arkan-2027");
  await page.getByRole("textbox", { name: "Дата рождения" }).fill("1988-11-18");
  await page.getByRole("button", { name: "Узнать мой аркан 2027" }).click();

  const bridge = page.locator(".year-bridge");
  await expect(bridge.getByRole("heading", { name: "Он вырос из вашей матрицы" })).toBeVisible();
  // Три ключевые позиции названы, значения остаются в матрице
  const keys = bridge.getByRole("list", { name: "Три ключевые позиции" }).getByRole("listitem");
  await expect(keys).toHaveCount(3);
  await expect(keys.nth(0)).toContainText("Луна");
  await expect(keys.nth(1)).toContainText("Сила");
  await expect(keys.nth(2)).toContainText("Колесо Фортуны");
  // Дата в адрес не попадает
  expect(page.url()).not.toContain("1988");

  await bridge.getByRole("link", { name: "Рассчитать матрицу бесплатно" }).click();
  await expect(page).toHaveURL(/\/matrica-sudby$/);
  // Матрица сразу построена по переданной дате, повторно вводить её не нужно
  await expect(page.getByRole("region", { name: "Ваша матрица судьбы" }).getByRole("heading", { name: "Аркан 11, Сила" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Дата рождения" })).toHaveValue("1988-11-18");
  expect(page.url()).not.toContain("1988");
});

test("the paid offer and PDF sample are visible on a phone and the CTA opens the report details", async ({ page, request }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/arkan-2027");
  await page.getByLabel("Дата рождения", { exact: true }).fill("1988-11-18");
  await page.getByRole("button", { name: "Узнать мой аркан 2027" }).click();

  const offer = page.getByRole("complementary", { name: "Полный разбор Матрицы" });
  await expect(offer).toContainText("Семь глав");
  await expect(offer).toContainText("упражнение на 7 дней");
  await expect(offer).toContainText("скачать в PDF");
  const paidLink = offer.getByRole("link", { name: "Что входит в разбор за 390 ₽" });
  await expect(paidLink).toBeInViewport({ ratio: 1 });
  const sample = offer.getByRole("link", { name: /Посмотреть пример PDF/ });
  await expect(sample).toBeInViewport({ ratio: 1 });
  await expect(sample).toHaveAttribute("href", "/examples/matrix.pdf");
  await expect(sample).toHaveAttribute("target", "_blank");
  const pdf = await request.head("/examples/matrix.pdf");
  await expect(pdf).toBeOK();
  expect(pdf.headers()["content-type"]).toMatch(/^application\/pdf\b/);
  await expect(page.locator(".year-bridge")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await paidLink.click();
  await expect(page).toHaveURL(/\/matrica-sudby#report-offer-title$/);
  await expect(page.getByLabel("Дата рождения", { exact: true })).toHaveValue("1988-11-18");
  const heading = page.getByRole("heading", { name: "Разбор всей матрицы — 390 ₽" });
  await expect(heading).toBeInViewport({ ratio: 1 });
  await expect(heading).toBeFocused();
});
