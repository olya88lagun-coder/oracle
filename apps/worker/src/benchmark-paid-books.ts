import { manualQA } from "./qa-budget";
import { createDeepSeekWriter, createGigaChatWriter, paidBookBenchmarkCases, runPaidBookBenchmark, summarizePaidBookProfiles, summarizePaidBookEditorial, type ReportWriter } from "@oracle/ai";
import { writeFile } from "node:fs/promises";

// Явный ручной запуск: только синтетические карты, без БД и без клиентских заказов.
const env = process.env;
const fixtureCount = env.BENCHMARK_FIXTURES ?? "1";
if (!["1", "3", "5"].includes(fixtureCount)) throw new Error("BENCHMARK_FIXTURES must be 1, 3 or 5");
const attemptCount = env.BENCHMARK_ATTEMPTS ?? "1";
if (attemptCount !== "1" && attemptCount !== "2") throw Error("At most one retry");
const maxAttempts = attemptCount === "2" ? 2 : 1;
const provider = env.BENCHMARK_PROVIDER;
if (provider !== "deepseek" && provider !== "gigachat") throw Error("Select one provider");
const useGiga = provider === "gigachat", useDeep = provider === "deepseek";
const credentials = [...(useGiga ? ["QA_GIGACHAT_AUTH_KEY"] : []), ...(useDeep ? ["QA_API_KEY", "QA_FOLDER_ID"] : [])];
for (const name of credentials) if (!env[name]) throw new Error(`Missing ${name}`);
if (useDeep && !/^[a-z0-9]+$/.test(env.QA_FOLDER_ID!)) throw new Error("Invalid QA_FOLDER_ID");
const sample = paidBookBenchmarkCases(fixtureCount === "5" ? 5 : fixtureCount === "3" ? 3 : 1)
  .find(row => row.id === env.BENCHMARK_CASE);
if (!sample) throw Error("BENCHMARK_CASE must name one synthetic chapter");
const cases = [sample];
const limitedFetch = manualQA("oracle", sample.id, useDeep ? "deepseek-v4.1-flash" : "GigaChat-2-Max");
type Usage = { promptTokens: number; completionTokens: number; requestsWithUsage: number; reasoningTokens: number; requestsWithReasoningUsage: number };
function tracker() {
  const totals: Usage = { promptTokens: 0, completionTokens: 0, requestsWithUsage: 0, reasoningTokens: 0, requestsWithReasoningUsage: 0 };
  const onUsage = (value: unknown) => {
    if (!value || typeof value !== "object") return;
    const usage = value as { prompt_tokens?: unknown; completion_tokens?: unknown; completion_tokens_details?: { reasoning_tokens?: unknown } };
    if (typeof usage.prompt_tokens !== "number" || typeof usage.completion_tokens !== "number") return;
    totals.promptTokens += usage.prompt_tokens;
    totals.completionTokens += usage.completion_tokens;
    totals.requestsWithUsage++;
    const reasoning = usage.completion_tokens_details?.reasoning_tokens;
    if (typeof reasoning === "number") {
      totals.reasoningTokens += reasoning;
      totals.requestsWithReasoningUsage++;
    }
  };
  return { totals, onUsage };
}
const giga = tracker(), deep = tracker();
const writers: [ReportWriter, Usage][] = [];
if (useGiga) writers.push([createGigaChatWriter({ authKey: env.QA_GIGACHAT_AUTH_KEY!, scope: env.GIGACHAT_SCOPE ?? "GIGACHAT_API_PERS", model: "GigaChat-2-Max", maxTokens: 5000, fetchFn: limitedFetch, onUsage: giga.onUsage }), giga.totals]);
if (useDeep) writers.push([createDeepSeekWriter({ apiKey: env.QA_API_KEY!, folderId: env.QA_FOLDER_ID!, maxTokens: 5000, fetchFn: limitedFetch, onUsage: deep.onUsage }), deep.totals]);
const reports = [];
for (const [writer, usage] of writers) {
  // Одна попытка по умолчанию; повторы включаются только явным параметром.
  const rows = await runPaidBookBenchmark(writer, cases, 60_000, maxAttempts);
  const products = [sample.product].map(product => {
    const selected = rows.filter(r => r.id.includes(`/${product}/`));
    return { product, accepted: selected.filter(r => r.accepted).length, total: selected.length };
  });
  if (!rows[0]?.accepted) process.exitCode = 1;
  const profiles = summarizePaidBookProfiles(rows);
  const firstPassRows = rows.map(row => ({id: row.id, accepted: row.firstPassAccepted}));
  const firstPass = { accepted: firstPassRows.filter(r => r.accepted).length, total: rows.length, profiles: summarizePaidBookProfiles(firstPassRows) };
  const requestCount = rows.reduce((sum, row) => sum + row.attempts.length, 0);
  const reasons: Record<string, number> = {};
  for (const row of rows) if (row.reason) reasons[row.reason] = (reasons[row.reason] ?? 0) + 1;
  const durations = rows.map(row => row.elapsedMs).sort((a,b) => a-b);
  const p95Ms = durations[Math.ceil(durations.length * 0.95) - 1];
  const settings = { maxTokens: 5000, maxAttempts, ...(writer.name === "yandex-ai-studio" ? { reasoningEffort: "low" } : {}) };
  const editorial = summarizePaidBookEditorial(rows);
  reports.push({ model: writer.model, settings, products, profiles, firstPass, requestCount, reasons, usage, p95Ms, editorial, rows });
  console.log(JSON.stringify({ model: writer.model, settings, products, profiles, firstPass, requestCount, reasons, usage, p95Ms, editorial: { aspects: editorial.aspects, scenarioTimes: editorial.scenarioTimes } }));
}
await writeFile(env.BENCHMARK_OUTPUT ?? "paid-books-benchmark-results.json", JSON.stringify({ date: new Date().toISOString(), fixtureCount, provider, reports }, null, 2), { mode: 0o600, flag: "wx" });
