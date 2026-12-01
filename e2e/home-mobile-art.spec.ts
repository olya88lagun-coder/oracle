import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

for (const width of [375, 390, 430, 759]) {
  test(`home illustrations remain visible and controls fit at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    if (width === 390) await page.screenshot({ path: testInfo.outputPath("home-mobile.png") });
    const art = page.locator(".hero__art");
    expect((await art.boundingBox())!.height).toBeGreaterThanOrEqual(280);
    const cards = page.locator(".home-practices .practice-card");
    await expect(cards).toHaveCount(6);
    for (const card of await cards.all()) {
      const image = card.locator("img");
      await image.scrollIntoViewIfNeeded();
      await expect(image).toBeVisible();
      await expect(image).toHaveJSProperty("complete", true);
      expect(await image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      const button = await card.locator(".practice-card__cta").boundingBox();
      const bounds = (await card.boundingBox())!;
      expect(button!.x).toBeGreaterThanOrEqual(bounds.x);
      expect(button!.x + button!.width).toBeLessThanOrEqual(bounds.x + bounds.width);
      expect(button!.y + button!.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width === 390) {
      await page.locator(".home-practices").screenshot({ path: testInfo.outputPath("practices-mobile.png") });
    }
  });
}
