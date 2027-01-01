import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const seasonal = readFileSync(new URL("../components/HomeSeasonal.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./home-intents.css", import.meta.url), "utf8");

describe("home page density", () => {
  test("keeps the seasonal feature, quick routes and daily practices ahead of the catalogue", () => {
    const sections = [
      "<HomeSeasonal now={now} />",
      'className="home-intents"',
      'className="home-daily"',
      'className="stack home-practices"',
      '<ThreadPromo id="home-thread" />',
    ];
    for (const section of sections) expect(page).toContain(section);
    const positions = sections.map((section) => page.indexOf(section));
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(seasonal).toContain('className="home-seasonal"');
    expect(seasonal).toContain('<YearPromo context="home" id="home-year" />');
    expect(page).toContain("const now = new Date();");
    expect(page).toContain("<MoonTile data={buildMoonTile(now)} />");
    expect(page).toContain('href="/taro/karta-dnya"');
    expect(page).toContain('acceptedThreadPaths().length > 0 && <ThreadPromo');
    expect(css).toMatch(/\.home \.home-daily__grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    expect(css).toMatch(/\.home \.home-daily__grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.26fr\)\s+minmax\(0,\s*1fr\)/);
  });

  test("keeps the practice illustrations in the mobile catalogue", () => {
    expect(css).toContain("@media (max-width: 759px)");
    expect(css).toContain(".home-practices .practice-card__art");
    expect(css).not.toMatch(/\.home-practices \.practice-card__art\s*\{[^}]*display:\s*none/);
    expect(css).toContain(".home-practices .practice-card__body");
  });
});
