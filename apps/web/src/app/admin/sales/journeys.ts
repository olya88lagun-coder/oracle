import { newGoalsSince } from "./goals";
import { label, type Period } from "./model";

type Step = readonly [number, string, string?];
export const squareGoalsSince = "2026-12-26";
const matrix: Step[] = [[665253710,"Увидели предложение Матрицы"],[665253939,"Выбрали разбор Матрицы"]];
const checkout: Step[] = [
  [749195655,"Открыли пример",newGoalsSince],
  [749194631,"Нажали «Войти»",newGoalsSince],
  [749195012,"Перешли в VK",newGoalsSince],
  [749195331,"Вернулись после входа",newGoalsSince],
  [749195915,"Начали ввод почты",newGoalsSince],
  [749196263,"Ошибка в почте",newGoalsSince],
  [749196625,"Отправили форму",newGoalsSince],
  [749196984,"Ошибка сохранения данных",newGoalsSince],
  [674074681,"Переход к оплате"],
  [674074694,"Ошибка оформления"],
];
type Journey = { key: string; title: string; base: Step; steps: Step[]; paid: number };
export const journeys: Journey[] = [
  { key:"arcana", title:"Аркан → Матрица", base:[674792723,"Рассчитали Аркан"], steps:[
    [748939066,"Увидели тему года",newGoalsSince],
    [748939469,"Увидели кнопку Матрицы",newGoalsSince],
    [674792730,"Перешли к Матрице"],
    [748938362,"Открылся результат Матрицы",newGoalsSince],
    [674792729,"Увидели платный блок Аркана"],
    [735930590,"Нажали на платный разбор в Аркане"],
    ...matrix,
  ], paid:665254079 },
  { key:"year", title:"Мой 2027", base:[779110608,"Увидели книгу","2027-01-01"], steps:[
    [779111183,"Открыли бесплатный месяц","2027-01-01"],
    [779111603,"Увидели предложение покупки","2027-01-01"],
    [779111870,"Выбрали покупку","2027-01-01"],
  ], paid:779112295 },
  { key:"landing", title:"Вход с Аркана", base:[0,"Начали визит с Аркана 2027"], steps:[
    [674792723,"Рассчитали Аркан"], [674792730,"Перешли к Матрице"],
    [748938362,"Открылся результат Матрицы",newGoalsSince], ...matrix,
  ], paid:665254079 },
  { key:"square", title:"Квадрат → Матрица", base:[679924592,"Построили квадрат"], steps:[[752664686,"Увидели переход к Матрице",squareGoalsSince],[679924621,"Перешли к Матрице"],...matrix], paid:665254079 },
  { key:"pair", title:"Квадрат пары", base:[679924602,"Сравнили квадраты"], steps:[[752665448,"Увидели переход к общему аркану",squareGoalsSince],[752663235,"Перешли к общему аркану",squareGoalsSince],[666485656,"Рассчитали совместимость"],[666347001,"Увидели предложение для пары"],[666347038,"Выбрали разбор пары"]], paid:665254079 },
  { key:"numbers", title:"Нумерология", base:[679924471,"Сделали расчёт"], steps:[[679924503,"Перешли к Матрице"],...matrix], paid:665254079 },
  { key:"year", title:"Личный год", base:[679924525,"Рассчитали личный год"], steps:[[679924532,"Перешли к Аркану"],[674792723,"Рассчитали Аркан"],...matrix], paid:665254079 },
  { key:"moon", title:"Луна", base:[690098371,"Перешли к натальной карте"], steps:[[674074699,"Рассчитали карту"],[674074749,"Увидели предложение книги"],[674074752,"Выбрали книгу"]], paid:674074755 },
  { key:"matrix", title:"Матрица", base:[665253710,"Увидели предложение Матрицы"], steps:[[665253939,"Выбрали разбор Матрицы"]], paid:665254079 },
  { key:"natal", title:"Натальная карта", base:[674074749,"Увидели предложение книги"], steps:[[674074752,"Выбрали книгу"]], paid:674074755 },
  { key:"lila", title:"Лила", base:[674074648,"Увидели предложение проводника"], steps:[[674074676,"Гость выбрал вход"],[666486054,"Нажали оплату"]], paid:666486164 },
  { key:"thread", title:"Нить", base:[749192382,"Увидели предложение книги",newGoalsSince], steps:[[749192746,"Выбрали книгу",newGoalsSince]], paid:749193137 },
];

export function journeyFor(key?: string) {
  return journeys.find(item => item.key === key) ?? journeys[0]!;
}

export function stepsFor(route: Journey): Step[] {
  // The reports API accepts at most 20 metrics, including the visit count.
  const paid: Step = [route.paid, route.paid === 665254079 ? "Цель оплаты Матрицы или пары" : "Цель оплаты продукта"];
  if (route.key === "year") return [...route.steps, ...checkout.slice(1), [779112778, "Открыли полную книгу", "2027-01-01"], [route.paid, "Цель оплаты книги", "2027-01-01"]];
  return [...route.steps, ...checkout, paid];
}

type WindowDates = { first: string; last: string; title: string };
export function windows(p: Period): [WindowDates, WindowDates] {
  const first = new Date(Date.parse(p.first) - p.size * 86400000).toISOString().slice(0,10);
  const last = new Date(Date.parse(p.first) - 86400000).toISOString().slice(0,10);
  const range = (from: string, to: string) => ({
    first: from, last: to, title: label(from) + (p.size > 1 ? " – " + label(to) : ""),
  });
  return [range(p.first,p.last),range(first,last)];
}

export type Segment = {
  visits: number;
  counts: number[];
  sources: { name: string; visits: number; paid: number }[];
};
