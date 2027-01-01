import { calculateMatrix, calculatePersonalYear, calculateYearArcana, parseBirthDate } from "@oracle/core";
import type { YearPage } from "@oracle/db";

type Position = "E" | "A" | "D" | "love" | "money" | "annual";
type Practices = readonly [string, string, string];
export type MonthDraft = readonly [string, string, string, Practices, Practices, Practices, string, Position];
export const topics = ["Отношения", "Работа и деньги", "Для себя"] as const;
export const seasonImage = (month: number) => "season-" + (Math.floor((month % 12) / 3) + 1) + ".jpg";

export function yearProfile(iso: string, now: Date) {
  const birth = parseBirthDate(iso, now);
  const year = calculateYearArcana(iso, now);
  const personal = calculatePersonalYear(iso, now);
  if (!birth || !year || !personal) throw new Error("Invalid date");
  return { ...calculateMatrix(birth), ...year, value: personal.value };
}

// В октябре начинается второй круг. Не повторяем январскую подсказку.
const lenses = [
  ["Начало", "Для первой попытки выберите самое короткое из трёх дел. Этого достаточно.", "О какой из трёх идей вы охотнее всего рассказали бы другу? Начните с неё."],
  ["Партнёрство", "Обсудите одну из этих идей с близким человеком. Что он предложит в ответ?", "Сравните с другом, какое из трёх дел каждый из вас выбрал бы для себя."],
  ["Разговор", "Проговорите вслух самую трудную фразу месяца. Как бы она звучала в обычном разговоре на кухне?", "Найдите на этой странице мысль, которой хочется поделиться. Как бы вы передали её своими словами?"],
  ["Порядок", "О каком из трёх дел вам важно не забыть? Поставьте напоминание в календаре и укажите, с чего начать.", "Какая из идей сэкономила вам время? Сохраните её на случай, когда снова будет много дел."],
  ["Перемены", "Что вы обычно делаете в такой ситуации? Попробуйте на этот раз изменить одну деталь.", "Придумайте четвёртый вариант для той же ситуации. Возможно, он вам подойдёт больше остальных."],
  ["Забота", "Если сегодня сил хватит только на одно дело, какое из трёх облегчит вам завтрашний день?", "Какая из трёх идей порадует и вас, и близкого человека? Начните с неё."],
  ["Наблюдение", "Какое предложение вы сразу отвергли? Вспомните, что случилось в похожей ситуации в прошлый раз.", "Сначала ответьте на вопрос внизу страницы сами. Потом, если захотите, задайте его другу."],
  ["Результат", "Как вы поймёте, что дело стоило усилий? Решите заранее, какого результата ждёте.", "Сколько времени у вас ушло на это дело? Зная результат, вы бы взялись за него снова?"],
  ["Завершение", "Какая из трёх идей поможет закончить дело, к которому вы давно возвращаетесь мыслями?", "Вспомните один разговор, который начался в этом году. Удастся ли с помощью этой страницы его закончить?"],
] as const;

// Редакторская группировка упражнений по образу позиции, а не ещё один расчёт.
// Практическое действие, взаимодействие с человеком или самостоятельное наблюдение.
function forCard(variants: Practices, n: number) {
  if ([5, 6, 8, 14, 17, 19, 20, 21].includes(n)) return variants[1];
  if ([2, 9, 12, 13, 15, 18].includes(n)) return variants[2];
  return variants[0];
}

export function monthPage(p: ReturnType<typeof yearProfile>, month: number, draft: MonthDraft): YearPage {
  const [kicker, title, intro, love, work, self, question, key] = draft;
  const number = (p.value + month - 1) % 9 + 1;
  const [theme, first, second] = lenses[number - 1]!;
  return {
    id: "month-" + month, month, title, source: "fallback", kicker, card: p[key],
    paragraphs: [intro, "Личный месяц " + number + " · " + theme, forCard(love, p.love), forCard(work, p.money), forCard(self, p.E), month <= 9 ? first : second],
    question,
  };
}
