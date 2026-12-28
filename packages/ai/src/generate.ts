import type { Matrix } from "@oracle/core";
import { fallbackChapter } from "./fallback";
import { buildChapterInputs, buildScenarioInput, type ChapterInput } from "./input";
import { buildPrompt } from "./prompt";
import { describeAnswer, validateChapter, type ValidationFailure } from "./validate";
import type { GeneratedChapter, Prompt, ReportWriter, GenerationAttempt } from "./writer";

export type GenerateLog = (message: string, extra: Record<string, unknown>) => void;
export type GenerateOptions = { timeoutMs?: number; attempts?: number; concurrency?: number; log?: GenerateLog; onAttempt?: (event: GenerationAttempt) => void };

export const GENERATION_TIMEOUT_MS = 60_000;
export const GENERATION_ATTEMPTS = 3;
// Бесплатный тариф GigaChat принимает один запрос за раз, поэтому по умолчанию главы пишутся по очереди
export const GENERATION_CONCURRENCY = 1;

export class TimeoutError extends Error {}

export function providerFailure(error: unknown): string {
  if (error instanceof TimeoutError) return "timeout";
  const message = error instanceof Error ? error.message : "";
  const http = /^(?:GigaChat|DeepSeek) (OAuth )?responded (\d{3})$/.exec(message);
  if (http) return (http[1] ? "oauth_http_" : "http_") + http[2];
  if (/^(?:GigaChat|DeepSeek) output truncated$/.test(message)) return "output_truncated";
  if (/^(?:GigaChat|DeepSeek) content filtered$/.test(message)) return "content_filtered";
  if (/^(?:GigaChat|DeepSeek) answer has no content$/.test(message)) return "empty_answer";
  if (message === "GigaChat OAuth answer has no token") return "oauth_invalid";
  return "provider_error";
}


// Сигнал отменяет запрос у провайдера; гонка с таймером страхует, если провайдер сигнал не слушает
export async function completeWithTimeout(writer: ReportWriter, prompt: Prompt, timeoutMs: number): Promise<string> {
  // Очередь общего writer не расходует тайм-аут самого HTTP-запроса.
  if (writer.runExclusive) return writer.runExclusive((active) => completeWithTimeout(active, prompt, timeoutMs));
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new TimeoutError());
    }, timeoutMs);
  });
  try {
    return await Promise.race([writer.complete(prompt, controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export async function generateChapter(writer: ReportWriter | null, input: ChapterInput, options: GenerateOptions = {}): Promise<GeneratedChapter> {
  if (!writer) {
    options.onAttempt?.({ chapter: input.chapter, attempt: 0, model: null, outcome: "disabled", reason: "provider_disabled", elapsedMs: 0 });
    return fallbackChapter(input);
  }
  const attempts = options.attempts ?? GENERATION_ATTEMPTS;
  let failure: ValidationFailure | undefined;
  let rejectedDraft: string | undefined;
  let detail: string | undefined;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const prompt = buildPrompt(input, failure, rejectedDraft, detail);
    const started = Date.now();
    let reason: string;
    let facts: ReturnType<typeof describeAnswer> = {};
    try {
      const raw = await completeWithTimeout(writer, prompt, options.timeoutMs ?? GENERATION_TIMEOUT_MS);
      const checked = validateChapter(input, raw);
      if (checked.ok) {
        options.onAttempt?.({ chapter: input.chapter, attempt, model: writer.model ?? writer.name, outcome: "accepted", reason: null, elapsedMs: Date.now() - started, ...describeAnswer(raw) });
        return checked.chapter;
      }
      reason = checked.reason;
      failure = checked.reason;
      detail = checked.detail;
      rejectedDraft = raw;
      facts = describeAnswer(raw);
    } catch (error) {
      detail = undefined;
      reason = providerFailure(error);
    }
    // Текст ответа в лог не пишется: в нём может оказаться то, что проверка как раз не пропустила; только размеры
    options.onAttempt?.({ chapter: input.chapter, attempt, model: writer.model ?? writer.name, outcome: "rejected", reason, ...(detail ? { detail } : {}), elapsedMs: Date.now() - started, ...facts });
    options.log?.("chapter attempt rejected", { chapter: input.chapter, writer: writer.name, model: writer.model, attempt, reason, ...(detail ? { detail } : {}), elapsedMs: Date.now() - started, fallback: attempt === attempts, ...facts });
  }
  return fallbackChapter(input);
}

const opening = (chapter: GeneratedChapter) => chapter.paragraphs?.[0] ?? "";

// Порядок результатов совпадает с порядком входа; одновременно идёт не больше `limit` задач
export async function mapLimited<T, R>(items: readonly T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), items.length) }, worker));
  return results;
}

export async function generateReport(writer: ReportWriter | null, matrix: Matrix, options: GenerateOptions = {}): Promise<GeneratedChapter[]> {
  const inputs = buildChapterInputs(matrix);
  const concurrency = options.concurrency ?? GENERATION_CONCURRENCY;
  const chapters: GeneratedChapter[] = [];
  if (concurrency === 1) {
    for (const input of inputs) chapters.push(await generateChapter(writer, { ...input, previous: chapters.map(opening).map(text => text.slice(0, 200)) }, options));
  } else {
    chapters.push(...await mapLimited(inputs, concurrency, input => generateChapter(writer, input, options)));
  }
  const scenario = await generateChapter(writer, { ...buildScenarioInput(matrix, chapters.map(opening)), previousTakeaways: chapters.map((chapter) => chapter.paragraphs?.at(-1) ?? "") }, options);
  return [...chapters, scenario];
}
