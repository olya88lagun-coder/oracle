import { expect, test } from "@playwright/test";
import { BASE_URL } from "./helpers";

test("public pages are indexable and private pages are not", async ({ page }) => {
  for (const path of ["/", "/matrica-sudby", "/matrica-sudby/arkan-11-sila", "/contacts"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index, follow");
  }
  for (const path of ["/privacy", "/consent", "/oferta"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, follow");
  }
  for (const path of ["/login", "/portret"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  }
});

test("robots.txt and sitemap.xml describe the public site", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  const sitemap = await (await request.get("/sitemap.xml")).text();

  expect(robots).toContain("Disallow: /api/");
  expect(robots).not.toContain("Disallow: /portret");
  expect(robots).toContain("Sitemap:");
  expect(sitemap).toContain("/contacts");
  expect(sitemap).not.toContain("/privacy");
  expect(sitemap).not.toContain("/consent");
  expect(sitemap).not.toContain("/oferta");
  expect(sitemap).toContain("/matrica-sudby/arkan-22-shut");
  expect(sitemap).not.toContain("/portret");
});

test("every page carries the disclaimer and the document links", async ({ page }) => {
  await page.goto("/contacts");
  const footer = page.locator("footer");

  await expect(footer).toContainText("не предсказания");
  await expect(footer.getByRole("link", { name: "Политика обработки данных" })).toBeVisible();
});

test("the cookie banner asks once and can be reopened from the footer", async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto(`${BASE_URL}/`);
  const banner = page.getByRole("dialog", { name: "Cookie" });

  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Мы используем cookie и Яндекс Метрику для аналитики");
  await banner.getByRole("button", { name: "Понятно" }).click();
  await expect(banner).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("oracle-cookie-consent"))).toBe("all");

  await page.reload();
  await expect(banner).toBeHidden();
  await page.getByRole("button", { name: "Настройки cookie" }).click();
  await expect(banner).toBeVisible();
  await context.close();
});

test("state-changing endpoints refuse requests from other sites", async ({ request }) => {
  for (const path of ["/api/consent", "/api/profile/birth-date", "/api/me/delete", "/api/auth/logout"]) {
    const response = await request.post(path, { headers: { origin: "https://evil.test" }, data: {} });
    expect(response.status(), path).toBe(403);
  }
});

test("the site has a favicon: icon links in the head and files that open", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
  for (const path of ["/favicon.ico", "/icon.svg", "/icon.png", "/apple-icon.png"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()["content-type"], path).toMatch(/^image\//);
  }
});
