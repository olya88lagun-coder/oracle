import { ARCANA } from "@oracle/content";
import { validateChapter } from "./validate";
import { expect, test } from "vitest";
import { fallbackChapter } from "./fallback";
import { buildChapterInputs, buildScenarioInput } from "./input";
import { EXAMPLE_MATRIX } from "./testing";

test("a repeated arcanum block is not copied word for word into a later chapter", () => {
  const chapters = buildChapterInputs(EXAMPLE_MATRIX).map(fallbackChapter);
  const paragraphs = chapters.flatMap((chapter) => chapter.paragraphs ?? []).filter((text) => text.length > 120);
  expect(new Set(paragraphs).size).toBe(paragraphs.length);
});

test("every central arcanum gets its own usable experiment and question", () => {
  const questions = new Set<string>();
  for (const { number, name } of ARCANA) {
    const input = buildScenarioInput({ ...EXAMPLE_MATRIX, E: number }, []);
    const scenario = fallbackChapter(input).scenario!;
    expect(scenario.pattern).toContain(`${name} (${number})`);
    expect(validateChapter(input, JSON.stringify(scenario)).ok).toBe(true);
    expect(scenario.resource).not.toContain("помочь помочь");
    questions.add(scenario.question);
  }
  expect(questions.size).toBe(ARCANA.length);
});

test("identical positions explain two roles without repeating a free block", () => {
  const matrix = { ...EXAMPLE_MATRIX, A: 11, E: 11, love: 11, heart: 11, money: 11, F: 11, G: 11, H: 11, I: 11 };
  for (const input of buildChapterInputs(matrix)) {
    const text = fallbackChapter(input).paragraphs!.join(" ");
    expect(text).not.toMatch(/undefined|В перекосе:|В ресурсе:|Вы уже встречали/);
    for (const { name, number } of input.arcana) expect(text).toContain(`${name} (${number})`);
  }
});
