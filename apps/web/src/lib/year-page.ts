import { calculateMatrix, calculatePersonalYear, calculateYearArcana, parseBirthDate } from "@oracle/core";
import type { YearPage } from "@oracle/db";

type Position = "E" | "A" | "D" | "love" | "money" | "annual";
type Practices = readonly [string, string, string];
type Scene = readonly [title: string, opening: string, question: string];
type Variations = readonly [Scene, Scene, Practices, Practices, Practices];
// The first eight fields remain readable by a tab opened before this edition.
export type MonthDraft = readonly [string, string, string, Practices, Practices, Practices, string, Position, Variations?];
export const frameLabels = ["Мой первый шаг", "В работе", "Моё правило"] as const;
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

// Для каждого аркана выбираем вид практики в четырёх ситуациях:
// начало, договорённость, пересмотр и завершение. Индексы 0–2 — привычный
// способ (дело, разговор, наблюдение), 3–5 — проба, обмен и границы.
const routes: Readonly<Record<number, readonly [number, number, number, number]>> = {
  1: [3, 0, 3, 0], 2: [2, 1, 2, 4], 3: [0, 4, 3, 2], 4: [0, 5, 0, 5],
  5: [1, 4, 2, 0], 6: [1, 1, 4, 5], 7: [3, 0, 5, 0], 8: [0, 1, 5, 4],
  9: [2, 5, 2, 3], 10: [3, 4, 0, 2], 11: [0, 4, 4, 1], 12: [2, 5, 3, 2],
  13: [5, 2, 0, 5], 14: [1, 4, 3, 0], 15: [2, 5, 5, 3], 16: [0, 3, 5, 2],
  17: [4, 1, 3, 4], 18: [2, 1, 2, 5], 19: [3, 4, 1, 4], 20: [4, 2, 3, 1],
  21: [1, 4, 0, 0], 22: [3, 5, 4, 3],
};

export type Profile = ReturnType<typeof yearProfile>;

export function monthPage(p: Profile, month: number, draft: MonthDraft): YearPage {
  const [kicker, baseTitle, baseIntro, love, work, self, baseQuestion, key, extra] = draft;
  const number = (p.value + month - 1) % 9 + 1;
  const [theme, first, second] = lenses[number - 1]!;
  const phase = [0, 1, 0, 2, 0, 1, 2, 3, 3][number - 1]!;
  const pick = (card: number) => routes[card]![phase]!;
  const story = pick(p[key]) % 3;
  const [title, intro, question] = extra && story ? extra[story === 1 ? 0 : 1] : [baseTitle, baseIntro, baseQuestion];
  // В начале квартала — основные позиции, затем внутренняя линия Матрицы,
  // в конце — задача, способ действовать и аркан года.
  const positions = [
    [p.love, p.money, p.E], [p.heart, p.C2, p.A], [p.D2, p.D, p.arcanum],
  ] as const;
  const cards = positions[(month - 1) % 3]!;
  const tasks = [love, work, self].map((choices, i) => {
    const index = pick(cards[i]!);
    return index < 3 || !extra ? choices[index % 3]! : extra[i + 2]![index - 3]!;
  });
  return {
    id: "month-" + month, month, title, source: "fallback", kicker, card: p[key],
    paragraphs: [intro, "Личный месяц " + number + " · " + theme, ...tasks, month <= 9 ? first : second],
    question,
  };
}
