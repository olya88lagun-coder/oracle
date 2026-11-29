import { describe, expect, test } from "vitest";
import { calendarDays, clearPortraitDiary, diaryStorageKey, readPortraitDiary, savePortraitDay, weekPracticeDays } from "./portrait-day";

const validCards = new Set(["the-sun", "the-moon"]);
function memoryStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
}

describe("durable browser portrait diary", () => {
  test("keeps historical notes through gaps and isolates accounts", () => {
    const storage = memoryStorage();
    savePortraitDay(storage, "a", "2026-10-30", { card: "the-sun", note: "Моя мысль" }, validCards);
    savePortraitDay(storage, "a", "2026-11-29", { card: "the-moon" }, validCards);
    expect(readPortraitDiary(storage, "a", validCards).entries["2026-10-30"]?.note).toBe("Моя мысль");
    expect(Object.keys(readPortraitDiary(storage, "b", validCards).entries)).toEqual([]);
    clearPortraitDiary(storage, "b");
    expect(Object.keys(readPortraitDiary(storage, "a", validCards).entries)).toHaveLength(2);
    clearPortraitDiary(storage, "a");
    expect(readPortraitDiary(storage, "a", validCards).entries).toEqual({});
    expect(savePortraitDay(storage, "a", "2026-11-29", { card: "the-sun" }, validCards).ok).toBe(false);
    expect(storage.getItem(diaryStorageKey("a"))).toBeNull();
  });

  test("merges new saves with other days and keeps the first card for a day", () => {
    const storage = memoryStorage();
    savePortraitDay(storage, "a", "2026-11-28", { card: "the-sun" }, validCards);
    savePortraitDay(storage, "a", "2026-11-29", { note: "  Мой шаг  " }, validCards);
    savePortraitDay(storage, "a", "2026-11-28", { card: "the-moon", note: "Вчера" }, validCards);
    const { entries } = readPortraitDiary(storage, "a", validCards);
    expect(entries["2026-11-28"]).toEqual({ card: "the-sun", note: "Вчера" });
    expect(entries["2026-11-29"]).toEqual({ card: null, note: "Мой шаг" });
  });

  test("empty notes do not mark practice; clearing a note retains a drawn card", () => {
    const storage = memoryStorage();
    expect(savePortraitDay(storage, "a", "2026-11-29", { note: " " }, validCards).entries).toEqual({});
    savePortraitDay(storage, "a", "2026-11-29", { card: "the-sun", note: "мысль" }, validCards);
    expect(savePortraitDay(storage, "a", "2026-11-29", { note: "" }, validCards).entries["2026-11-29"]).toEqual({ card: "the-sun", note: "" });
  });

  test("validates dates, records, cards and note length without interpreting markup", () => {
    const storage = memoryStorage();
    storage.setItem(diaryStorageKey("a"), JSON.stringify({ version: 1, entries: { "2026-02-30": { card: "the-sun", note: "bad" }, "2026-11-29": { card: "unknown", note: "<script>text</script>" }, "2026-11-28": { card: "the-moon", note: "x".repeat(900) } } }));
    const { entries } = readPortraitDiary(storage, "a", validCards);
    expect(entries["2026-02-30"]).toBeUndefined();
    expect(entries["2026-11-29"]).toEqual({ card: null, note: "<script>text</script>" });
    expect(entries["2026-11-28"]?.note).toHaveLength(600);
  });

  test("reports blocked, corrupt and quota storage honestly without destroying unreadable history", () => {
    const storage = memoryStorage();
    storage.setItem(diaryStorageKey("a"), "corrupt");
    expect(savePortraitDay(storage, "a", "2026-11-29", { note: "new" }, validCards).ok).toBe(false);
    expect(storage.getItem(diaryStorageKey("a"))).toBe("corrupt");
    expect(readPortraitDiary(null, "a", validCards).ok).toBe(false);
    const full = { ...storage, getItem: () => null, setItem: () => { throw Error("quota"); } };
    expect(savePortraitDay(full, "a", "2026-11-29", { card: "the-sun" }, validCards).ok).toBe(false);
  });
});

describe("practice calendar", () => {
  test("uses Monday-first weeks, real leap days and month boundaries", () => {
    const feb = calendarDays("2024-02");
    expect(feb.slice(0, 4)).toEqual([null, null, null, "2024-02-01"]);
    expect(feb.filter(Boolean)).toHaveLength(29);
    expect(feb).toContain("2024-02-29");
    expect(calendarDays("2026-02").filter(Boolean)).toHaveLength(28);
    expect(calendarDays("2026-11")[6]).toBe("2026-11-01");
  });

  test("counts only this week's recorded days, excluding future and old days", () => {
    const entry = { card: "the-sun", note: "" };
    expect(weekPracticeDays({ "2026-11-22": entry, "2026-11-23": entry, "2026-11-29": entry, "2026-11-30": entry }, "2026-11-29")).toBe(2);
    expect(weekPracticeDays({ "2026-12-28": entry, "2027-01-01": entry }, "2027-01-01")).toBe(2);
  });
});
