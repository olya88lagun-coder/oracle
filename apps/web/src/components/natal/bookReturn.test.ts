import { describe, expect, test } from "vitest";
import { savedProfileToInput, takeNatalSaveIntent } from "@/lib/natal-save";
import { rememberBook, takeBook } from "./bookReturn";

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    data,
  };
}
const input = savedProfileToInput({
  date: "1990-03-07", time: "18:25",
  place: { name: "Москва", latitude: 55.75, longitude: 37.62, zone: "Europe/Moscow" },
});
const book = { input, choice: "second", topic: "love" } as const;

describe("natal book login", () => {
  test("restores the order once without a portrait save", () => {
    const storage = memory();
    expect(rememberBook(storage, book)).toBe(true);
    expect(takeNatalSaveIntent(storage)).toBeNull();
    expect(takeBook(storage)).toEqual(book);
    expect(takeBook(storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  test("discards stale, corrupt or invalid orders", () => {
    const storage = memory();
    rememberBook(storage, book);
    const [key, raw] = Array.from(storage.data.entries())[0]!;
    for (const value of ["{", JSON.stringify({ ...JSON.parse(raw), created: 0 }), JSON.stringify({ ...JSON.parse(raw), time: "27:00" })]) {
      storage.setItem(key, value);
      expect(takeBook(storage)).toBeNull();
      expect(storage.data.size).toBe(0);
    }
    expect(rememberBook(null, book)).toBe(false);
    expect(takeBook(null)).toBeNull();
  });
});
