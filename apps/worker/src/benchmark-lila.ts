import { buildConclusionInputs, buildGuideInput, createGigaChatWriter, generateConclusion, generateGuideText } from "@oracle/ai";
import { lilaCellByNumber } from "@oracle/content/lila";
import { writeFile } from "node:fs/promises";
import { lilaBenchmarkFixtures } from "./lila-benchmark-fixtures";

// Ручной прогон: никаких обращений к БД, заказам или клиентским партиям.
const env = process.env;
if (!env.GIGACHAT_AUTH_KEY) throw new Error("Missing GIGACHAT_AUTH_KEY");
const usage = { promptTokens: 0, completionTokens: 0, requestsWithUsage: 0 };
const writer = createGigaChatWriter({ authKey: env.GIGACHAT_AUTH_KEY, scope: env.GIGACHAT_SCOPE ?? "GIGACHAT_API_PERS", model: "GigaChat-2-Max", maxTokens: 5000, fetchFn: fetch, onUsage(value: unknown) {
  const u = value as { prompt_tokens?: number; completion_tokens?: number } | null;
  if (typeof u?.prompt_tokens === "number" && typeof u?.completion_tokens === "number") {
    usage.promptTokens += u.prompt_tokens; usage.completionTokens += u.completion_tokens; usage.requestsWithUsage++;
  }
}});
const scenarios = [];
for (const fixture of lilaBenchmarkFixtures()) {
  const input = { intention: fixture.intention, moves: fixture.moves, cellOf: lilaCellByNumber };
  const rejects: unknown[] = [];
  const log = (message: string, extra: unknown) => { rejects.push({ message, extra }); };
  const started = Date.now();
  const opened = fixture.moves.map((move, index) => ({ move, index })).filter(({ move }) => !move.wasted);
  const chosen = [...new Set([opened[0]?.index, opened.at(-1)?.index].filter((i): i is number => i !== undefined))];
  const guides = [];
  for (const index of chosen) {
    const guide = buildGuideInput({ ...input, index });
    guides.push({ input: guide, text: await generateGuideText(writer, guide, { log }) });
  }
  const base = buildConclusionInputs(input);
  const chapters = await generateConclusion(writer, base, { log });
  const row = { id: fixture.id, intention: fixture.intention, facts: base.path.facts, moves: fixture.moves, guides, chapters, rejects, elapsedMs: Date.now() - started };
  scenarios.push(row);
  console.log(JSON.stringify({ id: row.id, guides: guides.filter(g => g.text !== null).length, guideTotal: guides.length, chapters: chapters.filter(c => c.source === "ai").length, chapterTotal: chapters.length, elapsedMs: row.elapsedMs, rejectedAttempts: rejects.length }));
}
const summary = { model: writer.model, chapters: scenarios.reduce((n,s) => n + s.chapters.filter(c => c.source === "ai").length,0), chapterTotal: scenarios.reduce((n,s) => n + s.chapters.length,0), guides: scenarios.reduce((n,s) => n + s.guides.filter(g => g.text !== null).length,0), guideTotal: scenarios.reduce((n,s) => n + s.guides.length,0), usage };
console.log(JSON.stringify(summary));
await writeFile(env.BENCHMARK_OUTPUT ?? "lila-benchmark.json", JSON.stringify({ summary, scenarios }, null, 2), { mode: 0o600, flag: "wx" });
