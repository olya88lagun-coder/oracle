import { expect, test } from "@playwright/test";

test("home intent links include their visible titles in accessible names", async ({ page }) => {
  await page.goto("/");
  for (const title of ["Понять себя", "Обсудить отношения", "Рассмотреть выбор", "Практика на сегодня"]) {
    const link = page.getByRole("link", { name: title, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveText(title);
    await expect(page.getByRole("heading", { name: title, exact: true }).getByRole("link", { name: title, exact: true })).toBeVisible();
  }
});

test("home hero offers responsive artwork at high priority", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/");
  const hero = page.locator(".hero__art");
  await expect(hero.locator("source")).toHaveAttribute("srcset", /\/hero-480\.webp 480w/);
  await expect(hero.locator("img")).toHaveAttribute("fetchpriority", "high");
});
