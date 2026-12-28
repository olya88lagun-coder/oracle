import { SCENARIO_FIELDS } from "@oracle/core";
import { computeNatalChart, NATAL_CHAPTER_IDS } from "@oracle/core/natal";
import { describe, expect, test, vi } from "vitest";
import { fallbackNatalReport } from "./natal-fallback";
import { fallbackNatalChapter, generateNatalChapter, generateNatalReport } from "./natal-generate";
import { buildNatalChapterInputs, type NatalChapterInput } from "./natal-input";
import { buildNatalPrompt, NATAL_PROSE_LIMITS, natalProseLimits } from "./natal-prompt";
import { validateNatalChapter } from "./natal-validate";
import type { Prompt, ReportWriter } from "./writer";

// Москва, 7 марта 1990, 12:00 (09:00 UTC)
const chart = computeNatalChart({ instant: new Date("1990-03-07T09:00:00Z"), latitude: 55.7558, longitude: 37.6173, timeKnown: true });

const SENTENCE = "Положения этой главы могут складываться в единую картину, где одно усиливает другое, а напряжение подсказывает, на что стоит обратить внимание. ";
const prose = (paragraphs = 4, repeat = 3) => Array.from({ length: paragraphs }, (_, index) => (SENTENCE.repeat(repeat).trim() + ` Наблюдение ${index + 1}.`)).join("\n\n");
const SCENARIO = JSON.stringify({
  pattern: "Может повторяться привычка откладывать главное.",
  tension: "Напряжение — между желанием сделать и страхом ошибиться.",
  resource: "Опора — спокойная настойчивость.",
  blindSpot: "Легко не замечать собственную усталость.",
  turningPoint: "Остановиться и спросить, чего хочется на самом деле.",
  experiment: "Каждый вечер в 21:00, за столом, запишите одно чувство за день.",
  question: "Где я держу себя сильнее, чем нужно?",
});

function fakeWriter(answer: (input: NatalChapterInput) => string | Promise<string>): ReportWriter & { prompts: Prompt[] } {
  const writer = {
    name: "fake",
    prompts: [] as Prompt[],
    async complete(prompt: Prompt) {
      writer.prompts.push(prompt);
      return answer(JSON.parse(prompt.user) as NatalChapterInput);
    },
  };
  return writer;
}
// Глава об аспектах длиннее остальных: ей нужен ответ побольше
const goodAnswer = (input: NatalChapterInput) => (input.chapter === "scenario" ? SCENARIO : input.chapter === "work" ? `${prose(4)}\n\nОбсудите цену заказа и условия оплаты.` : input.chapter === "aspects" ? JSON.stringify({ aspects: input.aspectFacts!.map((_, i) => ({ id: i + 1, text: `В ситуации ${i + 1} может возникнуть желание согласиться сразу, хотя одновременно нужно обдумать условия. Попробуйте назвать одно условие и спросить, подходит ли оно собеседнику.` })) }) : prose(4));
const inputOf = (id: string) => buildNatalChapterInputs(chart).find((input) => input.chapter === id)!;

describe("buildNatalChapterInputs", () => {
  const inputs = buildNatalChapterInputs(chart);

  test("gives nine inputs in the fixed order, the scenario last with a draft instead of material", () => {
    expect(inputs.map((input) => input.chapter)).toEqual([...NATAL_CHAPTER_IDS]);
    const scenario = inputs.at(-1)!;
    expect(Object.keys(scenario.scenarioDraft ?? {}).sort()).toEqual([...SCENARIO_FIELDS].sort());
    expect(scenario.material).toEqual([]);
    expect(inputs[0]?.material.length).toBeGreaterThan(0);
    expect(inputs[0]?.title).toBe("Ядро");
  });

  test("carries no birth data: neither the date, the time, the place nor the coordinates", () => {
    const json = JSON.stringify(inputs);
    for (const forbidden of ["1990", "12:00", "09:00", "Москва", "55.75", "37.61", "Europe/"]) expect(json, forbidden).not.toContain(forbidden);
  });
});

describe("buildNatalPrompt", () => {
  test("states the rules and sends the input as JSON, with different answer formats for prose and the scenario", () => {
    const core = buildNatalPrompt(inputOf("core"));
    expect(JSON.parse(core.user)).toEqual({ ...inputOf("core"), material: inputOf("core").material.slice(0, -1), intro: expect.stringContaining("Гипотетическое знакомство") });
    expect(JSON.parse(core.user).intro).not.toBe(inputOf("core").intro);
    expect(core.system).toContain("на «вы»");
    expect(core.system).toContain("Нейтральный род");
    expect(core.system).toContain("Нельзя: предсказывать будущее");
    expect(core.system).toContain("Не упоминай дату, время и место рождения");
    expect(core.system).toContain(`${natalProseLimits("core").minParagraphs}–${natalProseLimits("core").maxParagraphs} абзацев`);
    const scenario = buildNatalPrompt(inputOf("scenario"));
    expect(scenario.system).toContain('"turningPoint"');
    expect(scenario.system).toContain("scenarioDraft");
  });

  test("asks for tendencies instead of facts, forbids remarks about missing data and gendered endings after «вас»", () => {
    const { system } = buildNatalPrompt(inputOf("love"));
    expect(system).toContain("не пиши, что данных нет");
    expect(system).toContain("Не утверждай факты о жизни человека");
    expect(system).toContain("«делает вас мягким»");
    expect(buildNatalPrompt(inputOf("scenario")).system).toContain("1–2 коротких предложения");
  });

  test("does not hand the model the filler phrases as an example and forbids them", () => {
    const { system } = buildNatalPrompt(inputOf("love"));
    expect(system).not.toContain("«часто», «стоит заметить»");
    expect(system).toContain("Не используй слова-связки и обобщения");
    expect(system).toContain("«Таким образом»");
    expect(system).toContain("Не заканчивай главу абзацем-итогом");
    expect(system).toContain("Не начинай предложения со слова «Важно»");
  });

  test("the depth chapter is told that the sign is shared by a generation, and the missing phrase is added instead of rejected", () => {
    expect(buildNatalPrompt(inputOf("depth")).system).toContain("общий для поколения");
    expect(buildNatalPrompt(inputOf("core")).system).not.toContain("Это глава об Уране");
    const added = validateNatalChapter(inputOf("depth"), prose());
    expect(added.ok && added.chapter.paragraphs?.[0]).toContain("общий для поколения");
    const already = validateNatalChapter(inputOf("depth"), `${prose(3)}\n\nЗнак Плутона общий для поколения, дом задаёт личное звучание.`);
    expect(already.ok && already.chapter.paragraphs?.join(" ").match(/общий для поколения/g)).toHaveLength(1);
  });

  test("the aspects chapter gets its own wider format and the order to cover every aspect", () => {
    const aspects = buildNatalPrompt(inputOf("aspects")).system;
    expect(aspects).toContain('"aspects"');
    expect(aspects).toContain("Разбери каждый аспект");
    expect(buildNatalPrompt(inputOf("core")).system).not.toContain("разбери каждый аспект");
    expect(natalProseLimits("aspects").maxChars).toBeGreaterThan(natalProseLimits("core").maxChars);
  });

  test("a retry after a too long scenario field says how long a field may be", () => {
    const hint = buildNatalPrompt(inputOf("scenario"), "length").system;
    expect(hint).toContain("одно из полей длиннее");
    expect(buildNatalPrompt(inputOf("core"), "length").system).toContain("посчитай абзацы и знаки");
  });

  test("a retry after filler words says what to remove", () => {
    expect(buildNatalPrompt(inputOf("core"), "filler").system).toContain("слова-связки");
  });

  test("a retry after gendered endings names the forms to avoid", () => {
    expect(buildNatalPrompt(inputOf("scenario"), "gendered").system).toContain("равнодушным");
  });
});

describe("validateNatalChapter", () => {
  const core = inputOf("core");

  test("accepts a chapter of the asked length and a complete scenario", () => {
    const ok = validateNatalChapter(core, prose());
    expect(ok.ok && ok.chapter).toMatchObject({ id: "core", source: "ai" });
    const scenario = validateNatalChapter(inputOf("scenario"), SCENARIO);
    expect(scenario.ok && Object.keys(scenario.chapter.scenario ?? {})).toHaveLength(SCENARIO_FIELDS.length);
  });

  test.each([
    ["too short", "Коротко.\n\nЕщё коротко.\n\nИ ещё.", "length"],
    ["too many paragraphs", prose(8, 2), "length"],
    ["markdown", `# Заголовок\n\n${prose(3)}`, "schema"],
    ["empty", "   ", "not_json"],
    ["a stop phrase", `${prose(3)}\n\nВас ждёт успех.`, "stop_words"],
    ["a remark that the data is missing", `${prose(3)}\n\nХотя информация о положении планет в этом доме отсутствует, можно предположить многое.`, "missing_data"],
    ["a remark that there is not enough data", `${prose(3)}\n\nДанных для вывода недостаточно, поэтому картина неполная.`, "missing_data"],
    ["a gendered adjective after «делает вас»", `${prose(3)}\n\nЭто делает вас мягким и внимательным собеседником.`, "gendered"],
    ["a gendered adjective after «быть»", `${prose(3)}\n\nВажно беречь силы, чтобы быть более эффективным в помощи другим.`, "gendered"],
    ["a gendered adjective after «оставайтесь»", `${prose(3)}\n\nНе оставайтесь равнодушным к своим границам.`, "gendered"],
    ["a gendered past tense after «вы»", `${prose(3)}\n\nВозможно, вы чувствовала усталость.`, "gendered"],
  ])("rejects a chapter that is %s", (_title, raw, reason) => {
    expect(validateNatalChapter(core, raw)).toMatchObject({ ok: false, reason });
  });

  test("the scenario may not talk about professions, a career or «your work»; other chapters may", () => {
    const withWork = JSON.stringify({ ...JSON.parse(SCENARIO), pattern: "Вы можете преуспеть в профессиях, связанных с заботой о людях." });
    expect(validateNatalChapter(inputOf("scenario"), withWork)).toEqual({ ok: false, reason: "occupation" });
    expect(validateNatalChapter(inputOf("scenario"), JSON.stringify({ ...JSON.parse(SCENARIO), tension: "Это заметно в вашей работе." }))).toEqual({ ok: false, reason: "occupation" });
    expect(validateNatalChapter(inputOf("scenario"), JSON.stringify({ ...JSON.parse(SCENARIO), pattern: "Вас привлекает работа, связанная с анализом и управлением финансами." }))).toEqual({ ok: false, reason: "occupation" });
    expect(validateNatalChapter(inputOf("scenario"), JSON.stringify({ ...JSON.parse(SCENARIO), experiment: "Семь дней подряд выполняйте одно простое действие." }))).toMatchObject({ ok: false, reason: "vague", detail: expect.any(String) });
    expect(validateNatalChapter(inputOf("work"), `${prose(3)}

Карьера и профессиональный путь связаны с десятым домом. Обсудите цену и условия оплаты.`).ok).toBe(true);
  });

  test("rejects the filler phrases from two on, and lets one through", () => {
    const one = `${prose(3)}

Стоит заметить, что отношения требуют внимания.`;
    expect(validateNatalChapter(core, one).ok).toBe(true);
    // второй оборот — в середине главы: последний абзац-итог убирается отдельно (dropRecap), а не считается штампом
    const two = `${prose(3)}

Стоит заметить, что отношения требуют внимания. Таким образом, картина складывается.

Впечатление при знакомстве можно проверить в разговоре.`;
    expect(validateNatalChapter(core, two)).toEqual({ ok: false, reason: "filler" });
    expect(validateNatalChapter(core, `${prose(3)}

Важно отметить одно. Следует отметить и другое.`)).toEqual({ ok: false, reason: "filler" });
  });

  test("rejects «Важно…» sentences from two on and three paragraphs that start with «Однако»", () => {
    expect(validateNatalChapter(core, `${prose(3)}

Важно присмотреться к этому положению.`).ok).toBe(true);
    expect(validateNatalChapter(core, `${prose(3)}

Однако важно помнить о границах.`)).toEqual({ ok: false, reason: "filler" });
    expect(validateNatalChapter(core, `${prose(3)}

Важно помнить о границах. Важно осознавать усталость.`)).toEqual({ ok: false, reason: "filler" });
    const however = `${prose(3)}

Однако это не всегда так.

Однако бывает иначе.

Однако стоит присмотреться.`;
    expect(validateNatalChapter(core, however)).toEqual({ ok: false, reason: "filler" });
  });

  test.each([
    "Вместе эти элементы создают образ человека, чьё ядро наполнено чувствами.",
    "Эти три элемента — Солнце, Луна и асцендент — формируют ядро личности.",
    "Такое сочетание знака и дома делает мышление многогранным.",
    "Сочетание Венеры и восьмого дома создаёт особую динамику.",
    "Эти два аспекта Марса работают вместе, формируя стиль действия.",
    "Ваш подход к любви сочетает в себе независимость и глубину.",
  ])("drops a recap as the last paragraph when the chapter stays within its limits: %s", (recap) => {
    const result = validateNatalChapter(core, `${prose(3)}

${recap}`);
    expect(result.ok && result.chapter.paragraphs).toHaveLength(3);
    expect(result.ok && result.chapter.paragraphs?.join(" ")).not.toContain(recap);
  });

  test("keeps the last paragraph when dropping the recap would make the chapter too short, and keeps an ordinary last paragraph", () => {
    const short = `${prose(1, 2)}

${prose(1, 2)} Второй пример отличается.

${"Эти три элемента формируют ядро личности. ".repeat(7).trim()}`;
    const kept = validateNatalChapter(core, short);
    expect(kept.ok && kept.chapter.paragraphs).toHaveLength(3);
    const ordinary = validateNatalChapter(core, `${prose(3)}

Асцендент в Раке добавляет мягкости при знакомстве.`);
    expect(ordinary.ok && ordinary.chapter.paragraphs).toHaveLength(4);
  });


  test("the aspects chapter may be longer than the others, and a short answer is still too short for it", () => {
    const long = prose(8, 3);
    expect(validateNatalChapter(core, long)).toMatchObject({ ok: false, reason: "length" });
    expect(validateNatalChapter(inputOf("aspects"), goodAnswer(inputOf("aspects"))).ok).toBe(true);
    expect(validateNatalChapter(inputOf("aspects"), "Коротко.\n\nЕщё.\n\nИ ещё.")).toMatchObject({ ok: false, reason: "schema" });
  });

  test("does not take things for the reader: «стать мощным инструментом», «стать основой»", () => {
    const text = `${prose(3)}\n\nЭто может стать мощным инструментом и основой для тёплых отношений.`;
    expect(validateNatalChapter(core, text).ok).toBe(true);
  });

  test("does not take neutral wording for gendered: nouns after «вас», the plural «вы чувствуете»", () => {
    const text = `${prose(3)}\n\nВ вас проявляется мягкость. Вы чувствуете усталость, поэтому важно беречь силы. Это делает вас способными к близости.`;
    expect(validateNatalChapter(core, text).ok).toBe(true);
  });

  test("rejects stock openings, repeated blocks and work without a money topic", () => {
    expect(validateNatalChapter(core, `Что если вы хотите начать разговор? ${prose(4)}`)).toEqual({ ok: false, reason: "filler" });
    expect(validateNatalChapter(core, `${prose(3)}\n\nСитуация уходит в перекос.`)).toEqual({ ok: false, reason: "filler" });
    expect(validateNatalChapter(core, `${prose(3)}\n\n${prose(1)}`)).toEqual({ ok: false, reason: "repeat" });
    expect(validateNatalChapter(inputOf("work"), prose(4))).toEqual({ ok: false, reason: "off_topic" });
    expect(validateNatalChapter(inputOf("work"), goodAnswer(inputOf("work"))).ok).toBe(true);
  });

  test("accepts a scenario whose values end with the stray «}» the model likes to add, and cleans it", () => {
    const raw = SCENARIO.replace('чего хочется на самом деле."', 'чего хочется на самом деле.}"').replace(/\?"/, '?}"');
    expect(raw).toContain("?}\"");
    const result = validateNatalChapter(inputOf("scenario"), raw);
    expect(result.ok).toBe(true);
    const scenario = result.ok ? result.chapter.scenario : undefined;
    expect(scenario?.question.endsWith("?")).toBe(true);
    expect(Object.values(scenario ?? {}).some((text) => text.includes("}"))).toBe(false);
  });

  test("rejects a scenario that is not JSON, lacks a field or has a question without a question mark", () => {
    const scenario = inputOf("scenario");
    expect(validateNatalChapter(scenario, "просто текст")).toEqual({ ok: false, reason: "not_json" });
    expect(validateNatalChapter(scenario, JSON.stringify({ pattern: "а" }))).toEqual({ ok: false, reason: "schema" });
    expect(validateNatalChapter(scenario, SCENARIO.replace(/\?"/, '."'))).toEqual({ ok: false, reason: "schema" });
  });
});

describe("проверка рассчитанных данных", () => {
  test("отклоняет ошибочный дом даже при корректном знаке", () => {
    const input = inputOf("depth");
    const pluto = input.facts!.find(f => f.name === "Плутон")!;
    const wrong = pluto.house === 11 ? 1 : 11;
    expect(validateNatalChapter(input, prose(3) + "\n\nПлутон в " + pluto.signIn + ", " + wrong + " дом.").ok).toBe(false);
  });
  test("проверяет знак, а не только номер дома", () => {
    const input = inputOf("core");
    const sun = input.facts!.find(f => f.name === "Солнце")!;
    const wrong = sun.signIn === "Раке" ? "Деве" : "Раке";
    expect(validateNatalChapter(input, prose(3) + "\n\nСолнце в " + wrong + ", " + sun.house + " дом.")).toMatchObject({ ok: false, reason: "chart_facts" });
  });
  test("аспекты должны совпадать целиком, включая орбис", () => {
    const input = inputOf("aspects");
    const correct = goodAnswer(input);
    expect(validateNatalChapter(input, correct).ok).toBe(true);
    const accepted = validateNatalChapter(input, correct);
    expect(accepted.ok && accepted.chapter.paragraphs?.slice(1, -1).map((p, i) => p.startsWith(input.aspectFacts![i]!))).toEqual(input.aspectFacts!.map(() => true));
    const changed = correct.replace("может возникнуть", "орбис 99,9° — может возникнуть");
    expect(validateNatalChapter(input, changed)).toMatchObject({ ok: false, reason: "chart_facts" });
    const missing = JSON.parse(correct); missing.aspects.pop();
    expect(validateNatalChapter(input, JSON.stringify(missing))).toMatchObject({ ok: false, reason: "missing_data", detail: expect.stringContaining("Пропущены ID") });
    const duplicate = JSON.parse(correct); duplicate.aspects.push(duplicate.aspects[0]);
    expect(validateNatalChapter(input, JSON.stringify(duplicate))).toMatchObject({ ok: false, reason: "repeat" });
    expect(validateNatalChapter(input, prose(6))).toMatchObject({ ok: false, reason: "schema" });
  });
  test("семидневный дневник не может предлагать запись раз в неделю", () => {
    const raw = JSON.stringify({ ...JSON.parse(SCENARIO), experiment: "Каждую неделю в 21:00 за столом записывайте пример." });
    expect(validateNatalChapter(inputOf("scenario"), raw)).toMatchObject({ ok: false, reason: "vague", detail: expect.any(String) });
  });
});

describe("generateNatalChapter", () => {
  test("without a writer the chapter is assembled from the texts", () => {
    const input = inputOf("mind");
    expect(fallbackNatalChapter(input)).toEqual({ id: "mind", source: "fallback", paragraphs: [input.intro, ...input.material] });
  });

  test("returns the model's chapter when the answer passes the check", async () => {
    const writer = fakeWriter(goodAnswer);
    const chapter = await generateNatalChapter(writer, inputOf("love"));
    expect(chapter.source).toBe("ai");
    expect(writer.prompts).toHaveLength(1);
  });

  test("tries three times, logs only sizes, then falls back", async () => {
    const writer = fakeWriter(() => "Секрет-ответ без абзацев.");
    const log = vi.fn();
    const chapter = await generateNatalChapter(writer, inputOf("love"), { log });
    expect(chapter.source).toBe("fallback");
    expect(writer.prompts).toHaveLength(3);
    expect(log).toHaveBeenCalledTimes(3);
    expect(log.mock.calls[0]?.[0]).toBe("natal chapter attempt rejected");
    expect(log.mock.calls[0]?.[1]).toMatchObject({ chapter: "love", attempt: 1, reason: "length" });
    expect(JSON.stringify(log.mock.calls)).not.toContain("Секрет-ответ без абзацев.");
  });

  test("after a rejected answer the next attempt says what was wrong, without quoting the answer", async () => {
    const answers = [`${prose(3)}\n\nЭто делает вас СЕКРЕТНЫМ.`, prose()];
    const writer = fakeWriter((input) => (input.chapter === "scenario" ? SCENARIO : (answers.shift() ?? prose())));
    const chapter = await generateNatalChapter(writer, inputOf("love"));
    expect(chapter.source).toBe("ai");
    expect(writer.prompts[0]?.system).not.toContain("Прошлый ответ отклонён");
    expect(writer.prompts[1]?.system).toContain("Прошлый ответ отклонён");
    expect(writer.prompts[1]?.system).toContain("окончания, выдающие пол читателя");
    expect(writer.prompts[1]?.system).not.toContain("СЕКРЕТНЫМ");
  });

  test("an error and a timeout of the provider fall back too, with the reason in the log", async () => {
    const log = vi.fn();
    const failing = fakeWriter(() => Promise.reject(new Error("503")));
    expect((await generateNatalChapter(failing, inputOf("mind"), { log, attempts: 2 })).source).toBe("fallback");
    const hanging = fakeWriter(() => new Promise<string>(() => undefined));
    expect((await generateNatalChapter(hanging, inputOf("mind"), { log, attempts: 1, timeoutMs: 5 })).source).toBe("fallback");
    expect(log.mock.calls.map((call) => (call[1] as { reason: string }).reason)).toEqual(["provider_error", "provider_error", "timeout"]);
  });
});

describe("generateNatalReport", () => {
  test("writes nine chapters, the scenario after the others and with the openings of the eight chapters", async () => {
    const writer = fakeWriter(goodAnswer);
    const chapters = await generateNatalReport(writer, chart);
    expect(chapters.map((chapter) => chapter.id)).toEqual([...NATAL_CHAPTER_IDS]);
    expect(chapters.every((chapter) => chapter.source === "ai")).toBe(true);
    const last = JSON.parse(writer.prompts.at(-1)?.user ?? "{}") as NatalChapterInput;
    expect(last.chapter).toBe("scenario");
    expect(last.previous).toHaveLength(8);
    expect(last.previousTakeaways).toEqual(chapters.slice(0, 8).map(c => c.paragraphs?.at(-1)));
    expect(last.previous?.every((text) => text.length > 0)).toBe(true);
  });

  test("a chapter that failed is assembled from the texts, the others stay written by the model", async () => {
    const writer = fakeWriter((input) => (input.chapter === "action" ? "плохо" : goodAnswer(input)));
    const chapters = await generateNatalReport(writer, chart, { attempts: 1 });
    expect(chapters.find((chapter) => chapter.id === "action")?.source).toBe("fallback");
    expect(chapters.find((chapter) => chapter.id === "core")?.source).toBe("ai");
  });

  test("without a writer it equals the plain fallback report", async () => {
    expect(await generateNatalReport(null, chart)).toEqual(fallbackNatalReport(chart));
  });

  test("writes at most `concurrency` chapters at once", async () => {
    let running = 0;
    let peak = 0;
    const writer = fakeWriter(async (input) => {
      running += 1;
      peak = Math.max(peak, running);
      await new Promise((resolve) => setTimeout(resolve, 5));
      running -= 1;
      return goodAnswer(input);
    });
    await generateNatalReport(writer, chart, { concurrency: 2 });
    expect(peak).toBe(2);
  });
});

describe("текст для читателя", () => {
  test("просит заново написать шаблонное начало, повторы и выдуманную историю семьи", () => {
    for (const opening of ["Представьте, что", "Вы готовы помочь помочь другу.", "От матери вы унаследовали любовь к порядку."]) {
      expect(validateNatalChapter(inputOf("core"), opening + " " + prose()).ok).toBe(false);
    }
  });
  test("возвращает главу о деньгах на доработку и принимает исправление", async () => {
    const writer = fakeWriter(() => prose());
    const input = inputOf("work");
    expect((await generateNatalChapter(writer, input, { attempts: 2 })).source).toBe("fallback");
    expect(writer.prompts[1]?.system).toContain("обсуди оплату");
    expect(validateNatalChapter(input, goodAnswer(input)).ok).toBe(true);
  });
  test("сохраняет связь сценария с картой при недоступности модели", async () => {
    const variants = new Set<string>();
    for (let month = 0; month < 12; month++) {
      const sample = computeNatalChart({ instant: new Date(Date.UTC(1990, month, 7, 8)), latitude: 55.7558, longitude: 37.6173, timeKnown: true });
      const chapters = await generateNatalReport(null, sample);
      const scene = chapters.at(-1)?.scenario;
      expect(scene?.pattern).toContain("Асцендент");
      expect(scene?.resource).toContain("Солнце");
      expect(scene?.tension).toContain("Луна");
      expect(scene?.question).toMatch(/\?$/);
      expect(JSON.stringify(chapters)).not.toMatch(/undefined|\[object Object\]/);
      variants.add(scene?.resource ?? "");
    }
    expect(variants.size).toBe(12);
  });
});

test("rejects broken quotation and a budget-only chapter before fallback", () => {
  expect(validateNatalChapter(inputOf("action"), "«Начнём. " + prose())).toEqual({ ok: false, reason: "punctuation" });
  expect(validateNatalChapter(inputOf("love"), "Когда я прихожду домой. " + prose())).toEqual({ ok: false, reason: "punctuation" });
  expect(validateNatalChapter(inputOf("work"), "Проверьте бюджет и расходы. " + prose())).toEqual({ ok: false, reason: "off_topic" });
});

test("core accepts seven meaningful paragraphs and reports exact length on rejection", () => {
  expect(validateNatalChapter(inputOf("core"), prose(7, 2)).ok).toBe(true);
  expect(validateNatalChapter(inputOf("core"), prose(8, 2))).toMatchObject({ok:false, reason:"length", detail:expect.stringContaining("получено 8 абз.")});
  expect(validateNatalChapter(inputOf("love"), prose(7, 2))).toMatchObject({ok:false, reason:"length"});
});


test("mind retries stay focused on Mercury and identify unsupported biography without logging the draft", () => {
  const input = inputOf("mind");
  expect(buildNatalPrompt(input, "off_topic").system).toContain("Перепиши главу с новой сцены");
  expect(buildNatalPrompt(input, "gendered").system).toContain("я могу выслушать");
  expect(validateNatalChapter(input, "На первой встрече вы слушали коллег. " + prose())).toMatchObject({ ok: false, reason: "off_topic", detail: expect.stringContaining("биографии") });
});


test("depth joins only a separate generational note to the opening and retains all its text", () => {
  const intro = prose(1, 2);
  const note = "Планеты Уран, Нептун и Плутон находятся в знаках, общих для целого поколения. Дом задаёт личное звучание.";
  const rest = prose(6, 2).split("\n\n").slice(1);
  const raw = [intro, note, ...rest].join("\n\n");
  const result = validateNatalChapter(inputOf("depth"), raw);
  expect(result.ok && result.chapter.paragraphs).toEqual([intro + " " + note, ...rest]);
  expect(validateNatalChapter(inputOf("depth"), [intro, "Это отдельное наблюдение.", ...rest].join("\n\n"))).toMatchObject({ ok: false, reason: "length" });
  expect(validateNatalChapter(inputOf("love"), raw)).toMatchObject({ ok: false, reason: "length" });
});

test("neutral questions about unspoken words and impersonal observations are not reader gender", () => {
  const neutral = "Что могло остаться невысказанным? Может казаться естественным, что разговор продолжится.";
  const raw = prose(3) + "\n\n" + neutral;
  const result = validateNatalChapter(inputOf("love"), raw);
  expect(result.ok && result.chapter.paragraphs?.at(-1)).toBe(neutral);
  expect(validateNatalChapter(inputOf("love"), raw + " Вам хочется остаться невысказанным?")).toMatchObject({ ok: false, reason: "gendered" });
  expect(validateNatalChapter(inputOf("love"), raw + " Вы можете казаться естественным, если согласны.")).toMatchObject({ ok: false, reason: "gendered" });
});

test("growth and scenario use the house for a conditional scene rather than copying sample exercises", () => {
  for (const [chapter, planet] of [["growth", "Юпитер"], ["scenario", "Луна"]] as const) {
    const input = inputOf(chapter);
    const a = buildNatalPrompt({ ...input, facts: [{ name: planet, sign: "Овен", signIn: "Овне", house: 2 }] });
    const b = buildNatalPrompt({ ...input, facts: [{ name: planet, sign: "Овен", signIn: "Овне", house: 11 }] });
    expect(JSON.parse(a.user).intro).toContain("покупку");
    expect(JSON.parse(b.user).intro).toContain("общем плане группы");
    expect(a.system).not.toContain("Каждый вечер в 21:00 за столом");
  }
});


test("natal scenario sends only individual motives, not the stock weekend, quote or exercise", () => {
  const input = inputOf("scenario");
  const payload = JSON.parse(buildNatalPrompt(input).user);
  expect(Object.keys(payload.scenarioDraft).sort()).toEqual(["pattern", "resource", "tension"]);
  expect(payload.scenarioDraft.pattern).not.toContain("В компании обсуждают выходные");
  expect(JSON.stringify(payload.scenarioDraft)).not.toContain("21:00");
  expect(JSON.stringify(payload.scenarioDraft)).not.toContain("с удовольствием приду");
  expect(input.scenarioDraft?.experiment).toContain("21:00");
});

test("mind, love, action and depth receive a chart-based scene and omit the fixed fallback exercise", () => {
  for (const [chapter, planet] of [["mind", "Меркурий"], ["love", "Венера"], ["action", "Марс"], ["depth", "Уран"]] as const) {
    const input = inputOf(chapter);
    const a = JSON.parse(buildNatalPrompt({ ...input, facts: [{ name: planet, sign: "Овен", signIn: "Овне", house: 2 }] }).user);
    const b = JSON.parse(buildNatalPrompt({ ...input, facts: [{ name: planet, sign: "Овен", signIn: "Овне", house: 11 }] }).user);
    expect(a.intro).toContain("покупку");
    expect(b.intro).toContain("общем плане группы");
    expect(a.material).toEqual(input.material.slice(0, -1));
  }
});


test("a noun's gender is not reader gender, but the actual malformed phrase is still rejected", () => {
  const input = inputOf("scenario");
  const value = JSON.parse(SCENARIO);
  const scenario = { ...value, pattern: "Если в разговоре энтузиазм мог остаться незамеченным, можно уточнить ожидания.", experiment: "Каждый день в 20:00 дома запишите одно пожелание и ответ." };
  expect(validateNatalChapter(input, JSON.stringify(scenario)).ok).toBe(true);
  expect(validateNatalChapter(input, JSON.stringify({ ...scenario, pattern: "Вам хочется остаться незамеченным, но можно уточнить ожидания." }))).toMatchObject({ ok: false, reason: "gendered" });
  expect(validateNatalChapter(input, JSON.stringify({ ...scenario, resource: "Можно включить фоновая музыка." }))).toMatchObject({ ok: false, reason: "punctuation" });
});


test("work does not confuse missing contract tasks with missing chart facts, and retries malformed JSON as prose", () => {
  const input = inputOf("work");
  const valid = prose(3) + "\n\nОбсудите цену и оплату задач, которые не указаны в первоначальном плане.";
  expect(validateNatalChapter(input, valid).ok).toBe(true);
  expect(validateNatalChapter(input, valid + " Положение планеты не указано.")).toMatchObject({ok:false, reason:"missing_data"});
  const broken = '{"paragraphs":["Это незаконченное значение]}';
  expect(validateNatalChapter(input, broken)).toMatchObject({ok:false,reason:"not_json"});
  const retry = buildNatalPrompt(input, "not_json", broken);
  expect(retry.system).toContain("Ответ — только текст главы");
  expect(retry.system).not.toContain('Ответ — только JSON-объект {"paragraphs"');
  expect(JSON.parse(retry.user).rejectedDraft).toBeUndefined();
  expect(validateNatalChapter(input, valid).ok).toBe(true);
});

test("aspect guard rejects actual categorical claims, investment advice and promised outcome, permits conditional observation", () => {
  const input = inputOf("aspects");
  const answer = JSON.parse(goodAnswer(input));
  const altered = (text: string) => JSON.stringify({aspects: answer.aspects.map((item: {id:number;text:string}, index: number) => index === 0 ? {...item,text} : item)});
  expect(validateNatalChapter(input, altered("Вы любите праздники и внимание публики, цените радость общения и вдохновение. Предложите организовать встречу и сравните реакции."))).toMatchObject({ok:false,reason:"off_topic",detail:expect.stringContaining("ID 1")});
  expect(validateNatalChapter(input, altered("Если хочется перемен, могут возникнуть сомнения в выборе. Рассмотрите нестандартное вложение средств, запишите результаты эксперимента."))).toMatchObject({ok:false,reason:"stop_words",detail:expect.stringContaining("вложении")});
  expect(validateNatalChapter(input, altered("Если возникает желание проявить инициативу, попробуйте согласовать условия. Предложить встречу для коллег — получите благодарность и новые знакомства."))).toMatchObject({ok:false,reason:"stop_words",detail:expect.stringContaining("не обещай")});
  expect(validateNatalChapter(input, altered("Если возникает желание проявить инициативу, может одновременно хотеться сохранить ясность условий. Назовите один вариант встречи и спросите о реакции. Запишите, какое предложение выбрали.")).ok).toBe(true);
});
