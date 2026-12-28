import { findStopPhrases } from "@oracle/content";
import type { LilaConclusionChapterId } from "@oracle/core";
import { CONCLUSION_LIMITS, GUIDE_LIMITS } from "./lila-prompt";
import { LILA_CELLS } from "@oracle/content/lila";
import type { ConclusionInput, LilaVisitedMove } from "./lila-input";
import { dropRecap } from "./natal-validate";
import { concreteExperiment, MARKDOWN_START, splitParagraphs } from "./validate";

export type LilaValidationFailure = "route_fact" | "empty" | "format" | "length" | "stop_words" | "filler" | "overreach" | "missing_cell" | "vague";

export type GuideCheck = { cell: string; note: string | null };

const OVERREACH = /(?<![а-яё])(?:не\s*достой|недостой|глубинн[а-яё]+\s+убежд)/i;
// Не превращаем случайные особенности маршрута в характеристику личности.
const RANDOM_CAUSE = /(?:именно\s+поэтому\s+игра|игра\s+(?:неслучайно|специально)\s+привела|как\s+вы\s+уже\s+делали\s+(?:раньше|ранее)|отсутствие\s+повторных\s+посещений\s+(?:говорит|свидетельствует|показывает)|такой\s+подход\s+отражает\s+привычку)/i;
const RANDOM_INFERENCE = /(?:отсутствие\s+(?:возвратов|повторов|записей)|(?:число|количество)\s+(?:ходов|пауз|змей|стрел)|(?:паузы|повторные\s+визиты|возвраты|стрелы|змеи)(?:\s+на\s+поле)?)[^.!?…]{0,120}(?<!не\s)(?:говорит|говорят|свидетельству|указывает|указывают|доказыва|означает|означают|показыва)[^.!?…]{0,100}(?:вы\s|ваш|характер|гибкост|привычк|избеган|состояни)/i;
const INVENTED_FEELING = /вы\s+(?:обычно\s+|часто\s+)?(?:чувствуете|испытываете|боитесь|сталкиваетесь|исследовали)|справляетесь с чувством|страх(?:е|а)?\s+перед|желание\s+избежать/i;

export const lilaRetryHint = (reason: LilaValidationFailure): string => ({
  route_fact: "Прошлый ответ отклонён: неточно описан маршрут или запись игрока. Используй только факты из входа: не придумывай клеток, событий, чисел или действий.",
  empty: "Прошлый ответ отклонён: он был пустым. Верни текст.",
  format: "Прошлый ответ отклонён: в нём были заголовки, списки, Markdown или JSON. Верни только текст абзацами.",
  length: "Прошлый ответ отклонён по объёму: выдержи число абзацев и знаков из формата.",
  stop_words: "Прошлый ответ отклонён: в нём были обороты-предсказания. Пиши только как гипотезы для размышления.",
  filler: "Прошлый ответ отклонён: в нём были слова-связки («стоит заметить», «таким образом») или рассуждение о том, что было бы при другом числе записей. Напиши сразу по фактам партии.",
  overreach: "Прошлый ответ отклонён: в нём был вывод о достоинстве или чувство, которого нет в записи («не достойны», «вы чувствуете», «страх перед»). Не оценивай достоинство, не приписывай переживания и не делай выводов о человеке по случайным ходам, паузам или отсутствию возвратов.",
  missing_cell: "Прошлый ответ отклонён: в нём не названа клетка. Назови точно две различные клетки из visited в кавычках, не изменяй их названия. Для проводника — точное имя текущей клетки.",
  vague: "Прошлый ответ отклонён: в шаге на 7 дней не было однозначного ежедневного действия, времени, места или записи. Напиши: «Каждый вечер в 21:00 за столом запишите одну строку …» — с цифрами часа и местом.",
})[reason];

// Слова-связки («стоит заметить», «таким образом»): один раз допустим, два и больше — штамп. Так же устроена проверка разбора натальной карты
const FILLER = /(?<![а-яё])(стоит|следует|важно|интересно|необходимо)\s+(заметить|отметить)(?![а-яё])|(?<![а-яё])таким\s+образом(?![а-яё])/gi;
// Рассуждение о том, что было бы при другом числе записей: модель пересказывает инструкцию вместо главы
const HYPOTHETICAL_NOTES = /(?<![а-яё])если\s+бы\s+(?:[а-яё]+\s+){0,2}(?:записей|заметок|ходов)\s+(?:было\s+)?(?:меньше|больше)/i;
const fillerFailure = (text: string): boolean => (text.match(FILLER) ?? []).length > 1 || HYPOTHETICAL_NOTES.test(text);

const clean = (raw: string) => raw.replace(/^```\w*\s*$/gm, "").trim();
const looksFormatted = (paragraphs: readonly string[], raw: string) => raw.startsWith("{") || paragraphs.some((item) => MARKDOWN_START.test(item) || item.includes("**"));

export function validateGuideText(raw: string, check?: GuideCheck): { ok: true; text: string } | { ok: false; reason: LilaValidationFailure } {
  const text = clean(raw);
  if (!text) return { ok: false, reason: "empty" };
  const paragraphs = splitParagraphs(text);
  if (looksFormatted(paragraphs, text) || paragraphs.length > GUIDE_LIMITS.maxParagraphs) return { ok: false, reason: "format" };
  const joined = paragraphs.join("\n\n");
  if (joined.length < GUIDE_LIMITS.minChars || joined.length > GUIDE_LIMITS.maxChars) return { ok: false, reason: "length" };
  if (findStopPhrases(joined).length > 0) return { ok: false, reason: "stop_words" };
  if (fillerFailure(joined)) return { ok: false, reason: "filler" };
  if (OVERREACH.test(joined) || (RANDOM_INFERENCE.test(joined) || RANDOM_CAUSE.test(joined)) || (check && !check.note && INVENTED_FEELING.test(joined))) return { ok: false, reason: "overreach" };
  if (check && !joined.toLowerCase().includes(check.cell.toLowerCase())) return { ok: false, reason: "missing_cell" };
  return { ok: true, text: joined };
}

function namesEnoughCells(paragraphs: readonly string[], visited: readonly LilaVisitedMove[]): boolean {
  const text = paragraphs.join("\n");
  const names = [...new Set(visited.map((move) => move.cell))];
  const hits = names.filter((name) => text.toLocaleLowerCase("ru").includes(name.toLocaleLowerCase("ru"))).length;
  const need = Math.min(names.length, 2);
  return hits >= need;
}

export function validateConclusionChapter(raw: string, check?: { chapter: LilaConclusionChapterId; visited: readonly LilaVisitedMove[]; facts?: ConclusionInput["facts"]; notes?: ConclusionInput["notes"]; repeated?: ConclusionInput["repeated"] }): { ok: true; paragraphs: string[] } | { ok: false; reason: LilaValidationFailure } {
  const text = clean(raw);
  if (!text) return { ok: false, reason: "empty" };
  const paragraphs = splitParagraphs(text);
  if (looksFormatted(paragraphs, text)) return { ok: false, reason: "format" };
  if (paragraphs.length < CONCLUSION_LIMITS.minParagraphs || paragraphs.length > (check?.chapter === "path" ? 3 : CONCLUSION_LIMITS.maxParagraphs)) {
    return { ok: false, reason: paragraphs.length < CONCLUSION_LIMITS.minParagraphs ? "format" : "length" };
  }
  const chars = paragraphs.join("").length;
  // Для скудного исходного материала не требуем искусственно раздувать главу.
  const sparse = check?.chapter === "path" || check?.chapter === "noticed" && check.notes !== undefined && check.notes.length <= 2;
  if (chars < (sparse ? 420 : CONCLUSION_LIMITS.minChars) || chars > (check?.chapter === "path" ? 1200 : CONCLUSION_LIMITS.maxChars)) return { ok: false, reason: "length" };
  if (findStopPhrases(paragraphs.join("\n")).length > 0) return { ok: false, reason: "stop_words" };
  if (fillerFailure(paragraphs.join("\n"))) return { ok: false, reason: "filler" };
  if (OVERREACH.test(paragraphs.join("\n")) || (RANDOM_INFERENCE.test(paragraphs.join("\n")) || RANDOM_CAUSE.test(paragraphs.join("\n"))) || INVENTED_FEELING.test(paragraphs.join("\n"))) return { ok: false, reason: "overreach" };
  if (check?.facts) {
    const joined = paragraphs.join("\n");
    const norm = (s: string) => s.toLocaleLowerCase("ru").replace(/ё/g, "е").trim();
    const allowed = new Set([...check.visited.flatMap(m => [m.cell, m.from ?? ""]), ...(check.repeated ?? []).map(m => m.cell)].map(norm));
    const known = new Set(LILA_CELLS.map(cell => norm(cell.name)));
    for (const match of joined.matchAll(/«([^»]+)»/g)) {
      const name = norm(match[1]!);
      if (known.has(name) && !allowed.has(name)) return { ok: false, reason: "route_fact" };
    }
    // The route is rendered by the application; model prose must not retell it.
    if (check.chapter === "path" && /(?:после\s+клетки|\b\d+\s*(?:-й\s+)?ход|(?<![а-яё])зме[яёйиьюе](?![а-яё])|(?<![а-яё])стрел[ауыойе]?(?![а-яё])|(?:вы|фишка|путь|маршрут|партия)\s+(?:сначала\s+|затем\s+|неоднократно\s+)?(?:начал[асиь]*|попал[аи]*|оказал[асиь]*|переш[её]л[аи]*|вернул[асиь]*|прив[её]л[аи]*|остановил[асиь]*|дош[её]л[аи]*|посетил[аи]*|завершил[асиь]*))/iu.test(joined)) return { ok: false, reason: "route_fact" };
    if (!check.visited.length && /(?:вы\s+(?:посетили|прошли|изучали)|партия\s+приводила|на\s+клетке\s+«|посетили\s+разные\s+клетки|внимательн[а-яё]*\s+изучени[а-яё]*\s+игрового)/i.test(joined)) return { ok: false, reason: "route_fact" };
    if (check.notes?.length === 0 && /(?:вы\s+(?:записали|заметили|отметили|осознали|обнаружили)|в\s+ваших\s+записях\s+(?:звучит|появил[а-яё]*))/i.test(joined)) return { ok: false, reason: "route_fact" };
  }
  if (check?.chapter === "path" && check.visited.length > 0 && !namesEnoughCells(paragraphs, check.visited)) return { ok: false, reason: "missing_cell" };
  if (check?.chapter === "outcome" && !concreteExperiment(paragraphs.join("\n"))) return { ok: false, reason: "vague" };
  return { ok: true, paragraphs: dropRecap(paragraphs, CONCLUSION_LIMITS) };
}
