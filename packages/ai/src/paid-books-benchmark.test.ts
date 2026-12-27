import { expect, test } from "vitest";
import { benchmarkPrompt, evaluateBenchmarkAnswer, paidBookBenchmarkCases, runPaidBookBenchmark } from "./paid-books-benchmark";

test("benchmark uses the same three synthetic cases for all 16 chapters and excludes birth identifiers", () => {
  const cases = paidBookBenchmarkCases();
  expect(cases).toHaveLength(48);
  expect(new Set(cases.map(c => c.id)).size).toBe(48);
  expect(cases.filter(c => c.product === "matrix")).toHaveLength(21);
  expect(cases.filter(c => c.product === "natal")).toHaveLength(27);
  for (const item of cases) {
    const prompt = benchmarkPrompt(item);
    expect(prompt.user).not.toMatch(/1991-02-03|1994-07-12|2000-11-21|59\.93|76\.95|51\.51/);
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
