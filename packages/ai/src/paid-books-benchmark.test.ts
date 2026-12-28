import { expect, test } from "vitest";
import { buildNatalPrompt } from "./natal-prompt";
import { buildPrompt } from "./prompt";
import { benchmarkPrompt, evaluateBenchmarkAnswer, paidBookBenchmarkCases, runPaidBookBenchmark, summarizePaidBookProfiles, summarizePaidBookEditorial } from "./paid-books-benchmark";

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
    if (item.product === "natal" && item.input.chapter === "aspects") {
      expect(system).toContain("без любых астрологических подписей");
      expect(system).not.toContain("затем точная расчётная позиция");
    } else {
      expect(system).toContain("карта не удостоверяет черты, профессию, отношения и историю");
      expect(system).toContain("как бы ты поступил");
    }
  }
});


test("regression: work uses a conditional scene brief, not the autobiographical template", () => {
  for (const item of paidBookBenchmarkCases(5).filter(c => c.id.endsWith("/natal/work"))) {
    const prompt = benchmarkPrompt(item);
    expect(JSON.parse(prompt.user).intro).toContain("Гипотетическое предложение");
    expect(prompt.system).toContain("Если вам предложат");
    expect(evaluateBenchmarkAnswer(item, "Вы получили интересное предложение.\n\n" + "Обсудите цену и объём работы. ".repeat(20) + "\n\n" + "Назовите срок и условия оплаты. ".repeat(15))).toMatchObject({accepted:false,reason:"off_topic",detail:expect.stringContaining("биографии")});
  }
});

test("regression: aspect retry has no conflicting instruction to reproduce labels", () => {
  const item = paidBookBenchmarkCases().find(c => c.id === "fixture-1/natal/aspects")!;
  if (item.product !== "natal") throw new Error("wrong case");
  const prompt = buildNatalPrompt(item.input, "chart_facts");
  expect(prompt.system).toContain("никаких названий небесных тел");
  expect(prompt.system).not.toContain("точная расчётная позиция");
  const raw = JSON.stringify({aspects:[{id:1,text:"Луна помогает замечать настроение. ".repeat(6)}]});
  expect(evaluateBenchmarkAnswer(item, raw)).toMatchObject({accepted:false,reason:"chart_facts",detail:expect.stringContaining("повторены расчётные термины")});
});


test("opt-in retries preserve first-pass diagnostics and never replace rejected chapters with fallback", async () => {
  const item = paidBookBenchmarkCases(1).find(c => c.id.endsWith("/natal/aspects"))!;
  if (item.product !== "natal") throw new Error("wrong case");
  const failed = JSON.stringify({aspects:[{id:1,text:"Луна помогает замечать настроение. ".repeat(6)}]});
  const good = JSON.stringify({aspects:item.input.aspectFacts!.map((_, i) => ({id:i+1, text:`В ситуации ${i+1} может возникнуть желание согласиться сразу, хотя одновременно нужно обдумать условия. Попробуйте назвать одно условие и спросить, подходит ли оно собеседнику.`}))});
  let count = 0;
  const rows = await runPaidBookBenchmark({name:"mock", async complete(prompt) {
    if (++count === 1) return failed;
    expect(prompt.system).toContain("повторены расчётные термины");
    expect(JSON.parse(prompt.user).rejectedDraft).toBe(failed);
    return good;
  }}, [item], 60_000, 3);
  expect(count).toBe(2);
  expect(rows[0]).toMatchObject({accepted:true,firstPassAccepted:false,attempt:2,raw:good,attempts:[{accepted:false,reason:"chart_facts",rejectedRaw:failed},{accepted:true,reason:null}]});
  const exhausted = await runPaidBookBenchmark({name:"mock", async complete(){return failed;}}, [item], 60_000, 3);
  expect(exhausted[0]).toMatchObject({accepted:false,firstPassAccepted:false,attempt:3,raw:failed});
});

test("work selects JSON paragraphs on both first attempt and schema retry", () => {
  const item = paidBookBenchmarkCases(1).find(c => c.id.endsWith("/natal/work"))!;
  if (item.product !== "natal") throw new Error("wrong case");
  expect(benchmarkPrompt(item).system).toContain('{"paragraphs"');
  expect(buildNatalPrompt(item.input, "schema").system).toContain('{"paragraphs"');
  expect(benchmarkPrompt(item).system).not.toContain("Ответ — только текст главы");
});


test("editorial diagnostics count short aspects and flag cross-profile reuse without scoring prose", () => {
  const repeated = "Каждый вечер за столом запишите одну строку о результате.";
  const summary = summarizePaidBookEditorial([
    { id: "fixture-1/natal/scenario", accepted: true, raw: JSON.stringify({ experiment: repeated + " В 21:00." }) },
    { id: "fixture-2/natal/scenario", accepted: true, raw: JSON.stringify({ experiment: repeated + " В 18:30." }) },
    { id: "fixture-3/natal/scenario", accepted: false, raw: JSON.stringify({ experiment: repeated }) },
    { id: "fixture-1/natal/aspects", accepted: true, raw: JSON.stringify({ aspects: [{ text: "а".repeat(150) }, { text: "б".repeat(180) }, { text: "в".repeat(210) }] }) },
  ]);
  expect(summary.acceptedChapters).toBe(3);
  expect(summary.aspects).toEqual({ interpretations: 3, belowPromptMinimum: 2, below160: 1, unparsedChapters: 0 });
  expect(summary.scenarioTimes.map(row => row.time)).toEqual(["21:00", "18:30"]);
  expect(summary.repetition[0]).toMatchObject({ chapter: "natal/scenario", acceptedProfiles: 2, repeatedSevenWordPhrases: 4 });
  expect(summary.repetition[0]?.examples[0]?.profiles).toEqual(["fixture-1/natal/scenario", "fixture-2/natal/scenario"]);
});
