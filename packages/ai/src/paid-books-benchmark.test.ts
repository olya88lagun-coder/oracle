import { expect, test } from "vitest";
import { buildNatalPrompt } from "./natal-prompt";
import { buildPrompt } from "./prompt";
import { benchmarkPrompt, evaluateBenchmarkAnswer, paidBookBenchmarkCases, runPaidBookBenchmark, summarizePaidBookProfiles } from "./paid-books-benchmark";

test("benchmark uses the five independent synthetic profiles for all 16 chapters and excludes birth identifiers", () => {
  const cases = paidBookBenchmarkCases();
  expect(cases).toHaveLength(80);
  expect(new Set(cases.map(c => c.id)).size).toBe(80);
  expect(cases.filter(c => c.product === "matrix")).toHaveLength(35);
  expect(cases.filter(c => c.product === "natal")).toHaveLength(45);
  for (const item of cases) {
    const prompt = benchmarkPrompt(item);
    expect(prompt.user).not.toMatch(/1991-02-03|1994-07-12|2000-11-21|1988-02-29|1970-01-01|59\.93|76\.95|51\.51|-33\.87|151\.21|103\.82/);
    expect(evaluateBenchmarkAnswer(item, "Неполный ответ").accepted).toBe(false);
  }
});

test("runner uses the same prompt, records rejection without a fallback and continues after a provider failure", async () => {
  const cases = paidBookBenchmarkCases().slice(0, 2);
  const seen: string[] = [];
  const rows = await runPaidBookBenchmark({ name: "mock", async complete(prompt) {
    seen.push(prompt.user);
    if (seen.length === 1) throw new Error("offline");
    return "Неполный ответ";
  } }, cases);
  expect(seen).toEqual(cases.map(c => benchmarkPrompt(c).user));
  expect(rows.map(r => r.accepted)).toEqual([false, false]);
  expect(rows[0]?.reason).toBe("provider_error");
  expect(rows[1]?.raw).toBe("Неполный ответ");
});

test("editorial guard addresses the real GigaChat pilot failures without loosening validation", () => {
  const cases = paidBookBenchmarkCases();
  const core = cases.find(c => c.id === "fixture-1/matrix/core")!;
  const depth = cases.find(c => c.id === "fixture-1/natal/depth")!;
  const scenario = cases.find(c => c.id === "fixture-1/natal/scenario")!;
  expect(benchmarkPrompt(core).system).toContain("важно понимать");
  expect(benchmarkPrompt(core).system).toContain("двумя возможными мотивами");
  expect(benchmarkPrompt(depth).system).toContain("Ровно пять обычных абзацев");
  expect(benchmarkPrompt(depth).system).toContain("никаких ###");
  expect(benchmarkPrompt(scenario).system).toContain("явное место");
  if (depth.product !== "natal" || scenario.product !== "natal" || core.product !== "matrix") throw new Error("wrong fixtures");
  expect(buildNatalPrompt(depth.input, "schema").system).toContain("Верни только обычный текст абзацами");
  expect(buildNatalPrompt(scenario.input, "schema").system).toContain("Верни только JSON по схеме");
  expect(buildPrompt(core.input, "filler").system).toContain("вместо них назови проверяемое действие");
});


test("profile selection preserves the original pilot and exposes each product separately", () => {
  const full = paidBookBenchmarkCases(5);
  expect(paidBookBenchmarkCases(1)).toEqual(full.slice(0, 16));
  expect(paidBookBenchmarkCases(3)).toEqual(full.slice(0, 48));
  const core = full.filter(c => c.input.chapter === "core");
  for (const product of ["matrix", "natal"]) expect(new Set(core.filter(c => c.product === product).map(c => benchmarkPrompt(c).user)).size).toBe(5);
  const rows = full.map(c => ({ id: c.id, accepted: c.id !== "fixture-4/natal/love" }));
  const summary = summarizePaidBookProfiles(rows);
  expect(summary).toHaveLength(5);
  expect(summary[3]).toEqual({id:"fixture-4",products:[{product:"matrix",total:7,accepted:7},{product:"natal",total:9,accepted:8}]});
  expect(summary[4]?.products.map(p => p.total)).toEqual([7,9]);
});

test("every paid chapter requires hypotheses, grounded motives and observable practice", () => {
  for (const item of paidBookBenchmarkCases()) {
    const system = benchmarkPrompt(item).system;
    expect(system).toContain("два возможных мотива");
    expect(system).toContain("карта не удостоверяет черты, профессию, отношения и историю");
    expect(system).toContain("как бы ты поступил");
  }
});
