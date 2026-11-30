import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";

const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("./home-intents.css", import.meta.url), "utf8");

describe("home page density", () => {
  test("marks the practice catalogue and groups seasonal offers", () => {
    expect(page).toContain('className="stack home-practices"');
    expect(page).toContain('className="home-promos"');
    expect(css).toMatch(/\.home-promos\s*>\s*:only-child\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  });

  test("uses compact practice cards on mobile without removing their content", () => {
    expect(css).toContain("@media (max-width: 759px)");
    expect(css).toContain(".home-practices .practice-card__art");
    expect(css).toMatch(/\.home-practices \.practice-card__art\s*\{[^}]*display:\s*none/);
    expect(css).toContain(".home-practices .practice-card__body");
  });
});
