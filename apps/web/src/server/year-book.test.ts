import { describe, expect, test } from "vitest";
import { buildYearPdf } from "./year-pdf";
import { pdfAssetsDir } from "./pdf-assets";
import { monthPage, yearProfile } from "../lib/year-page";
import { buildYearBook, selectYearEdition, YEAR_EDITION } from "./year-book";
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
  test("keeps the first edition and lets its owner read the revision without replacing it", () => {
    const birth = "1992-01-02";
    const current = buildYearBook(birth, now);
    const legacy = [{ ...current[0]!, id: "letter", title: "Первое издание" }, ...current.slice(1)];
    expect(selectYearEdition(legacy, birth).pages).toBe(legacy);
    expect(selectYearEdition(legacy, birth, "2")).toEqual({ pages: current, legacy: true, revised: true });
    expect(legacy[0]?.title).toBe("Первое издание");
    expect(selectYearEdition(current, birth, "2").pages).toBe(current);
    expect(current[0]?.id).toBe(YEAR_EDITION);
    expect(current.find(p => p.id === "money")?.paragraphs.join(" ")).toMatch(/6 000 ₽.*2 000 ₽.*1 200 ₽/);
    expect(current.at(-1)?.paragraphs.join(" ")).toContain(current[0]?.question);
  });
  test("offers the proofread text without changing previously saved copies", () => {
    const birth = "1992-01-02";
    const current = buildYearBook(birth, now);
    const prior = [{ ...current[0]!, id: "opening-2027-v2" }, ...current.slice(1)];
    expect(selectYearEdition(prior, birth).pages).toBe(prior);
    expect(selectYearEdition(prior, birth, "2").pages).toEqual(current);
    expect(prior[0]?.id).toBe("opening-2027-v2");
  });
  test("January has three distinct invitations and a separate monthly prompt", () => {
    const draft = calendar[0]!;
    const date = "1991-01-01";
    const page = monthPage(yearProfile(date, now), 1, draft);
    expect(buildYearBook(date, now).find(p => p.month === 1)).toEqual(page);
    expect(page.paragraphs[2]).toContain("в пятницу вечером или в субботу утром");
    expect(page.paragraphs[1]).toContain("Личный месяц 5");
    expect(page.paragraphs[5]).not.toMatch(/^Выберите/);
    expect(new Set(draft[3]).size).toBe(3);
  });
  test("each of the 108 exercises is distinct and the personal month restarts after nine", () => {
    const exercises = calendar.flatMap(d => [...d[3], ...d[4], ...d[5]]);
    expect(new Set(exercises).size).toBe(108);
    const months = buildYearBook("1992-01-02", now).filter(p => p.month);
    expect(months[0]?.paragraphs[1]).toContain("Личный месяц 6");
    expect(months[0]?.paragraphs[1]).toBe(months[9]?.paragraphs[1]);
    expect(months[0]?.paragraphs[5]).not.toBe(months[9]?.paragraphs[5]);
  });
  test("keeps calculated positions separate from the example", () => {
    const p = yearProfile("1992-01-02", now);
    expect(p).toMatchObject({ arcanum: 17, E: 3, D: 6, love: 6, money: 21, value: 5 });
    expect(buildYearBook("1988-11-18", now)[0]?.title).not.toBe(buildYearBook("1992-01-02", now)[0]?.title);
    expect(() => buildYearBook("1992-02-30", now)).toThrow();
    expect(previewMonth(new Date("2027-01-31T21:04:00Z"))).toBe(2);
  });
});
