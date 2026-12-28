import { LILA_CONCLUSION_CHAPTERS } from "@oracle/core";
import { completeWithTimeout, TimeoutError, type GenerateOptions } from "./generate";
import { fallbackConclusionChapter, type GeneratedConclusionChapter } from "./lila-fallback";
import { type buildConclusionInputs, type ConclusionInput, type GuideInput } from "./lila-input";
import { buildConclusionPrompt, buildGuidePrompt } from "./lila-prompt";
import { lilaRetryHint, validateConclusionChapter, validateGuideText, type LilaValidationFailure } from "./lila-validate";
import type { ReportWriter } from "./writer";

const GUIDE_TIMEOUT_MS = 25_000;
const GUIDE_ATTEMPTS = 2;
const CONCLUSION_TIMEOUT_MS = 60_000;
const CONCLUSION_ATTEMPTS = 3;

export async function generateGuideText(writer: ReportWriter | null, input: GuideInput, options: GenerateOptions = {}): Promise<string | null> {
  if (!writer) return null;
  const attempts = options.attempts ?? GUIDE_ATTEMPTS;
  let failure: LilaValidationFailure | undefined;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const prompt = buildGuidePrompt(input, failure ? lilaRetryHint(failure) : undefined);
    failure = undefined;
    let reason: string;
    try {
      const raw = await completeWithTimeout(writer, prompt, options.timeoutMs ?? GUIDE_TIMEOUT_MS);
      const checked = validateGuideText(raw, { cell: input.current.cell, note: input.current.note });
      if (checked.ok) return checked.text;
      reason = checked.reason;
      failure = checked.reason;
    } catch (error) {
      reason = error instanceof TimeoutError ? "timeout" : `error: ${String(error)}`;
    }
    // Текст ответа и вход в лог не пишутся: там намерение и записи игрока
    options.log?.("guide attempt rejected", { writer: writer.name, attempt, reason });
  }
  return null;
}

// Exact route facts come from the game engine, not the language model.
function routeLead(input: ConclusionInput): string {
  const first = input.visited[0]!;
  const last = input.visited.at(-1)!;
  const end = input.facts.reachedGoal ? `достигнута цель — клетка «${last.cell}»` : `последняя клетка — «${last.cell}»`;
  const transitions = new Map<string, { label: string; moves: number[] }>();
  for (const move of input.visited) {
    if (!move.passage || !move.from) continue;
    const label = `с клетки «${move.from}» на клетку «${move.cell}» (${move.passage})`;
    const item = transitions.get(label) ?? { label, moves: [] };
    item.moves.push(move.n);
    transitions.set(label, item);
  }
  const examples = [...transitions.values()].sort((a,b) => b.moves.length - a.moves.length).slice(0,2);
  return `Первая клетка — «${first.cell}»; ${end}.` + (examples.length ? ` Переходы на маршруте: ${examples.map(e => `${e.label}, ход${e.moves.length > 1 ? "ы" : ""} ${e.moves.join(", ")}`).join("; ")}.` : "");
}
async function generateChapter(writer: ReportWriter | null, input: ConclusionInput, options: GenerateOptions): Promise<GeneratedConclusionChapter> {
  // Без входа на поле фактические главы пишутся кодом: модель не должна выдумывать посещения.
  if (!writer || (!input.visited.length && (input.chapter === "path" || input.chapter === "repeats" || (input.chapter === "noticed" && !input.notes.length)))) return fallbackConclusionChapter(input);
  const attempts = options.attempts ?? CONCLUSION_ATTEMPTS;
  let failure: LilaValidationFailure | undefined;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const prompt = buildConclusionPrompt(input, failure ? lilaRetryHint(failure) : undefined);
    failure = undefined;
    let reason: string;
    try {
      const raw = await completeWithTimeout(writer, prompt, options.timeoutMs ?? CONCLUSION_TIMEOUT_MS);
      const checked = validateConclusionChapter(raw, { chapter: input.chapter, visited: input.visited, facts: input.facts, notes: input.notes, repeated: input.repeated });
      if (checked.ok) return { id: input.chapter, source: "ai", paragraphs: input.chapter === "path" && input.visited.length ? [routeLead(input), ...checked.paragraphs] : checked.paragraphs };
      reason = checked.reason;
      failure = checked.reason;
    } catch (error) {
      reason = error instanceof TimeoutError ? "timeout" : `error: ${String(error)}`;
    }
    options.log?.("conclusion chapter attempt rejected", { chapter: input.chapter, writer: writer.name, attempt, reason });
  }
  return fallbackConclusionChapter(input);
}

// Главы пишутся по очереди: бесплатный тариф GigaChat принимает один запрос за раз; последняя глава опирается на содержание прежних
export async function generateConclusion(writer: ReportWriter | null, base: ReturnType<typeof buildConclusionInputs>, options: GenerateOptions = {}): Promise<GeneratedConclusionChapter[]> {
  const chapters: GeneratedConclusionChapter[] = [];
  for (const id of LILA_CONCLUSION_CHAPTERS) {
    const earlier = id === "outcome" ? chapters.map((chapter) => chapter.paragraphs.join("\n\n")) : [];
    chapters.push(await generateChapter(writer, { ...base[id], earlier }, options));
  }
  return chapters;
}
