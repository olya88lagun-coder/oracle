import { CHAPTER_IDS } from "@oracle/core";
import { describe, expect, test, vi } from "vitest";
import { fallbackChapter } from "./fallback";
import { completeWithTimeout, generateReport } from "./generate";
import { buildChapterInputs, buildScenarioInput } from "./input";
import { EXAMPLE_MATRIX, proseAnswer, SCENARIO_ANSWER } from "./testing";
import { validateChapter } from "./validate";
import type { Prompt, ReportWriter } from "./writer";

const isScenario = (prompt: Prompt) => JSON.parse(prompt.user).chapter === "scenario";

function writer(answer: (prompt: Prompt, call: number) => Promise<string>): ReportWriter & { calls: Prompt[] } {
  const calls: Prompt[] = [];
  return { name: "fake", calls, complete: async (prompt) => answer(prompt, calls.push(prompt)) };
}

function answer(prompt: Prompt): string {
  if (isScenario(prompt)) return SCENARIO_ANSWER;
  const input: import("./input").ChapterInput = JSON.parse(prompt.user);
  return input.arcana.map(a => `${a.name} (${a.number})`).join(", ") + ". Обсудите цену заказа. " + proseAnswer();
}

const good = (prompt: Prompt) => Promise.resolve(answer(prompt));

describe("generateReport", () => {
  test("without a writer builds all seven chapters from the blocks", async () => {
    const chapters = await generateReport(null, EXAMPLE_MATRIX);

    expect(chapters.map((chapter) => chapter.id)).toEqual([...CHAPTER_IDS]);
    expect(chapters.every((chapter) => chapter.source === "fallback")).toBe(true);
  });

  test("writes chapters with the model and the scenario last, from the openings of the others", async () => {
    const fake = writer(good);

    const chapters = await generateReport(fake, EXAMPLE_MATRIX);

    expect(chapters.every((chapter) => chapter.source === "ai")).toBe(true);
    expect(fake.calls).toHaveLength(7);
    expect(isScenario(fake.calls[6]!)).toBe(true);
    expect(JSON.parse(fake.calls[6]!.user).previous).toHaveLength(6);
  });

  test("retries a bad answer and keeps the model text when a later attempt passes", async () => {
    let core = 0;
    const fake = writer((prompt) => {
      if (JSON.parse(prompt.user).chapter !== "core") return good(prompt);
      core += 1;
      return Promise.resolve(core < 3 ? "не json" : answer(prompt));
    });

    const chapters = await generateReport(fake, EXAMPLE_MATRIX);

    expect(core).toBe(3);
    expect(chapters[0]!.source).toBe("ai");
  });

  test("falls back to the blocks after timeouts and never logs the answer text", async () => {
    const log = vi.fn();
    const slow = writer(() => new Promise(() => {}));

    const chapters = await generateReport(slow, EXAMPLE_MATRIX, { timeoutMs: 5, attempts: 2, log });

    expect(chapters.every((chapter) => chapter.source === "fallback")).toBe(true);
    expect(log).toHaveBeenCalledWith("chapter attempt rejected", expect.objectContaining({ reason: "timeout" }));
    expect(log).toHaveBeenCalledTimes(14);
  });

  test("writes the chapters one at a time by default and in parallel when asked", async () => {
    const run = async (concurrency?: number) => {
      let active = 0;
      let peak = 0;
      const fake = writer(async (prompt) => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 5));
        active -= 1;
        return answer(prompt);
      });
      const chapters = await generateReport(fake, EXAMPLE_MATRIX, { concurrency });
      return { peak, ids: chapters.map((chapter) => chapter.id) };
    };

    const sequential = await run();
    const parallel = await run(3);

    expect(sequential.peak).toBe(1);
    expect(parallel.peak).toBe(3);
    expect(parallel.ids).toEqual([...CHAPTER_IDS]);
  });

  test("logs only the size of a rejected answer", async () => {
    const log = vi.fn();
    const rambling = writer(() => Promise.resolve("Вот ваш разбор без всякого JSON, просто длинный текст"));

    await generateReport(rambling, EXAMPLE_MATRIX, { attempts: 1, log });

    expect(log).toHaveBeenCalledWith(
      "chapter attempt rejected",
      expect.objectContaining({ reason: "not_json", chars: 53 }),
    );
  });

  test("logs provider errors without the answer", async () => {
    const log = vi.fn();
    const broken = writer(() => Promise.reject(new Error("GigaChat responded 500")));

    await generateReport(broken, EXAMPLE_MATRIX, { attempts: 1, log });

    expect(log).toHaveBeenCalledWith("chapter attempt rejected", expect.objectContaining({ reason: "http_500" }));
  });
});

describe("fallbackChapter", () => {
  test("explains the positions in everyday language", () => {
    const [, task, love] = buildChapterInputs(EXAMPLE_MATRIX);

    const loveChapter = fallbackChapter(love!);
    expect(loveChapter.paragraphs![0]).toContain("Колесница (7)");
    expect(loveChapter.paragraphs![2]).toMatch(/сердце матрицы/i);
    expect(fallbackChapter(task!).paragraphs!.some((paragraph) => paragraph.includes("Колесо Фортуны (10)"))).toBe(true);
  });

  test("builds a scenario that passes the scenario schema", () => {
    const input = buildScenarioInput(EXAMPLE_MATRIX, []);
    const chapter = fallbackChapter(input);

    expect(chapter.source).toBe("fallback");
    expect(validateChapter(input, JSON.stringify(chapter.scenario)).ok).toBe(true);
  });
});

test("retries the affected chapter and passes the accepted opening to the final chapter", async () => {
  const fake = writer(async prompt => JSON.parse(prompt.user).chapter === "love" ? proseAnswer() : answer(prompt));
  const chapters = await generateReport(fake, EXAMPLE_MATRIX, { attempts: 2 });
  expect(chapters.filter(c => c.source === "fallback").map(c => c.id)).toEqual(["love"]);
  expect(fake.calls.filter(p => p.system.includes("Добавь только отсутствующие подписи"))).toHaveLength(1);
  const opening = JSON.parse(fake.calls.at(-1)!.user).previous[2];
  expect(opening).toContain("После ссоры вам хочется сразу всё выяснить.");
  expect(opening).not.toContain("Колесница (7)");
  expect(chapters[2]!.paragraphs![0]).toContain("Колесница (7)");
});

test("does not consume the request deadline while waiting for the shared provider slot", async () => {
  let enter!: () => void;
  const gate = new Promise<void>(resolve => { enter = resolve; });
  const active: ReportWriter = { name: "provider", complete: async () => "ok" };
  const queued: ReportWriter = {
    ...active,
    async runExclusive(task) { await gate; return task(active); },
  };
  const pending = completeWithTimeout(queued, { system: "", user: "" }, 5);
  await new Promise(resolve => setTimeout(resolve, 20));
  enter();
  await expect(pending).resolves.toBe("ok");
});

test("retry provides the rejected draft as data and preserves the chapter context", async () => {
  const fake = writer((prompt, call) => Promise.resolve(call === 1 ? "Короткий черновик" : answer(prompt)));
  const chapters = await generateReport(fake, EXAMPLE_MATRIX);
  expect(chapters[0]?.source).toBe("ai");
  expect(JSON.parse(fake.calls[1]!.user).rejectedDraft).toBe("Короткий черновик");
  expect(JSON.parse(fake.calls[1]!.user).chapter).toBe("core");
});

test("records disabled and rejected attempts without exposing raw text", async () => {
  const events: unknown[] = [];
  await generateReport(null, EXAMPLE_MATRIX, { onAttempt: event => events.push(event) });
  expect(events).toHaveLength(7);
  expect(events[0]).toMatchObject({ outcome: "disabled", reason: "provider_disabled" });
  events.length = 0;
  await generateReport({name: "mock", model: "GigaChat-2-Max", async complete() { throw new Error("private arbitrary text"); }}, EXAMPLE_MATRIX, { attempts: 1, onAttempt: event => events.push(event) });
  expect(events).toHaveLength(7);
  expect(events[0]).toMatchObject({ model: "GigaChat-2-Max", outcome: "rejected", reason: "provider_error" });
  expect(JSON.stringify(events)).not.toContain("private arbitrary text");
});
