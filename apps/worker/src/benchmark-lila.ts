import { manualQA } from "./qa-budget";
import { buildGuideInput, createGigaChatWriter, generateGuideText } from "@oracle/ai";
import { lilaCellByNumber } from "@oracle/content/lila";
import { writeFile } from "node:fs/promises";
import { lilaBenchmarkFixtures } from "./lila-benchmark-fixtures";

// Ручной прогон: никаких обращений к БД, заказам или клиентским партиям.
const env = process.env;
if (!env.QA_GIGACHAT_AUTH_KEY) throw new Error("Missing QA_GIGACHAT_AUTH_KEY");
const fixture = lilaBenchmarkFixtures().find(item => item.id === env.BENCHMARK_CASE);
if (!fixture) throw Error("BENCHMARK_CASE must name one synthetic Lila scenario");
const usage = { promptTokens: 0, completionTokens: 0, requestsWithUsage: 0 };
const writer = createGigaChatWriter({ authKey: env.QA_GIGACHAT_AUTH_KEY, scope: env.GIGACHAT_SCOPE ?? "GIGACHAT_API_PERS", model: "GigaChat-2-Max", maxTokens: 5000, fetchFn: manualQA("oracle", "lila/" + fixture.id, "GigaChat-2-Max"), onUsage(value: unknown) {
  const u = value as { prompt_tokens?: number; completion_tokens?: number } | null;
  if (typeof u?.prompt_tokens === "number" && typeof u?.completion_tokens === "number") {
    usage.promptTokens += u.prompt_tokens; usage.completionTokens += u.completion_tokens; usage.requestsWithUsage++;
  }
}});
const index = fixture.moves.findIndex(move => !move.wasted);
if (index < 0) throw Error("No playable move");
const guide = buildGuideInput({ intention:fixture.intention, moves:fixture.moves, cellOf:lilaCellByNumber, index });
const text = await generateGuideText(writer, guide, { log: () => {} });
const summary = { id:fixture.id, model:writer.model, accepted:text !== null, usage };
console.log(JSON.stringify(summary));
if (!summary.accepted) process.exitCode = 1;
await writeFile(env.BENCHMARK_OUTPUT ?? "lila-benchmark.json", JSON.stringify({summary, text}, null, 2), {mode:0o600, flag:"wx"});
