import { natalFactError } from "./natal-facts";
import { findStopPhrases } from "@oracle/content";
import type { NatalChapterInput } from "./natal-input";
import { natalProseLimits } from "./natal-prompt";
import type { NatalChapter } from "./natal-fallback";
import { experimentFailure, investmentAdvice, describeAnswer, editorialFailure, extractJson, readProse, readScenario, readerGenderFailure, repeatsSource, type ValidationFailure } from "./validate";

// Модель иногда пишет, что данных о доме нет («информация о положении планет в этом доме отсутствует»): читателю это не нужно
const MISSING_DATA = /отсутству|нет\s+(данных|информации|сведений)|недостаточно\s+(данных|информации)|(данных|информации|сведений)[^.]{0,40}недостаточно|не\s+(указан|известн)/i;
// Слова-связки, которыми модель забивает текст: «стоит заметить», «важно отметить», «таким образом». Один раз допустим, два и больше — штамп.
// Раньше сам промпт подсказывал «стоит заметить» как образец, и эти обороты стояли почти в каждой главе
const FILLER = /(?<![а-яё])(стоит|следует|важно|интересно|необходимо)\s+(заметить|отметить)(?![а-яё])|(?<![а-яё])таким\s+образом(?![а-яё])/gi;
const FILLER_LIMIT = 1;
const TEMPLATE_OPENING = /^\s*[«"„]?что\s+если(?=\s|[,?!:.])/i;
const JARGON = /(?<![а-яё])(?:в\s+перекос[а-яё]*|через\s+призму)(?![а-яё])/i;
const MONEY_TOPIC = /(?<![а-яё])(?:цен(?:а|у|ы|е|ой|ами|ам|ах)|оплат[а-яё]*|доход[а-яё]*|заработ[а-яё]*|стоимост[а-яё]*|гонорар[а-яё]*|тариф[а-яё]*|зарплат[а-яё]*|ставк[а-яё]*|деньг[а-яё]*|денег|платят)(?![а-яё])/i;
const normalized = (value: string) => value.toLocaleLowerCase("ru").replace(/ё/g, "е").replace(/[^а-я0-9]+/g, " ").trim();
// Предложения, начатые с «Важно» («Важно помнить…», «Важно осознавать…»), и абзацы, начатые с «Однако»: после запрета «стоит заметить» модель стала писать так в каждой главе
const SENTENCE_START = (word: string) => new RegExp(String.raw`(?:^|[.!?…]\s+|\n)${word}(?![а-яё])`, "gi");
const IMPORTANT_OPENERS = SENTENCE_START("важно");
const HOWEVER_OPENERS = SENTENCE_START("однако");
// «Однако важно помнить…» не начинается со слова «Важно», поэтому отдельная проверка на саму формулу
const IMPORTANT_FORMULA = /(?<![а-яё])важно\s+(?:помнить|осознавать|отметить|понимать|замечать)(?![а-яё])/i;
const IMPORTANT_LIMIT = 1;
const HOWEVER_LIMIT = 2;
// Последний абзац, который пересказывает главу («Вместе эти элементы создают образ…», «Таким образом…», «В целом…»): читателю он ничего не добавляет
// Модель обходит запрет перефразировкой («Эти три элемента — … — формируют…», «Такое сочетание…»), поэтому отбраковка по шаблону не помогала: абзац-итог убираем сами (dropRecap)
const RECAP_START = /^(?:вместе|в\s+целом|таким\s+образом|сочетание|такое\s+сочетание|ваш[а-яё]*\s+(?:[а-яё]+\s+){0,3}?сочета(?:ет|ют)(?:ся)?|эти\s+(?:[а-яё–-]+\s+){0,4}?(?:элемент|аспект|положени|позици|факт|планет|тем|качеств|точк|дом)[а-яё]*)/i;

// Последний абзац-итог убирается, если остальное укладывается в границы длины главы; иначе остаётся как есть
export function dropRecap(paragraphs: string[], limits: { minParagraphs: number; minChars: number }): string[] {
  const last = paragraphs.at(-1);
  if (!last || !RECAP_START.test(last)) return paragraphs;
  const rest = paragraphs.slice(0, -1);
  return rest.length >= limits.minParagraphs && rest.join("").length >= limits.minChars ? rest : paragraphs;
}
// Обороты, выдающие род читателя: «делает вас мягким», «быть более эффективным», «вы чувствовал/чувствовала».
// \b для кириллицы в JS не работает, границы слова задаём через (?<![а-яё]) и (?![а-яё])
const GENDERED = [
  /(?<![а-яё])вы\s+кажетесь\s+[а-яё]+(?:ым|им|ой)(?![а-яё])/i,
  /(?<![а-яё])(делает|сделает|делают|сделают|делая|сделав|считает|считают)\s+(вас|вам)\s+(более\s+|менее\s+|очень\s+)?[а-яё]+(ым|им|ой)(?![а-яё])/i,
  // после прилагательного — знак препинания или предлог/союз: «быть осторожным, чтобы», «быть более эффективным в». «стать мощным инструментом», «стать основой» — не про читателя
  /(?<![а-яё])(быть|стать|оставаться|остаться|оставайтесь|будьте|становитесь|казаться|показаться|выглядеть)\s+(более\s+|менее\s+|очень\s+)?[а-яё]+(ым|им|ой)(?=\s*[,.;:!?)]|\s+(в|во|при|к|ко|с|со|и|или|но|а|чтобы|перед|по|для|на|от)(?![а-яё]))/i,
  /(?<![а-яё])вы\s+(не\s+)?[а-яё]{2,}(ла|л)(?![а-яё])/i,
];

// В итоговом сценарии профессии и работа — утверждения о жизни человека, которых в тексте быть не должно: «преуспеете в профессиях, связанных с…», «ваша работа…», «работа, связанная с…»
const OCCUPATION = /(?<![а-яё])(?:професси[а-яё]*|карьер[а-яё]*|психолог[а-яё]*|в\s+работе|ваш[а-яё]*\s+работ[а-яё]*|работ[а-яё]*\s*,?\s*связанн[а-яё]*|рол[а-яё]*\s*,?\s*(?:связанн[а-яё]*|где)|могут\s+подход[а-яё]*)(?![а-яё])/i;
// «Выполняйте одно простое действие» и «одно небольшое действие» не говорят, что делать
const GENERATION_NOTE = "Знак Урана, Нептуна и Плутона общий для поколения, а личное звучание задают дом и аспекты.";
const HAS_GENERATION_NOTE = /(?:общ[а-яё]*|одинаков[а-яё]*)\s+для\s+(?:(?:целого|всего|вашего)\s+)*поколен/i;
const GENERATION_PLANETS = /(?=.*(?<![а-яё])уран[а-яё]*)(?=.*(?<![а-яё])нептун[а-яё]*)(?=.*(?<![а-яё])плутон[а-яё]*)/iu;

// Только отдельная поколенческая оговорка сразу после вступления:
// сохраняем все слова, объединяем два связанных абзаца и вновь проверяем обычный лимит.
function readNatalProse(input: NatalChapterInput, raw: string, limits: ReturnType<typeof natalProseLimits>) {
  const read = readProse(raw, limits);
  if (read.ok || read.reason !== "length" || input.chapter !== "depth") return read;
  const expanded = readProse(raw, { ...limits, maxParagraphs: limits.maxParagraphs + 1 });
  if (!expanded.ok || expanded.paragraphs.length !== limits.maxParagraphs + 1) return read;
  const [first, note, ...rest] = expanded.paragraphs;
  if (!first || !note || !/^(?:планеты\s+)?уран[а-яё]*[,\s]/iu.test(note) || !GENERATION_PLANETS.test(note) || !HAS_GENERATION_NOTE.test(note)) return read;
  return readProse(JSON.stringify({ paragraphs: [first + " " + note, ...rest] }), limits);
}

// Не маскируем род обращения; исключаем ровно две грамматически безличные конструкции.
function natalReaderGenderFailure(text: string): boolean {
  const neutral = text
    .replace(/(?<![а-яё])что\s+могло\s+остаться\s+невысказанным(?=\s*\?)/giu, "что могло остаться без слов")
    .replace(/(?<![а-яё])может\s+казаться\s+естественным(?=\s*,\s*что(?![а-яё]))/giu, "может казаться естественным обстоятельством")
    .replace(/(?<![а-яё])энтузиазм\s+мог\s+остаться\s+незамеченным(?![а-яё])/giu, "энтузиазм могли не заметить");
  return readerGenderFailure(text) || GENDERED.some(pattern => pattern.test(neutral));
}

// Глава 7 часто читает Плутон как личную историю. Если оговорки про поколение нет, она добавляется, а не отклоняет главу
function withGenerationNote(paragraphs: string[]): string[] {
  if (HAS_GENERATION_NOTE.test(paragraphs.join("\n"))) return paragraphs;
  const [first, ...rest] = paragraphs;
  return first ? [`${first} ${GENERATION_NOTE}`, ...rest] : paragraphs;
}

export type NatalValidation = { ok: true; chapter: NatalChapter } | { ok: false; reason: ValidationFailure; detail?: string };

// В расчётных строках нет текста модели. От неё принимаем только интерпретации для известных ID.
function readAspectInterpretations(input: NatalChapterInput, raw: string): NatalValidation {
  const labels = input.aspectFacts ?? [];
  const parsed = extractJson(raw) as { aspects?: unknown } | undefined;
  if (!parsed || !Array.isArray(parsed.aspects)) return { ok: false, reason: "schema", detail: "Нужен JSON с массивом aspects" };
  const byId = new Map<number, string>();
  for (const item of parsed.aspects) {
    if (!item || typeof item !== "object" || !Number.isInteger(item.id) || item.id < 1 || item.id > labels.length) return { ok: false, reason: "chart_facts", detail: "ID вне списка рассчитанных аспектов" };
    const id: number = item.id;
    if (byId.has(id)) return { ok: false, reason: "repeat", detail: `Повтор ID ${id}` };
    if (typeof item.text !== "string" || item.text.trim().length < 100 || item.text.trim().length > 480) return { ok: false, reason: "length", detail: `Интерпретация ID ${id}: нужно 100–480 знаков` };
    const text = item.text.trim();
    if (investmentAdvice(text)) return { ok: false, reason: "stop_words", detail: `ID ${id}: совет о вложении денег недопустим; только бытовое наблюдение без финансовой рекомендации` };
    if (/^\s*(?:вы\s+(?:любите|изучаете|умеете|стремитесь|хотите|цените|предпочитаете)|вам\s+(?:важно|хочется))(?=\s|[,.:!?])/iu.test(text)) return { ok: false, reason: "off_topic", detail: `ID ${id}: начни с условной ситуации, не с утверждения о читателе` };
    if (/[—–]\s*получите\s+(?:благодарность|новые знакомства)|бер[её]те\s+дополнительную\s+нагрузку[^.!?]{0,45}успешно\s+справляетесь|поделившись[^.!?]{0,65}вы\s+почувствуете\s+(?:облегчение|ясность)/iu.test(text)) return { ok: false, reason: "stop_words", detail: `ID ${id}: не обещай результат, предложи сравнить наблюдения` };
    // Запрещаем повторные астрологические утверждения в свободном тексте: только жизненная трактовка.
    if (/(?<![а-яё])(?:солнц[а-яё]*|лун[а-яё]*|меркур[а-яё]*|венер[а-яё]*|марс[а-яё]*|юпитер[а-яё]*|сатурн[а-яё]*|уран[а-яё]*|нептун[а-яё]*|плутон[а-яё]*|асцендент[а-яё]*|орбис[а-яё]*|секстил[а-яё]*|трин[а-яё]*|оппозиц[а-яё]*|квадрат[а-яё]*|соединени[а-яё]*|знак[а-яё]*\s+зодиака|\d+[-–]?[йм]?\s+дом[а-яё]*)(?![а-яё])|\d\s*°/iu.test(text)) return { ok: false, reason: "chart_facts", detail: `ID ${id}: в интерпретации повторены расчётные термины` };
    byId.set(id, text);
  }
  const missing = labels.map((_, i) => i + 1).filter(id => !byId.has(id));
  if (missing.length) return { ok: false, reason: "missing_data", detail: "Пропущены ID: " + missing.join(", ") };
  if (new Set([...byId.values()].map(normalized)).size !== labels.length) return { ok: false, reason: "repeat", detail: "Интерпретации аспектов совпадают" };
  const paragraphs = [input.intro, ...labels.map((label, i) => `${label}. ${byId.get(i + 1)}`), "Выберите одну связь, которая напоминает знакомую ситуацию. Запишите оба желания и решение, которое учитывает их. При следующем похожем выборе проверьте, изменился ли результат."].filter(Boolean);
  return { ok: true, chapter: { id: "aspects", source: "ai", paragraphs } };
}

// Проверка ответа модели: форма (текст нужной длины или JSON сценария), объём и обороты-предсказания из общего стоп-списка
export function validateNatalChapter(input: NatalChapterInput, raw: string): NatalValidation {
  let chapter: NatalChapter;
  if (input.chapter === "aspects" && input.aspectFacts?.length) {
    const result = readAspectInterpretations(input, raw);
    if (!result.ok) return result;
    chapter = result.chapter;
  } else if (input.chapter === "scenario") {
    const value = extractJson(raw);
    if (typeof value !== "object" || value === null) return { ok: false, reason: "not_json" };
    const read = readScenario(value as Record<string, unknown>);
    if (!read.ok) return read;
    chapter = { id: input.chapter, source: "ai", scenario: read.scenario };
  } else {
    const limits = natalProseLimits(input.chapter);
    const read = readNatalProse(input, raw, limits);
    if (!read.ok) {
      const sizes = describeAnswer(raw);
      return read.reason === "length" ? { ...read, detail: `Нужно ${limits.minParagraphs}–${limits.maxParagraphs} абз., ${limits.minChars}–${limits.maxChars} знаков; получено ${sizes.paragraphs ?? 0} абз., ${sizes.textChars ?? 0} знаков` } : read;
    }
    const paragraphs = input.chapter === "depth" ? withGenerationNote(dropRecap(read.paragraphs, limits)) : dropRecap(read.paragraphs, limits);
    chapter = { id: input.chapter, source: "ai", paragraphs };
  }
  const text = [...(chapter.paragraphs ?? []), ...Object.values(chapter.scenario ?? {})].join("\n");
  const editorial = editorialFailure(text) ?? (/(?<![а-яё])включить\s+фоновая\s+музыка(?![а-яё])/iu.test(text) ? "punctuation" : null);
  if (editorial) return editorial === "off_topic" ? { ok: false, reason: editorial, detail: "Вступление: событие описано как факт биографии, а не условный пример" } : { ok: false, reason: editorial };
  if (findStopPhrases(text).length > 0) return { ok: false, reason: "stop_words" };
  if (input.chapter === "scenario" && OCCUPATION.test(text)) return { ok: false, reason: "occupation" };
  if (input.chapter === "scenario" && chapter.scenario) {
    const detail = experimentFailure(chapter.scenario.experiment);
    if (detail) return { ok: false, reason: "vague", detail };
  }
  // Это отсутствие пункта в условном плане работы, а не отсутствие данных карты.
  const dataText = input.chapter === "work"
    ? text.replace(/(?<![а-яё])не\s+указан[а-яё]*\s+в\s+(?:первоначальн[а-яё]*|исходн[а-яё]*|изначальн[а-яё]*)\s+(?:план[а-яё]*|договор[а-яё]*|списк[а-яё]*|расписан[а-яё]*)(?![а-яё])/giu, "не включено в условия задачи")
    : text;
  if (MISSING_DATA.test(dataText)) return { ok: false, reason: "missing_data", detail: "Не ссылайся на отсутствие расчётных данных карты; проверяй facts и houseFacts." };
  if (natalReaderGenderFailure(text)) return { ok: false, reason: "gendered", ...(input.chapter === "mind" ? { detail: "Род читателя или реплики; используйте безличные конструкции" } : {}) };
  if ((text.match(FILLER) ?? []).length > FILLER_LIMIT) return { ok: false, reason: "filler" };
  if (IMPORTANT_FORMULA.test(text) || (text.match(IMPORTANT_OPENERS) ?? []).length > IMPORTANT_LIMIT || (text.match(HOWEVER_OPENERS) ?? []).length > HOWEVER_LIMIT) return { ok: false, reason: "filler" };
  if (/(?:^|[.!?]\s+|\n)\s*представьте(?:\s|,)|(?:^|[^а-яё])([а-яё]{4,})\s+\1(?![а-яё])/iu.test(text)) return { ok: false, reason: "repeat" };
  if (/вы унаследовали|вам передал(?:а|и)? (?:отец|мать|родители)|вы с детства|раскрыть свой потенциал|энергия вселенной|ваша звезда тускнеет/iu.test(text)) return { ok: false, reason: "off_topic", detail: "Биографическое утверждение или образный штамп вне темы главы" };
  if (TEMPLATE_OPENING.test(chapter.paragraphs?.[0] ?? "") || JARGON.test(text)) return { ok: false, reason: "filler" };
  const blocks = (chapter.paragraphs ?? Object.values(chapter.scenario ?? {})).map(normalized);
  if (new Set(blocks).size !== blocks.length) return { ok: false, reason: "repeat" };
  if (input.chapter === "work" && !MONEY_TOPIC.test(text)) return { ok: false, reason: "off_topic" };
  if (input.chapter === "scenario" && chapter.scenario && repeatsSource(input.previousTakeaways ?? [], chapter.scenario.turningPoint)) return { ok: false, reason: "repeat" };
  const factError = natalFactError(input, text);
  if (factError) return { ok: false, reason: "chart_facts", detail: factError };
  return { ok: true, chapter };
}
