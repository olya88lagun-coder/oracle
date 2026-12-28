import { describe, expect, test } from "vitest";
import { buildChapterInputs, buildScenarioInput } from "./input";
import { buildPrompt } from "./prompt";
import { EXAMPLE_MATRIX, proseAnswer, SCENARIO_ANSWER } from "./testing";
import { checkArcana, concreteExperiment, experimentFailure, investmentAdvice, describeAnswer, readerGenderFailure, validateChapter } from "./validate";

const labels = "Луна (18), Сила (11). ";
const core = buildChapterInputs(EXAMPLE_MATRIX)[0]!;
const scenario = buildScenarioInput(EXAMPLE_MATRIX, []);

describe("validateChapter", () => {
  test("accepts prose wrapped in a code fence and trims it", () => {
    const result = validateChapter(core, "```json\n" + labels + proseAnswer() + "\n```");

    expect(result.ok && result.chapter.id).toBe("core");
    expect(result.ok && result.chapter.source).toBe("ai");
    expect(result.ok && result.chapter.paragraphs).toHaveLength(4);
  });

  test("accepts paragraphs that contain raw line breaks and tabs inside the JSON strings", () => {
    const paragraph = labels + "а".repeat(200);
    const raw = `{"paragraphs": ["${paragraph}\n${paragraph}", "${"б".repeat(300)}\t${"б".repeat(300)}", "${"в".repeat(400)}"]}`;

    const result = validateChapter(core, raw);

    expect(result.ok && result.chapter.paragraphs).toEqual([`${paragraph}\n${paragraph}`, `${"б".repeat(300)}\t${"б".repeat(300)}`, "в".repeat(400)]);
  });

  test("keeps escaped quotes and backslashes while repairing line breaks", () => {
    const raw = `{"paragraphs": ["${labels}${"а".repeat(400)} \\"цитата\\" и слеш \\\\\n${"а".repeat(400)}", "${"б".repeat(400)}", "${"в".repeat(400)}"]}`;

    const result = validateChapter(core, raw);

    expect(result.ok && result.chapter.paragraphs?.[0]).toContain('"цитата" и слеш \\');
  });

  test("describes a rejected answer by size and edges without keeping the text", () => {
    const facts = describeAnswer(proseAnswer(2, 8));

    expect(facts).toMatchObject({ paragraphs: 2, textChars: expect.any(Number), chars: expect.any(Number) });
    expect(facts).not.toHaveProperty("head");
    expect(facts).not.toHaveProperty("tail");
    expect(describeAnswer("просто текст")).toEqual({ chars: 12, paragraphs: 1, textChars: 12 });
  });

  test("accepts plain text paragraphs separated by blank lines, with the model's own quotes", () => {
    const first = `Луна (18). Аркан 11 Сила — это "тихая сила" и мягкая настойчивость. ${"а".repeat(500)}`;
    const raw = [first, "б".repeat(400), "в".repeat(400)].join("\n\n");

    const result = validateChapter(core, raw);

    expect(result.ok && result.chapter.paragraphs).toEqual([first, "б".repeat(400), "в".repeat(400)]);
  });

  test("takes single line breaks as paragraph breaks when there are no blank lines", () => {
    const result = validateChapter(core, [labels + "а".repeat(400), "б".repeat(400), "в".repeat(400)].join("\n"));

    expect(result.ok && result.chapter.paragraphs).toHaveLength(3);
  });

  test("joins lines of one paragraph that the model wrapped", () => {
    const wrapped = `${labels}${"а".repeat(200)}\n${"а".repeat(200)}`;
    const raw = [wrapped, "б".repeat(400), "в".repeat(400)].join("\n\n");

    const result = validateChapter(core, raw);

    expect(result.ok && result.chapter.paragraphs?.[0]).toBe(`${labels}${"а".repeat(200)} ${"а".repeat(200)}`);
  });

  test.each([
    ["an empty answer", "  \n ", "not_json"],
    ["broken JSON", '{"paragraphs": ["а" "б"]}', "not_json"],
    ["one block of text", "а".repeat(1600), "length"],
    ["a markdown heading", ["# Глава 1", "б".repeat(500), "в".repeat(500), "г".repeat(500)].join("\n\n"), "schema"],
    ["a bullet list", ["- " + "а".repeat(400), "- " + "б".repeat(400), "- " + "в".repeat(400)].join("\n"), "schema"],
    ["bold text", ["**Личность** " + "а".repeat(400), "б".repeat(400), "в".repeat(400)].join("\n\n"), "schema"],
  ])("rejects a plain-text chapter with %s", (_case, raw, reason) => {
    expect(validateChapter(core, raw)).toEqual({ ok: false, reason });
  });

  test.each([
    ["no paragraphs", JSON.stringify({ text: "…" }), "schema"],
    ["an empty paragraph", JSON.stringify({ paragraphs: ["a", " ", "b"] }), "schema"],
    ["two paragraphs", proseAnswer(2, 8), "length"],
    ["too short", proseAnswer(3, 2), "length"],
    ["too long", proseAnswer(5, 6), "length"],
    ["a stop phrase", JSON.stringify({ paragraphs: ["Вам суждено. " + "а".repeat(500), "б".repeat(500), "в".repeat(500)] }), "stop_words"],
  ])("rejects prose with %s", (_case, raw, reason) => {
    expect(validateChapter(core, raw)).toEqual({ ok: false, reason });
  });

  test("rejects a scenario experiment without a time and a place, and a chapter that copies the source", () => {
    const vague = { ...JSON.parse(SCENARIO_ANSWER), experiment: "Семь дней подряд записывать одно чувство за день." };
    expect(validateChapter(scenario, JSON.stringify(vague))).toMatchObject({ ok: false, reason: "vague", detail: expect.any(String) });
    const source = core.arcana.flatMap((arcanum) => Object.values(arcanum.blocks).flat()).find((line) => line.split(" ").length > 12);
    expect(source).toBeTruthy();
    const copied = [source!, "б".repeat(400), "в".repeat(400)].join("\n\n");
    expect(validateChapter(core, copied)).toEqual({ ok: false, reason: "repeat" });
  });

  test("rejects duplicates and checks the actual arcana, not just answer length", () => {
    const p = labels + "Ситуация из разговора. ".repeat(16);
    expect(validateChapter(core, [p, p, p].join("\n\n"))).toEqual({ ok: false, reason: "repeat" });
    for (const prefix of ["", "Луна (11), Сила (18). ", labels + "99-й аркан. ", labels + "Маг (1). "]) {
      expect(validateChapter(core, prefix + proseAnswer())).toMatchObject({ ok: false, reason: prefix ? "unexpected_arcana" : "missing_data", detail: expect.any(String) });
    }
    const fields = JSON.parse(SCENARIO_ANSWER);
    expect(validateChapter(scenario, JSON.stringify({ ...fields, tension: fields.resource }))).toEqual({ ok: false, reason: "repeat" });
  });

  test("accepts the seven scenario fields", () => {
    const result = validateChapter(scenario, SCENARIO_ANSWER);

    expect(result.ok && result.chapter.scenario?.question).toBe("Где я держу себя сильнее, чем нужно?");
  });

  test.each([
    ["a missing field", { ...JSON.parse(SCENARIO_ANSWER), blindSpot: undefined }, "schema"],
    ["a question without a question mark", { ...JSON.parse(SCENARIO_ANSWER), question: "Подумайте об этом." }, "schema"],
    ["an over-long field", { ...JSON.parse(SCENARIO_ANSWER), pattern: "а".repeat(701) }, "length"],
  ])("rejects a scenario with %s", (_case, value, reason) => {
    expect(validateChapter(scenario, JSON.stringify(value))).toEqual({ ok: false, reason });
  });
});

describe("buildPrompt", () => {
  test("gives each chapter a different writing task while preserving the input", () => {
    const chapters = buildChapterInputs(EXAMPLE_MATRIX);
    const prompts = chapters.map(input => buildPrompt(input));
    expect(new Set(prompts.map(p => p.system)).size).toBe(chapters.length);
    expect(prompts.map(p => JSON.parse(p.user))).toEqual(chapters);
    expect(buildPrompt(scenario).system).toContain("каждый день в течение недели");
  });

  test("sends the rules in system and only the chapter input in user", () => {
    const prompt = buildPrompt(core);

    expect(prompt.system).toMatch(/на «вы»/);
    expect(prompt.system).toMatch(/между абзацами пустая строка/);
    expect(prompt.system).not.toMatch(/JSON-объект/);
    expect(JSON.parse(prompt.user)).toEqual(core);
    expect(buildPrompt(scenario).system).toMatch(/blindSpot/);
    expect(buildPrompt(scenario).system).toMatch(/JSON-объект/);
    expect(buildPrompt(scenario).system).toMatch(/формате ЧЧ:ММ/);
    expect(buildPrompt(scenario).system).not.toMatch(/21:00 за столом/);
    expect(buildPrompt(scenario, "vague").system).toMatch(/не было часа и места/);
  });
});

describe("chapter length", () => {
  test("accepts a chapter of about a thousand characters, which the model often returns", () => {
    const result = validateChapter(core, [labels + "а".repeat(330), "б".repeat(330), "в".repeat(330)].join("\n\n"));

    expect(result.ok).toBe(true);
  });

  test("asks the model for more than the check requires", () => {
    expect(buildPrompt(core).system).toMatch(/вместе 1400–2200 знаков/);
    expect(validateChapter(core, ["а".repeat(250), "б".repeat(250), "в".repeat(250)].join("\n\n"))).toEqual({ ok: false, reason: "length" });
  });
});

test("screens vague openings and the generic advice seen in a paid money chapter", () => {
  for (const line of ["Что если бы вы могли", "Что, если попробовать", "Колесо может зайти в перекос", "Может помочь помочь"]) {
    expect(validateChapter(core, line + " " + labels + proseAnswer())).toEqual({ ok: false, reason: "filler" });
  }
  const money = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "money")!;
  const generic = "Иерофант (5), Император (4). Отдохните после работы. " + proseAnswer();
  expect(validateChapter(money, generic)).toEqual({ ok: false, reason: "off_topic" });
  expect(validateChapter(money, "Обсудите цену заказа. " + generic).ok).toBe(true);
  expect(validateChapter(money, "Составьте бюджет и отложите часть дохода. " + generic)).toEqual({ ok: false, reason: "off_topic" });
  expect(validateChapter(core, "Представьте себе ситуацию. " + labels + proseAnswer())).toEqual({ ok: false, reason: "filler" });
  expect(validateChapter(core, labels + "Это уже перекос. " + proseAnswer())).toEqual({ ok: false, reason: "filler" });
  expect(validateChapter(core, labels + "Это делает вас гибким. " + proseAnswer())).toEqual({ ok: false, reason: "gendered" });
  const family = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "family")!;
  const familyLabels = family.arcana.map(a => `${a.name} (${a.number})`).join(", ");
  expect(validateChapter(family, familyLabels + ". Представьте правило, которому вас учили родители. " + proseAnswer())).toEqual({ ok: false, reason: "off_topic" });
});

test("does not mistake a numbered everyday example for an arcanum", () => {
  expect(validateChapter(core, labels + "Вариант (2) можно обсудить завтра. " + proseAnswer()).ok).toBe(true);
  expect(validateChapter(core, labels + "Маг (1). " + proseAnswer())).toMatchObject({ ok: false, reason: "unexpected_arcana", detail: expect.stringContaining("Маг (1)") });
});

test("rejects production defects in opening, claims and quotes", () => {
  for (const prefix of ["Представьте, что перед вами выбор.", "Представьте, что вы стоите перед выбором."]) {
    expect(validateChapter(core, prefix + " " + labels + proseAnswer())).toEqual({ ok: false, reason: "filler" });
  }
  expect(validateChapter(core, labels + "За каждым спадом обязательно последует подъём. " + proseAnswer())).toEqual({ ok: false, reason: "stop_words" });
  expect(validateChapter(core, labels + "«Начнём с ответа. " + proseAnswer())).toEqual({ ok: false, reason: "punctuation" });
});

 test("принимает падежи и не смешивает соседние подписи", () => {
  expect(validateChapter(core, "С Луной (18) и Силой (11). " + proseAnswer()).ok).toBe(true);
  expect(validateChapter(core, "18 Луна, 11 Сила. " + proseAnswer()).ok).toBe(true);
  expect(validateChapter(core, "18-й аркан — Луна, 11 (Сила). " + proseAnswer()).ok).toBe(true);
  expect(validateChapter(core, labels + "9 (Сила). " + proseAnswer())).toMatchObject({ok:false, reason:"unexpected_arcana"});
  expect(validateChapter(core, "Луной (11), Сила (11). " + proseAnswer())).toMatchObject({ok:false, reason:"unexpected_arcana", detail: expect.stringContaining("Луна (18)")});
  expect(validateChapter(core, "Луна (18). " + proseAnswer())).toMatchObject({ok:false, reason:"missing_data", detail:"Не названы: Сила (11)"});
  expect(validateChapter(core, labels + "Вы можете оказаться недооценённым. " + proseAnswer())).toMatchObject({ok:false, reason:"gendered"});
});

test("не принимает выдуманное событие или категоричную причину", () => {
  expect(validateChapter(core, "Вы пришли на встречу. " + labels + proseAnswer())).toMatchObject({ok:false, reason:"off_topic"});
  expect(validateChapter(core, labels + "Луна в Раке заставляет молчать. " + proseAnswer())).toMatchObject({ok:false, reason:"stop_words"});
});

test("distinguishes center E from heart and catches a swapped explicit position", () => {
  const money = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "money")!;
  expect(checkArcana(money, "Сердце матрицы, Император (4). Точка денег — Иерофант (5).")).toBeNull();
  expect(checkArcana(money, "Центр вашей матрицы — Император (4). Точка денег — Иерофант (5).")).toMatchObject({ reason: "unexpected_arcana", detail: expect.stringContaining("центр: ожидается Сила (11)") });
  expect(checkArcana(money, "Точка денег — Император (4). Сердце матрицы — Иерофант (5).")).toMatchObject({ reason: "unexpected_arcana" });
});

test("rejects production gender and invented family claims, keeps neutral phrases", () => {
  for (const phrase of ["Вы приходите домой усталым и голодным.", "Даже вами самим.", "Я чувствую себя немного обиженным(ой).", "Важно быть готовым к новому."]) expect(readerGenderFailure(phrase), phrase).toBe(true);
  for (const phrase of ["Вам самим решать.", "Вы сами выбираете.", "Это может быть полезным инструментом."]) expect(readerGenderFailure(phrase), phrase).toBe(false);
  const family = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "family")!;
  const familyLabels = family.arcana.map(a => `${a.name} (${a.number})`).join(", ");
  expect(validateChapter(family, familyLabels + ". Эта установка пришла от линии отца. " + proseAnswer())).toMatchObject({ ok: false, reason: "off_topic" });
});


test("repairs only an omitted scenario label from computed data, not a wrong arcana pair", () => {
  const fields = JSON.parse(SCENARIO_ANSWER);
  const omitted = { ...fields, pattern: "Может повторяться привычка терпеть до последнего." };
  const fixed = validateChapter(scenario, JSON.stringify(omitted));
  expect(fixed.ok && fixed.chapter.scenario?.pattern).toContain("В центре матрицы — Сила (11).");
  expect(validateChapter(scenario, JSON.stringify({ ...omitted, pattern: "В центре — Маг (1)." }))).toMatchObject({ ok: false, reason: "unexpected_arcana" });
  expect(validateChapter(scenario, JSON.stringify({ ...omitted, pattern: "В центре матрицы — Маг." }))).toMatchObject({ ok: false, reason: "missing_data" });
  expect(buildPrompt(scenario, "missing_data").system).toContain("Начни pattern дословно: «В центре матрицы — Сила (11).»");
});

test("catches gender in first-person dialogue and unsupported ancestral claims", () => {
  expect(readerGenderFailure("«Я готова выслушать тебя».")).toBe(true);
  expect(readerGenderFailure("«Я могу выслушать тебя».")).toBe(false);
  expect(readerGenderFailure("Это даёт возможность самому предложить формат.")).toBe(true);
  const family = buildChapterInputs(EXAMPLE_MATRIX).find(input => input.chapter === "family")!;
  const names = family.arcana.map(a => `${a.name} (${a.number})`).join(", ");
  expect(validateChapter(family, names + ". В вашем роду ценились порядок и стабильность. " + proseAnswer())).toMatchObject({ ok: false, reason: "off_topic" });
});


test("rejects the gendered phrases missed in the successful editorial pilot", () => {
  for (const phrase of ["Оставаться открытым изменениям.", "Оставаться открытой к диалогу.", "А как бы ты поступил?", "Как бы ты ответила?"]) expect(readerGenderFailure(phrase), phrase).toBe(true);
  for (const phrase of ["Оставаться открытыми к диалогу.", "Допускать изменения.", "Как бы вы поступили?", "Вопрос может оставаться открытым."]) expect(readerGenderFailure(phrase), phrase).toBe(false);
});


test("five-profile regression: rejects claims about relatives even with speculative modal words", () => {
  const family = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "family")!;
  const names = family.arcana.map(a => `${a.name} (${a.number})`).join(", ");
  for (const phrase of ["Мать могла напоминать о правиле.", "По линии отца могли передавать такие установки.", "Возможно, в вашем роду была традиция."]) {
    expect(validateChapter(family, names + ". " + phrase + " " + proseAnswer())).toMatchObject({ok:false,reason:"off_topic"});
  }
  expect(validateChapter(family, names + ". Если в вашей семье была традиция обсуждать решения, можно сравнить два подхода. " + proseAnswer()).ok).toBe(true);
});


test("a comma-delimited parenthesized pair is checked as strictly as the canonical label", () => {
  expect(checkArcana(core, "(Луна, 18) и (Сила, 11).")).toBeNull();
  expect(checkArcana(core, "(Луна, 11) и (Сила, 18).")).toMatchObject({reason:"unexpected_arcana"});
  expect(checkArcana(core, "Луна и Сила.")).toMatchObject({reason:"missing_data"});
  expect(checkArcana(core, "(Луна, 18) и (Сила, 11). (Маг, 1).")).toMatchObject({reason:"unexpected_arcana"});
  const money = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "money")!;
  expect(checkArcana(money, "Точка денег — (Император, 4). Сердце матрицы — (Иерофант, 5).")).toMatchObject({reason:"unexpected_arcana"});
});

test("JSON prose rejects Markdown just like plain-text prose", () => {
  expect(validateChapter(core, JSON.stringify({paragraphs:["**Заголовок** " + labels + "а".repeat(330), "б".repeat(330), "в".repeat(330)]}))).toMatchObject({reason:"schema"});
});

test("rejects parenthesized reader gender in dialogue", () => {
  expect(readerGenderFailure("Я заметил(-а), что условия изменились.")).toBe(true);
  expect(readerGenderFailure("Я заметил(а), что условия изменились.")).toBe(true);
  expect(readerGenderFailure("Я замечаю, что условия изменились.")).toBe(false);
});


test("daily concrete records allow home and computer but not a vague action or a monthly cadence", () => {
  expect(concreteExperiment("Ежедневно в 20:30 дома отмечайте, какую деталь отдыха хотели бы изменить и говорили ли об этом вслух.")).toBe(true);
  expect(concreteExperiment("Каждый день в 18:00 возле компьютера запишите одно пожелание и ответ.")).toBe(true);
  expect(concreteExperiment("Каждый день в 20:00 дома выполняйте что-нибудь.")).toBe(false);
  expect(concreteExperiment("Каждый месяц в 20:00 дома отмечайте пожелание.")).toBe(false);
  expect(concreteExperiment("Ежедневно дома записывайте пожелание.")).toBe(false);
  expect(concreteExperiment("Ежедневно в 20:00 отмечайте пожелание.")).toBe(false);
  expect(concreteExperiment("Раз в неделю в 20:00 дома записывайте пожелание.")).toBe(false);
});

test("matrix scenario does not send other arcana from context or from a rejected draft", () => {
  const input = { ...scenario, previous: ["Если требуется выбор, сравните условия. Повешенный (12) предлагает паузу.", "Влюблённые (6) — тема выбора. Назовите два варианта."], previousTakeaways: ["Сравните два варианта. Колесница (7) помогает двигаться."] };
  const prompt = buildPrompt(input, "unexpected_arcana", "В прошлом ответе Повешенный (12).", "Посторонний аркан: Повешенный (12)");
  const payload = JSON.parse(prompt.user);
  expect(payload.previous).toEqual(["Если требуется выбор, сравните условия.", "Назовите два варианта."]);
  expect(payload.previousTakeaways).toEqual(["Сравните два варианта."]);
  expect(payload.rejectedDraft).toBeUndefined();
  expect(payload.roleFacts).toBeUndefined();
  expect(prompt.system).not.toContain("Повешенный (12)");
  expect(prompt.system).toContain("Единственная разрешённая");
  expect(input.previous[0]).toContain("Повешенный (12)");
});

test("money retry starts afresh with price and a neutral agreement rather than copying a failed draft", () => {
  const money = buildChapterInputs(EXAMPLE_MATRIX).find(i => i.chapter === "money")!;
  for (const reason of ["off_topic", "stop_words", "gendered"]) {
    const prompt = buildPrompt(money, reason, "Доход приходит от аркана. Я готов.");
    expect(JSON.parse(prompt.user).rejectedDraft).toBeUndefined();
    expect(prompt.system).toContain("В заключении явно обсуди цену, оплату, объём");
    expect(prompt.system).toContain("нейтральной реплики");
  }
});


test("scenario retry identifies only the missing place or daily cadence", () => {
  const missingPlace = "Каждый день в 19:00 в течение недели записывайте, какую идею хотели предложить.";
  const missingDaily = "19:00 дома: записывайте случаи, когда объясняете правило.";
  expect(experimentFailure(missingPlace)).toBe("experiment: уточни явное место записи (дома, в дневнике и т. п.)");
  expect(experimentFailure(missingDaily)).toBe("experiment: уточни ежедневность (каждый день семь дней подряд)");
  expect(experimentFailure("Каждый день семь дней подряд в 19:00 дома: записывайте случаи, когда объясняете правило.")).toBeNull();
  const result = validateChapter(scenario, JSON.stringify({ ...JSON.parse(SCENARIO_ANSWER), experiment: missingDaily }));
  expect(result).toMatchObject({ ok: false, reason: "vague", detail: expect.stringContaining("ежедневность") });
  const retry = buildPrompt(scenario, "vague", JSON.stringify({ ...JSON.parse(SCENARIO_ANSWER), experiment: missingDaily }), "experiment: уточни ежедневность");
  expect(retry.system).toContain("исправь только experiment");
  expect(retry.system).toContain("Каждый день семь дней подряд в");
});

test("rejects investment instructions while allowing ordinary price negotiations", () => {
  expect(investmentAdvice("Рассмотрите нестандартное вложение средств, запишите результаты эксперимента.")).toBe(true);
  expect(investmentAdvice("Купите акции.")).toBe(true);
  expect(investmentAdvice("Обсудите цену услуги и срок выполнения.")).toBe(false);
  expect(investmentAdvice("Запишите расходы и сравните с ценой заказа.")).toBe(false);
  expect(validateChapter(core, labels + " " + proseAnswer() + " Рассмотрите нестандартное вложение средств.")).toMatchObject({ ok: false, reason: "stop_words" });
});
