import { SCENARIO_FIELDS, type ScenarioField } from "@oracle/core";
import { arcanumByNumber, findStopPhrases } from "@oracle/content";
import type { ChapterInput } from "./input";
import { PROSE_LIMITS, SCENARIO_FIELD_MAX_CHARS } from "./prompt";
import type { GeneratedChapter } from "./writer";

export type ProseLimits = { minParagraphs: number; maxParagraphs: number; minChars: number; maxChars: number };
export type ValidationFailure = "not_json" | "schema" | "length" | "stop_words" | "missing_data" | "gendered" | "filler" | "occupation" | "vague" | "repeat" | "off_topic" | "punctuation" | "chart_facts" | "unexpected_arcana";
export type Validation = { ok: true; chapter: GeneratedChapter } | { ok: false; reason: ValidationFailure; detail?: string };

// Модель часто пишет абзацы с настоящими переводами строки внутри строк JSON; для JSON.parse это ошибка
const CONTROL_ESCAPES: Readonly<Record<string, string>> = { "\n": "\\n", "\r": "\\r", "\t": "\\t" };

function escapeControlCharsInStrings(json: string): string {
  let inString = false;
  let escaped = false;
  let out = "";
  for (const char of json) {
    if (inString && char < " ") out += CONTROL_ESCAPES[char] ?? " ";
    else out += char;
    if (escaped) escaped = false;
    else if (char === "\\") escaped = inString;
    else if (char === '"') inString = !inString;
  }
  return out;
}

// Модель иногда оборачивает JSON в ```json или добавляет фразу до и после
export function extractJson(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  const candidate = raw.slice(start, end + 1);
  for (const text of [candidate, escapeControlCharsInStrings(candidate)]) {
    try {
      return JSON.parse(text);
    } catch {
      // пробуем следующий вариант
    }
  }
  return undefined;
}

// Что можно записать в лог об отклонённом ответе: только размеры.
// Ни фрагменты ответа, ни исходный текст не записываются.
export function describeAnswer(raw: string): { chars?: number; paragraphs?: number; textChars?: number } {
  const facts: { chars?: number; paragraphs?: number; textChars?: number } = { chars: raw.length };
  const found = proseParagraphs(raw);
  if (found.ok) {
    const paragraphs = found.items.filter((item): item is string => typeof item === "string");
    facts.paragraphs = paragraphs.length;
    facts.textChars = paragraphs.join("").length;
  }
  return facts;
}

const cleanText = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export const MARKDOWN_START = /^(#{1,6}\s|[-*•]\s|\d+[.)]\s)/;

// Абзацы разделены пустой строкой; если модель поставила только одиночные переводы строк, абзацем считается строка
export function splitParagraphs(text: string): string[] {
  const clean = text.trim();
  const join = (block: string) => block.replace(/\s*\n\s*/g, " ").trim();
  const byBlankLine = clean.split(/\n\s*\n/).map(join).filter(Boolean);
  const byLine = clean.split("\n").map((line) => line.trim()).filter(Boolean);
  return byBlankLine.length >= PROSE_LIMITS.minParagraphs || byBlankLine.length >= byLine.length ? byBlankLine : byLine;
}

// Глава приходит обычным текстом; JSON вида {"paragraphs": [...]} тоже принимаем — так отвечали ранние версии промпта
function proseParagraphs(raw: string): { ok: true; items: unknown[] } | { ok: false; reason: ValidationFailure } {
  const trimmed = raw.replace(/^```\w*\s*$/gm, "").trim();
  if (!trimmed) return { ok: false, reason: "not_json" };
  if (trimmed.startsWith("{")) {
    const value = extractJson(trimmed);
    if (typeof value !== "object" || value === null) return { ok: false, reason: "not_json" };
    const paragraphs = (value as { paragraphs?: unknown }).paragraphs;
    return Array.isArray(paragraphs) && !paragraphs.some(item => typeof item === "string" && (MARKDOWN_START.test(item.trim()) || item.includes("**"))) ? { ok: true, items: paragraphs } : { ok: false, reason: "schema" };
  }
  const items = splitParagraphs(trimmed);
  if (items.some((item) => MARKDOWN_START.test(item) || item.includes("**"))) return { ok: false, reason: "schema" };
  return { ok: true, items };
}

// limits — границы длины главы: у разбора матрицы и у натального разбора они разные
export function readProse(raw: string, limits: ProseLimits = PROSE_LIMITS): { ok: true; paragraphs: string[] } | { ok: false; reason: ValidationFailure } {
  const found = proseParagraphs(raw);
  if (!found.ok) return found;
  const paragraphs = found.items.map(cleanText);
  if (paragraphs.some((paragraph) => paragraph === null)) return { ok: false, reason: "schema" };
  const texts = paragraphs as string[];
  const chars = texts.join("").length;
  if (texts.length < limits.minParagraphs || texts.length > limits.maxParagraphs) return { ok: false, reason: "length" };
  if (chars < limits.minChars || chars > limits.maxChars) return { ok: false, reason: "length" };
  return { ok: true, paragraphs: texts };
}

// GigaChat ставит лишнюю «}» перед закрывающей кавычкой значения ("…силы?}"): JSON при этом верный, но вопрос не кончался на «?»,
// и все три попытки итоговой главы отклонялись, так что «Ваш сценарий» всегда уходил в запасной текст
const withoutStrayBrace = (value: unknown): unknown => (typeof value === "string" ? value.replace(/\s*\}+\s*$/, "") : value);

export function readScenario(value: Record<string, unknown>): { ok: true; scenario: Record<ScenarioField, string> } | { ok: false; reason: ValidationFailure } {
  const fields = SCENARIO_FIELDS.map((field) => [field, cleanText(withoutStrayBrace(value[field]))] as const);
  if (fields.some(([, text]) => text === null)) return { ok: false, reason: "schema" };
  const scenario = Object.fromEntries(fields) as Record<ScenarioField, string>;
  if (!scenario.question.endsWith("?")) return { ok: false, reason: "schema" };
  if (Object.values(scenario).some((text) => text.length > SCENARIO_FIELD_MAX_CHARS)) return { ok: false, reason: "length" };
  return { ok: true, scenario };
}

export function validateChapter(input: ChapterInput, raw: string): Validation {
  let read: ReturnType<typeof readProse> | ReturnType<typeof readScenario>;
  if (input.chapter === "scenario") {
    const value = extractJson(raw);
    if (typeof value !== "object" || value === null) return { ok: false, reason: "not_json" };
    read = readScenario(value as Record<string, unknown>);
  } else {
    read = readProse(raw);
  }
  if (!read.ok) return read;
  const chapter: GeneratedChapter =
    "scenario" in read ? { id: input.chapter, source: "ai", scenario: read.scenario } : { id: input.chapter, source: "ai", paragraphs: read.paragraphs };
  const text = [...(chapter.paragraphs ?? []), ...Object.values(chapter.scenario ?? {})].join("\n");
  const editorial = editorialFailure(text);
  if (editorial) return { ok: false, reason: editorial };
  if (findStopPhrases(text).length > 0) return { ok: false, reason: "stop_words" };
  if (/^[«"“]?что,?\s+если\s|(?<![а-яё])перекос[а-яё]*|^[«"“]?представьте(?:\s|,)|помочь\s+помочь|встречи неслучайны/i.test(text)) return { ok: false, reason: "filler" };
  if (readerGenderFailure(text) || /быть\s+прав(?:ым|ой)/iu.test(text)) return { ok: false, reason: "gendered" };
  if (/^вы\s+стоите\s+перед\s+выбором|учит\s+нас/iu.test(text)) return { ok: false, reason: "filler" };
  if (input.chapter === "family" && /(?:(?:^|[.!?]\s+|\n)(?:возможно,\s+)?в\s+(?:вашем\s+роду|вашей\s+семье)\s+была\s+традиция|по\s+(?:линии\s+(?:отца|матери)|отцовской\s+линии|материнской\s+линии)\s+могли\s+передавать|(?:отец|мать|бабушка|дед)\s+мог(?:ла)?\s+(?:напоминать|показывать|говорить|учить|советовать)|(?:которому|которой)\s+вас\s+учили\s+родители|вас\s+с\s+детства\s+учили|(?:эта|такая)\s+установка\s+пришла\s+от|вы\s+унаследовали|в\s+вашем\s+роду\s+(?:ценились|было\s+принято)|ваши\s+предки\s+(?:придерживались|были|считали)|вам\s+передал(?:а|и)?\s+(?:отец|мать|родители))/iu.test(text)) return { ok: false, reason: "off_topic" };
  if ((text.match(FILLER) ?? []).length > 0 || IMPORTANT_FORMULA.test(text)) return { ok: false, reason: "filler" };
  if (input.chapter === "scenario" && chapter.scenario) {
    const detail = experimentFailure(chapter.scenario.experiment);
    if (detail) return { ok: false, reason: "vague", detail };
  }
  const sources = input.arcana.flatMap((arcanum) => Object.values(arcanum.blocks).flat());
  if (input.chapter !== "scenario" && repeatsSource(sources, text)) return { ok: false, reason: "repeat" };
  const parts = chapter.paragraphs ?? Object.values(chapter.scenario ?? {});
  const unique = new Set(parts.map(normalizePart));
  if (unique.size !== parts.length) return { ok: false, reason: "repeat" };
  // Итоговая реплика должна развивать совет, а не копировать его из предыдущей главы.
  if (input.chapter === "scenario" && chapter.scenario && repeatsSource(input.previousTakeaways ?? [], chapter.scenario.turningPoint)) return { ok: false, reason: "repeat" };
  const arcanaFailure = checkArcana(input, text);
  if (arcanaFailure) {
    // Только вычисляемая подпись, если модель вообще не назвала позицию. Не исправляем
    // противоречащие расчёту пары и не маскируем другие редакционные отказы.
    const central = input.arcana[0];
    if (arcanaFailure.reason !== "missing_data" || input.chapter !== "scenario" || !chapter.scenario || input.arcana.length !== 1 || central?.role !== "центр" || /(?<![а-яё])(?:аркан[а-яё]*|центр[а-яё]*)(?![а-яё])/iu.test(text)) return { ok: false, ...arcanaFailure };
    const anchored = `В центре матрицы — ${central.name} (${central.number}). ${chapter.scenario.pattern}`;
    if (anchored.length > SCENARIO_FIELD_MAX_CHARS) return { ok: false, ...arcanaFailure };
    chapter.scenario.pattern = anchored;
    const after = checkArcana(input, Object.values(chapter.scenario).join("\n"));
    if (after) return { ok: false, ...after };
  }
  if (input.chapter === "money" && /бюджет|уч[её]т доходов и расходов/i.test(text) && !/правк|объ[её]м работ|услови[а-яё]*\s+(?:оплат|заказ)|срок|доплат|что входит/i.test(text)) return { ok: false, reason: "off_topic" };
  if (input.chapter === "money" && !/(?:(?<![а-яё])цен(?:а|у|ы|е|ой)(?![а-яё])|стоимост|(?<![а-яё])оплат[а-яё]*|оплач|гонорар|тариф|ставк[а-яё]*|объ[её]м работ|услови[а-яё]*\s+заказ)/i.test(text)) {
    return { ok: false, reason: "off_topic" };
  }
  return { ok: true, chapter };
}

// Проверяем только однозначные ошибки, не пытаемся автоматически переписывать смысл.
// Недопустимы советы о вложении денег, основанные на символической практике.
export function investmentAdvice(text: string): boolean {
  return /(?<![а-яё])(?:инвестируйте(?![а-яё])|(?:вложите|вкладывайте)\s+(?:деньги|средства|капитал))|(?<![а-яё])(?:рассмотрите|попробуйте|выберите|советуем|рекомендуем|стоит)\s+[^.!?]{0,45}(?:вложени[а-яё]*\s+(?:денег|средств)|инвестиц[а-яё]*|инвестировать|вложить\s+(?:деньги|средства)|купить\s+(?:акци[а-яё]*|облигаци[а-яё]*|криптовалют[а-яё]*))|(?<![а-яё])купите\s+(?:акци[а-яё]*|облигаци[а-яё]*|криптовалют[а-яё]*)(?![а-яё])/iu.test(text);
}

export function editorialFailure(text: string): ValidationFailure | null {
  if (investmentAdvice(text)) return "stop_words";
  let quotes = 0;
  for (const c of text) {
    if (c === "«") quotes++;
    if (c === "»" && --quotes < 0) return "punctuation";
  }
  if (quotes !== 0 || /прихожду|времени\s+[хx](?![а-яё])/iu.test(text)) return "punctuation";
  if (/вам предстоит|(?:уверенность|л[её]гкость)[^.!?]{0,45}(?:говорят|свидетельствуют) о правильн[а-яё]+ решени|за каждым спадом обязательно последует подъ[её]м|неизбежно привед[её]т|гарантированно принес[её]т|[—–]\s*получите\s+(?:благодарность|новые знакомства|прибыль)|бер[её]те\s+дополнительную\s+нагрузку[^.!?]{0,45}успешно\s+справляетесь/iu.test(text)) return "stop_words";
  if (/(?:асцендент|аркан|планета|луна|солнце)(?:\s+в(?:о)?\s+[а-яё]+)?\s+(?:заставляет|гарантирует|предопределяет)(?![а-яё])|(?<![а-яё])(?:вы всегда|вы никогда)(?![а-яё])/iu.test(text)) return "stop_words";
  if (/^\s*(?:[А-ЯЁа-яё]+\s+){0,5}вы\s+(?:пришли|вернулись|провели|получили|встретили|познакомились|слушали|решили)\s/iu.test(text) && !/^\s*(?:допустим|например|если|бывает|возможно|предположим|когда)(?=[\s,])/iu.test(text)) return "off_topic";
  return null;
}

const normalizePart = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim();

// Закрытый словарь словоформ: совпадение по паре, не по корню или отдельному числу.
const ARCANA_FORMS: Record<number, string> = {
  1: "маг|мага|магу|магом|маге",
  2: "верховная жрица|верховной жрицы|верховной жрице|верховную жрицу|верховной жрицей|жрица|жрицы|жрице|жрицу|жрицей",
  3: "императрица|императрицы|императрице|императрицу|императрицей",
  4: "император|императора|императору|императором|императоре",
  5: "иерофант|иерофанта|иерофанту|иерофантом|иерофанте",
  6: "влюбленные|влюбленных|влюбленным|влюбленными",
  7: "колесница|колесницы|колеснице|колесницу|колесницей",
  8: "справедливость|справедливости|справедливостью",
  9: "отшельник|отшельника|отшельнику|отшельником|отшельнике",
  10: "колесо фортуны|колеса фортуны|колесу фортуны|колесом фортуны|колесе фортуны",
  11: "сила|силы|силе|силу|силой",
  12: "повешенный|повешенного|повешенному|повешенным|повешенном",
  13: "смерть|смерти|смертью",
  14: "умеренность|умеренности|умеренностью",
  15: "дьявол|дьявола|дьяволу|дьяволом|дьяволе",
  16: "башня|башни|башне|башню|башней",
  17: "звезда|звезды|звезде|звезду|звездой",
  18: "луна|луны|луне|луну|луной",
  19: "солнце|солнца|солнцу|солнцем",
  20: "суд|суда|суду|судом|суде",
  21: "мир|мира|миру|миром|мире",
  22: "шут|шута|шуту|шутом|шуте",
};

type ArcanaFailure = { reason: "missing_data" | "unexpected_arcana"; detail: string };
export function checkArcana(input: ChapterInput, text: string): ArcanaFailure | null {
  const expected = new Set(input.arcana.map(a => a.number));
  const aliases = new Map<string, number>();
  for (let n = 1; n <= 22; n++) {
    for (const form of [normalizePart(arcanumByNumber(n).name), ...ARCANA_FORMS[n]!.split("|")]) aliases.set(form, n);
  }
  const names = [...aliases.keys()].sort((a, b) => b.length - a.length).join("|");
  const normalized = text.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
  const seen = new Set<number>();
  const problems = new Set<string>();
  const label = (n: number) => n >= 1 && n <= 22 ? `${arcanumByNumber(n).name} (${n})` : "номер вне диапазона 1–22";
  const pair = (name: string, digits: string) => {
    const named = aliases.get(name)!;
    const number = Number(digits);
    if (named !== number || !expected.has(number)) {
      problems.add(named !== number ? `Неверная пара: ${label(named)}; указан ${label(number)}` : `Посторонний аркан: ${label(number)}`);
    } else seen.add(number);
  };
  // Обе формы: «Отшельником (9)», «9 Отшельник», включая регистр и ё.
  for (const match of normalized.matchAll(new RegExp(String.raw`(?<![а-я0-9])(${names})\s*(?:\(\s*(\d+)\s*\)|(?:\s+|\s*[—–-]\s*)(\d+))(?![а-я0-9])`, "gu"))) pair(match[1]!, (match[2] ?? match[3])!);
  for (const match of normalized.matchAll(new RegExp(String.raw`(?<![а-я0-9(])(\d+)(?:-?(?:й|ый|го|му|ым)\s+аркан(?:а|ом|е)?)?\s*(?:\(\s*(${names})\s*\)|(?:\s+|\s*[—–-]\s*)(${names}))(?![а-я0-9])`, "gu"))) pair((match[2] ?? match[3])!, match[1]!);
  // Эквивалентная запись «(Название, 13)» — та же точная пара.
  // Неправильный номер или чужой аркан отклоняются, как в канонической записи.
  for (const match of normalized.matchAll(new RegExp(String.raw`\(\s*(${names})\s*,\s*(\d+)\s*\)`, "gu"))) pair(match[1]!, match[2]!);
  for (const match of text.matchAll(/(?:аркан(?:а|ом|е)?\s*№?\s*(\d+)|(\d+)(?:-?(?:й|ый|го|му|ым))?\s+аркан)/giu)) {
    const n = Number(match[1] ?? match[2]);
    if (!expected.has(n)) problems.add(`Посторонний аркан: ${label(n)}`);
  }
  // Проверяем явно подписанные позиции, а не произвольные упоминания арканов.
  // Сердце — самостоятельная общая точка отношений и денег, не центр E.
  const roles = [
    { pattern: "центр(?:\\s+(?:вашей|этой)\\s+матрицы|\\s+матрицы)?|центральный\\s+аркан", label: "центр", number: input.roleFacts?.center ?? input.arcana.find(a => a.role === "центр")?.number },
    { pattern: "сердце\\s+(?:(?:вашей|этой)\\s+)?матрицы", label: "сердце матрицы", number: input.roleFacts?.heart ?? input.arcana.find(a => a.role === "сердце матрицы")?.number },
    ...["личность", "задача", "точка любви", "точка денег", "личное предназначение", "социальное предназначение", "духовное предназначение"].map(role => ({ pattern: role, label: role, number: input.arcana.find(a => a.role === role)?.number })),
  ];
  for (const role of roles) {
    if (role.number === undefined) continue;
    const before = String.raw`(?<![а-я])(?:${role.pattern})\s*(?:[—–:,-]\s*|\s+(?:это|—|аркан)\s+)(?:(${names})\s*\(\s*(\d+)\s*\)|(\d+)\s+(${names})|\(\s*(${names})\s*,\s*(\d+)\s*\))`;
    for (const match of normalized.matchAll(new RegExp(before, "gu"))) {
      const actual = Number(match[2] ?? match[3] ?? match[6]);
      if (actual !== role.number) problems.add(`${role.label}: ожидается ${label(role.number)}, указан ${label(actual)}`);
    }
  }
  if (problems.size) return { reason: "unexpected_arcana", detail: [...problems].join("; ") };
  const missing = [...expected].filter(n => !seen.has(n));
  return missing.length ? { reason: "missing_data", detail: "Не названы: " + missing.map(label).join(", ") } : null;
}

// Окончания о читателе, а не о предмете: «делает вас гибким» и «вы уверена».
const GENDERED_READER = /(?<![а-яё])(?:(?:делает|сделает|делают|сделают|считает|считают)\s+вас\s+(?:(?:более|менее|очень)\s+)?[а-яё]+(?:ым|им|ой)|вы\s+(?:уверен[а]|готова|устал[а]?|чувствовал[а]?))(?![а-яё])/i;
// Явные формы рода из реальных ответов; не блокируем множественное число.
export function readerGenderFailure(text: string): boolean {
  return /(?<![а-яё])[а-яё]+(?:л|ен|ов)\s*\(\s*[-–]?а\s*\)(?![а-яё])/iu.test(text) || /(?<![а-яё])оставаться\s+открыт(?:ым|ой)\s+(?:изменениям|переменам|новому|к\s+(?:изменениям|переменам|диалогу))(?![а-яё])/iu.test(text) || /(?<![а-яё])как\s+бы\s+ты\s+(?:поступил[а]?|ответил[а]?|решил[а]?)(?![а-яё])/iu.test(text) || GENDERED_READER.test(text) || /(?<![а-яё])(?:я\s+(?:готова?|уверен[а]?|устал[а]?)|вам\s+(?:лучше\s+)?сам(?:ому|ой)|возможность\s+сам(?:ому|ой))(?![а-яё])/iu.test(text) || /(?<![а-яё])(?:[а-яё]+(?:ым|им|ой|ей)\s*\((?:ой|ым|им|ей|ая|ый|а|ый)\)|(?:вами\s+самим|вам\s+сам(?:ому|ой))|(?:приходите|возвращаетесь)\s+домой\s+(?:устал(?:ым|ой)|уставш(?:им|ей)|голодн(?:ым|ой))|чувству(?:ю|ете|ешь)\s+себя\s+(?:(?:немного|очень)\s+)?(?:обиженн(?:ым|ой)|несправедлив(?:ым|ой)))(?![а-яё])/iu.test(text) || /(?<![а-яё])(?:разобраться|справиться|решить|сделать)\s+(?:самому|самой|сам[а]?(?=\s*[,.;:!?)]))(?![а-яё])|(?<![а-яё])(?:оказаться|остаться|быть|чувствовать себя|вернуться домой)\s+(?:недооцен[её]нн[ыо]м|устал(?:ым|ой)|уставш(?:им|ей)|одинок(?:им|ой)|уверенн(?:ым|ой)|готов(?:ым|ой))|(?<![а-яё])(?:вернувшись|придя)\s+[^.!?]{0,30}\s+уставш(?:им|ей)(?![а-яё])/iu.test(text);
}
const FILLER = /(?<![а-яё])(стоит|следует|важно|интересно|необходимо)\s+(заметить|отметить)(?![а-яё])|(?<![а-яё])таким\s+образом(?![а-яё])/i;
const IMPORTANT_FORMULA = /(?<![а-яё])важно\s+(?:помнить|осознавать|отметить|понимать|замечать)(?![а-яё])/i;
const WEEKLY_ONLY = /(?:каждую\s+неделю|раз\s+в\s+неделю|еженедельно)/i;
const EXPERIMENT_TIME = /(?<!\d)(?:[01]?\d|2[0-3])[:.][0-5]\d(?!\d)/;
const EXPERIMENT_PLACE = /стол|кроват|кухн|дорог|душ|прогул|окн|блокнот|тетрад|телефон|кресл|комнат|дневник|бумаг|ноутбук|записн|компьютер|(?<![а-яё])дома(?![а-яё])/iu;
const EXPERIMENT_RECORD = /запис[а-яё]*|запиш[а-яё]*|пиш[а-яё]*|отмеч[а-яё]*|отмет[а-яё]*|фиксир[а-яё]*|зафиксир[а-яё]*|сравн[а-яё]*|свер[а-яё]*|занос[а-яё]*|внос[а-яё]*/iu;
const VAGUE_EXPERIMENT = /одно\s+(?:простое|небольшое)\s+действие|выполняйте\s+одно|семь\s+дней\s+подряд\s+—\s+одно/i;

// Возвращаем ровно недостающие условия, чтобы модель не переписывала уже удачные поля.
export function experimentFailure(text: string): string | null {
  const missing: string[] = [];
  if (!/(?<![а-яё])(?:каждый\s+(?:день|вечер)|каждое\s+утро|каждую\s+ночь|ежедневно|(?:семь|7)\s+дней\s+подряд)(?![а-яё])/iu.test(text) || WEEKLY_ONLY.test(text)) missing.push("ежедневность (каждый день семь дней подряд)");
  if (!EXPERIMENT_TIME.test(text)) missing.push("время в формате ЧЧ:ММ");
  if (!EXPERIMENT_PLACE.test(text)) missing.push("явное место записи (дома, в дневнике и т. п.)");
  if (!EXPERIMENT_RECORD.test(text) || VAGUE_EXPERIMENT.test(text)) missing.push("конкретное наблюдение для записи");
  return missing.length ? "experiment: уточни " + missing.join("; ") : null;
}

export function concreteExperiment(text: string): boolean {
  return experimentFailure(text) === null;
}

function normWords(text: string): string[] {
  return text.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, " ").split(" ").filter((word) => word.length > 3);
}

// Восемь подряд идущих слов из готового текста: глава пересказывает бесплатную страницу, а не собирает свой вывод
export function repeatsSource(sources: readonly string[], answer: string): boolean {
  const haystack = ` ${normWords(answer).join(" ")} `;
  for (const source of sources) {
    const words = normWords(source);
    for (let index = 0; index + 8 <= words.length; index += 1) {
      const slice = words.slice(index, index + 8).join(" ");
      if (slice.length >= 40 && haystack.includes(` ${slice} `)) return true;
    }
  }
  return false;
}
