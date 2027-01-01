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
  ["Начало", "С чего проще начать? Если все три дела кажутся полезными, начните с того, на которое уйдёт меньше времени.", "О какой из трёх идей вы охотнее всего рассказали бы другу? Начните с неё."],
  ["Партнёрство", "Какое дело из этих трёх вам было бы приятнее сделать вдвоём? Кого вы позовёте?", "Какое из трёх дел выбрал бы ваш друг? Сначала попробуйте угадать, а потом спросите у него."],
  ["Разговор", "Проговорите вслух самую трудную фразу месяца. Как бы она звучала в обычном разговоре на кухне?", "Какую мысль с этой страницы вам хочется пересказать другу? Как бы вы сказали это своими словами?"],
  ["Порядок", "Какое из трёх дел легко забыть в суете? Для него пригодится напоминание в календаре.", "Какая из идей сэкономила вам время? Сохраните её на случай, когда снова будет много дел."],
  ["Перемены", "Если вы обычно ждёте, пока кто-то другой проявит инициативу, на этот раз сделайте первый шаг сами.", "Придумайте четвёртый вариант для той же ситуации. Возможно, он вам подойдёт больше остальных."],
  ["Забота", "Если сегодня сил хватит только на одно дело, какое из трёх облегчит вам завтрашний день?", "Какая из трёх идей порадует и вас, и близкого человека? Начните с неё."],
  ["Наблюдение", "Какую из трёх идей вам сразу захотелось пропустить? Возможно, вы уже пробовали что-то похожее. Как всё прошло тогда?", "Сначала ответьте на вопрос внизу страницы сами. Потом, если захотите, задайте его другу."],
  ["Результат", "Как вы поймёте, что дело стоило усилий? Решите заранее, какого результата ждёте.", "Сколько времени у вас ушло на это дело? Зная результат, вы бы взялись за него снова?"],
  ["Завершение", "Какая из трёх идей поможет закончить дело, к которому вы давно возвращаетесь мыслями?", "О чём вы хотели поговорить до конца года? Какая из этих идей поможет вернуться к разговору?"],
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
