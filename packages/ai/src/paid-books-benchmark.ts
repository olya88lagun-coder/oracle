import { calculateMatrix } from "@oracle/core";
import { computeNatalChart } from "@oracle/core/natal";
import { completeWithTimeout, providerFailure } from "./generate";
import { fallbackChapter } from "./fallback";
import { buildChapterInputs, buildScenarioInput, type ChapterInput } from "./input";
import { buildNatalChapterInputs, type NatalChapterInput } from "./natal-input";
import { buildPrompt } from "./prompt";
import { buildNatalPrompt } from "./natal-prompt";
import { describeAnswer, extractJson, validateChapter, type ValidationFailure } from "./validate";
import { validateNatalChapter } from "./natal-validate";
import type { Prompt, ReportWriter } from "./writer";

export type PaidBookCase = { id: string; product: "matrix"; input: ChapterInput } | { id: string; product: "natal"; input: NatalChapterInput };

// Вымышленные карты, не связанные с аккаунтами и заказами. Для сценариев
// предыдущие главы фиксированы из резервного материала, а не из ответов конкурентов.
export function paidBookBenchmarkCases(fixtureCount: 1 | 3 | 5 = 5): PaidBookCase[] {
  const cases: PaidBookCase[] = [];
  const samples = [
    { year: 1991, month: 2, day: 3, utc: "1991-02-03T10:15:00Z", lat: 59.93, lon: 30.31 },
    { year: 1994, month: 7, day: 12, utc: "1994-07-12T05:40:00Z", lat: 43.25, lon: 76.95 },
    { year: 2000, month: 11, day: 21, utc: "2000-11-21T15:05:00Z", lat: 51.51, lon: -0.12 },
    // Високосный день, южное полушарие; другой возраст и почти экваториальная широта.
    { year: 1988, month: 2, day: 29, utc: "1988-02-29T18:20:00Z", lat: -33.87, lon: 151.21 },
    { year: 1970, month: 1, day: 1, utc: "1970-01-01T01:10:00Z", lat: 1.35, lon: 103.82 },
  ];
  for (const [i, sample] of samples.slice(0, fixtureCount).entries()) {
    const matrix = calculateMatrix({ year: sample.year, month: sample.month, day: sample.day });
    const inputs = buildChapterInputs(matrix);
    const fixed = inputs.map(fallbackChapter);
    const scenario = { ...buildScenarioInput(matrix, fixed.map(c => c.paragraphs?.[0] ?? "")), previousTakeaways: fixed.map(c => c.paragraphs?.at(-1) ?? "") };
    for (const input of [...inputs, scenario]) cases.push({ id: `fixture-${i + 1}/matrix/${input.chapter}`, product: "matrix", input });
    const chart = computeNatalChart({ instant: new Date(sample.utc), latitude: sample.lat, longitude: sample.lon, timeKnown: true });
    const natal = buildNatalChapterInputs(chart);
    const prose = natal.filter(c => c.chapter !== "scenario");
    for (const input of natal) cases.push({ id: `fixture-${i + 1}/natal/${input.chapter}`, product: "natal", input: input.chapter === "scenario" ? { ...input, previous: prose.map(c => c.intro), previousTakeaways: prose.map(c => c.material.at(-1) ?? "") } : input });
  }
  return cases;
}

export function benchmarkPrompt(item: PaidBookCase, failure?: ValidationFailure, rejected?: string, detail?: string): Prompt {
  return item.product === "matrix" ? buildPrompt(item.input, failure, rejected, detail) : buildNatalPrompt(item.input, failure, rejected, detail);
}

export function evaluateBenchmarkAnswer(item: PaidBookCase, raw: string) {
  const result = item.product === "matrix" ? validateChapter(item.input, raw) : validateNatalChapter(item.input, raw);
  return result.ok ? { accepted: true as const, reason: null } : { accepted: false as const, reason: result.reason, ...(result.detail ? { detail: result.detail } : result.reason === "length" ? { detail: JSON.stringify(describeAnswer(raw)) } : {}) };
}

// По умолчанию только первая попытка для сопоставимости. По явному выбору — до трёх
// с теми же исправляющими промптами, что в генераторе. Никогда не подставляем fallback.
type BenchmarkAttempt = { attempt: number; elapsedMs: number; chars: number; accepted: boolean; reason: string | null; detail?: string; raw: string };
export async function runPaidBookBenchmark(writer: ReportWriter, cases = paidBookBenchmarkCases(), timeoutMs = 60_000, maxAttempts: 1 | 2 | 3 = 1) {
  if (![1, 2, 3].includes(maxAttempts)) throw new Error("maxAttempts must be 1, 2 or 3");
  const rows = [];
  for (const item of cases) {
    const start = Date.now();
    const history: BenchmarkAttempt[] = [];
    let failure: ValidationFailure | undefined;
    let rejected: string | undefined;
    let detail: string | undefined;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const started = Date.now();
      try {
        const raw = await completeWithTimeout(writer, benchmarkPrompt(item, failure, rejected, detail), timeoutMs);
        const checked = evaluateBenchmarkAnswer(item, raw);
        history.push({ attempt, elapsedMs: Date.now() - started, chars: raw.length, ...checked, raw });
        if (checked.accepted) break;
        failure = checked.reason;
        rejected = raw;
        detail = checked.detail;
      } catch (error) {
        detail = undefined;
        history.push({ attempt, elapsedMs: Date.now() - started, chars: 0, accepted: false, reason: providerFailure(error), raw: "" });
      }
    }
    const last = history.at(-1)!;
    rows.push({ id: item.id, model: writer.model ?? writer.name, ...last, elapsedMs: Date.now() - start,
      firstPassAccepted: history[0]!.accepted,
      attempts: history.map(({raw, ...metadata}, i) => ({ ...metadata, ...(i < history.length - 1 ? { rejectedRaw: raw } : {}) })) });
  }
  return rows;
}

// Разрез по карте и продукту не позволяет усреднению скрыть слабый профиль.
export function summarizePaidBookProfiles(rows: readonly { id: string; accepted: boolean }[]) {
  const profiles = [...new Set(rows.map(row => row.id.split("/")[0]!))];
  return profiles.map(id => ({ id, products: (["matrix", "natal"] as const).map(product => {
    const selected = rows.filter(row => row.id.startsWith(`${id}/${product}/`));
    return { product, total: selected.length, accepted: selected.filter(row => row.accepted).length };
  }) }));
}


// Диагностика редактора, не оценка качества и не основание автоматически отклонять главы.
export function summarizePaidBookEditorial(rows: readonly { id: string; accepted: boolean; raw: string }[]) {
  const accepted = rows.filter(row => row.accepted);
  const groups = new Map<string, { id: string; text: string }[]>();
  const aspects = { interpretations: 0, belowPromptMinimum: 0, below160: 0, unparsedChapters: 0 };
  const scenarioTimes: { id: string; time: string | null }[] = [];
  for (const row of accepted) {
    const chapter = row.id.split("/").slice(1).join("/");
    let body = row.raw;
    if (chapter === "natal/aspects") {
      const parsed = extractJson(row.raw) as { aspects?: { text?: string }[] } | undefined;
      if (!Array.isArray(parsed?.aspects)) aspects.unparsedChapters++;
      else {
        const texts = parsed.aspects.map(item => item?.text).filter((value): value is string => typeof value === "string");
        for (const value of texts) {
          aspects.interpretations++;
          if (value.trim().length < 190) aspects.belowPromptMinimum++;
          if (value.trim().length < 160) aspects.below160++;
        }
        body = texts.join("\n");
      }
    } else if (chapter.endsWith("/scenario")) {
      const parsed = extractJson(row.raw) as Record<string, unknown> | undefined;
      if (parsed && typeof parsed.experiment === "string") {
        scenarioTimes.push({ id: row.id, time: parsed.experiment.match(/(?<!\d)(?:[01]?\d|2[0-3])[:.][0-5]\d(?!\d)/)?.[0] ?? null });
        body = Object.values(parsed).filter(value => typeof value === "string").join("\n");
      }
    }
    const group = groups.get(chapter) ?? [];
    group.push({ id: row.id, text: body });
    groups.set(chapter, group);
  }
  const repetition = [...groups].map(([chapter, group]) => {
    const index = new Map<string, Set<string>>();
    for (const { id, text } of group) {
      const words = text.toLowerCase().replace(/ё/g, "е").match(/[а-я]+/g) ?? [];
      for (let i = 0; i + 7 <= words.length; i++) {
        const phrase = words.slice(i, i + 7).join(" ");
        const ids = index.get(phrase) ?? new Set<string>();
        ids.add(id);
        index.set(phrase, ids);
      }
    }
    const shared = [...index].filter(([, ids]) => ids.size > 1).sort((a, b) => b[1].size - a[1].size || b[0].length - a[0].length);
    return { chapter, acceptedProfiles: group.length, repeatedSevenWordPhrases: shared.length, examples: shared.slice(0, 3).map(([phrase, ids]) => ({ phrase, profiles: [...ids] })) };
  });
  return { acceptedChapters: accepted.length, aspects, scenarioTimes, repetition };
}
