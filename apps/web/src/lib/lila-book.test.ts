import { describe, expect, test } from "vitest";
import { bookCells } from "./lila-book";

const pause = { from: 0, landed: 0, to: 0, transition: "none", note: null } as const;
const snake = { from: 8, landed: 12, to: 8, transition: "snake", note: "Моя запись" } as const;

describe("Lila book artwork", () => {
  test("counts both ends of a snake and ignores pauses", () => {
    const book = bookCells([pause, snake, snake]);
    expect([...book.visits]).toEqual([[12, 2], [8, 2]]);
    expect(book.cover).toBe(8);
    expect(Object.values(book.chapters).every(n => book.visits.has(n))).toBe(true);
  });

  test("uses a valid illustration even before entering the board", () => {
    const book = bookCells([pause]);
    expect(book.visits.size).toBe(0);
    expect(book.cover).toBe(1);
    expect(Object.values(book.chapters)).toEqual([1, 1, 1, 1]);
  });
});
