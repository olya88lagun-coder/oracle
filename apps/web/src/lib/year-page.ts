import { arcanumByNumber } from "@oracle/content";
import { calculateMatrix, calculatePersonalYear, calculateYearArcana, parseBirthDate } from "@oracle/core";
import type { YearPage } from "@oracle/db";

const labels = { E: "Центр Матрицы", A: "Первое впечатление", D: "Задача", love: "Отношения", money: "Деньги и дело", annual: "Число года по вашей дате" };
type Practices = readonly [string, string, string];
export type MonthDraft = readonly [string, string, string, Practices, Practices, Practices, string, keyof typeof labels];
export const topics = ["Отношения", "Работа и деньги", "Для себя"] as const;
export const seasonImage = (month: number) => "season-" + (Math.floor((month % 12) / 3) + 1) + ".jpg";

export function yearProfile(iso: string, now: Date) {
  const birth = parseBirthDate(iso, now);
  const year = calculateYearArcana(iso, now);
  const personal = calculatePersonalYear(iso, now);
  if (!birth || !year || !personal) throw new Error("Invalid date");
  return { ...calculateMatrix(birth), ...year, value: personal.value };
}

// Девять тем в календарной последовательности. Во втором круге даём другую практику.
const lenses = [
  ["Начните с того, что можно сделать без подготовки.", "Предложите свой вариант первым. Оставьте собеседнику время на ответ."],
  ["Оставьте между вопросом и решением хотя бы одну ночь.", "Спросите, кто хотел бы присоединиться и на каких условиях."],
  ["Попробуйте рассказать о замысле вслух. На каких словах меняется голос?", "Найдите для этой истории свой способ выражения — письмо, рисунок или снимок."],
  ["Назначьте для первой попытки конкретное время и место.", "Уберите одну лишнюю операцию, чтобы в следующий раз начать было проще."],
  ["Попробуйте нарушить одно привычное правило и сравните ощущения.", "Сохраните возможность передумать. Для проверки достаточно одной попытки."],
  ["Подумайте, кому станет легче от этого решения. Есть ли в списке вы сами?", "Выберите посильную долю участия и заранее скажите, где она заканчивается."],
  ["Прежде чем спросить совета, запишите собственный ответ.", "Оставьте десять минут тишины после опыта. Что вы заметили только сейчас?"],
  ["Заранее назовите один видимый результат, по которому узнаете, что получилось.", "Сравните затраченное время с тем, что получили взамен. Хочется повторить?"],
  ["Вспомните, какое старое обещание пора выполнить или пересмотреть.", "Решите, что хочется сохранить на память, а что уже можно отпустить."],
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
  const card = arcanumByNumber(p[key]);
  const perspective = lenses[(p.value + month - 1) % 9]![month <= 9 ? 0 : 1];
  return {
    id: "month-" + month, month, title, source: "fallback", kicker, card: card.number,
    paragraphs: [intro, labels[key] + " · " + card.name + " · " + card.keywords.join(", "), forCard(love, p.love), forCard(work, p.money), forCard(self, p.E), perspective],
    question,
  };
}
