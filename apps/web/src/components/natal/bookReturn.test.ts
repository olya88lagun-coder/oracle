import { describe, expect, test } from "vitest";
import { savedProfileToInput, takeNatalSaveIntent } from "@/lib/natal-save";
import { bookDestination, bookPreview, rememberBook, takeBook } from "./bookReturn";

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

test("возврат в соляр сохраняет разные города, повторное чтение не выдаёт данные", () => {
  const storage = memory();
  const place = savedProfileToInput({
    date: input.date, time: input.time,
    place: { name: "Челябинск", latitude: 55.16, longitude: 61.43, zone: "Asia/Yekaterinburg" },
  }).city;
  const solar = { year: 2027, place };
  expect(rememberBook(storage, { ...book, solar })).toBe(true);
  expect(bookDestination(storage)).toBe("solar");
  expect(takeNatalSaveIntent(storage)).toBeNull();
  expect(takeBook(storage)).toEqual({ ...book, solar });
  expect(takeBook(storage)).toBeNull();
  for (const bad of [{ year: 1980, place }, { year: 2027, place: { ...place, latitude: 120 } }, { year: 2027, place: { ...place, zone: "Bad/Zone" } }]) {
    rememberBook(storage, { ...book, solar: bad });
    expect(bookDestination(storage)).toBeFalsy();
    expect(takeBook(storage)).toBeNull();
  }
});

test("the reading topic survives one login, unknown topics fall back to the recommendation", () => {
  const storage = memory();
  expect(rememberBook(storage, { ...book, topic: "mind" })).toBe(true);
  expect(takeBook(storage)?.topic).toBe("mind");
  expect(takeBook(storage)).toBeNull();
  rememberBook(storage, book);
  for (const [key, raw] of storage.data) storage.setItem(key, JSON.stringify({ ...JSON.parse(raw), topic: "unknown" }));
  expect(takeBook(storage)?.topic).toBeNull();
});

test("вход показывает только обложку и главу и не забирает заказ из вкладки", () => {
  const storage = memory();
  const preview = { sign: "leo", chapter: "mind" } as const;
  rememberBook(storage, { ...book, topic: "mind", preview });
  expect(bookPreview(storage)).toEqual(preview);
  expect(bookPreview(storage)).toEqual(preview);
  expect(takeBook(storage)).toEqual({ ...book, topic: "mind", preview });
  expect(bookPreview(storage)).toBeNull();
});

test("на странице входа неизвестные и просроченные данные не подменяют обложку", () => {
  const storage = memory();
  rememberBook(storage, { ...book, preview: { sign: "leo", chapter: "work" } });
  const [key, raw] = Array.from(storage.data.entries())[0]!;
  for (const override of [{ created: 0 }, { preview: { chapter: "unknown", sign: "/invalid.webp" } }]) {
    storage.setItem(key, JSON.stringify({ ...JSON.parse(raw), ...override }));
    expect(bookPreview(storage)).toBeNull();
  }
  expect(bookPreview(null)).toBeNull();
});
