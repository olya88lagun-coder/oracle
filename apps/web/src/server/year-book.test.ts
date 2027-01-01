import { describe, expect, test } from "vitest";
import { buildYearPdf } from "./year-pdf";
import { pdfAssetsDir } from "./pdf-assets";
import { monthPage, yearProfile } from "../lib/year-page";
import { buildYearBook } from "./year-book";
import { calendar, previewMonth } from "./year-calendar";

const now = new Date("2027-01-01T08:00:00Z");
describe("Мой 2027", () => {
  test.each(["1992-01-02", "2000-02-29", "1988-11-18", "1900-01-01"])("same sample and paid snapshot, %s", iso => {
    const profile = yearProfile(iso, now);
    const pages = buildYearBook(iso, now);
    expect(pages).toHaveLength(26);
    expect(new Set(pages.map(p => p.id)).size).toBe(26);
    expect(pages.filter(p => p.month)).toEqual(calendar.map((draft, i) => monthPage(profile, i + 1, draft)));
    expect(pages.every(p => p.source === "fallback" && p.paragraphs.every(Boolean))).toBe(true);
    expect(JSON.stringify(pages)).not.toMatch(/undefined|Анна|NaN/);
    expect(buildYearBook(iso, new Date("2028-03-04"))).toEqual(pages);
  });
  test("produces the promised PDF with all 12 months and no blank overflow pages", async () => {
    const birth = "1992-01-02";
    const pdf = await buildYearPdf(buildYearBook(birth, now), birth, pdfAssetsDir());
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1").match(/\/Type \/Page\b/g)).toHaveLength(27);
    const other = buildYearBook("1988-11-18", now);
    const january = other.find(p => p.month === 1)!;
    expect(january.paragraphs[2]).not.toEqual(buildYearBook(birth, now).find(p => p.month === 1)?.paragraphs[2]);
  }, 20_000);
  test("keeps calculated positions separate from the example", () => {
    const p = yearProfile("1992-01-02", now);
    expect(p).toMatchObject({ arcanum: 17, E: 3, D: 6, love: 6, money: 21, value: 5 });
    expect(buildYearBook("1988-11-18", now)[0]?.title).not.toBe(buildYearBook("1992-01-02", now)[0]?.title);
    expect(() => buildYearBook("1992-02-30", now)).toThrow();
    expect(previewMonth(new Date("2027-01-31T21:04:00Z"))).toBe(2);
  });
});
