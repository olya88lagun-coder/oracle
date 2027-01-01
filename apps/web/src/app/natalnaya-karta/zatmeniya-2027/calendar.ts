import { NATAL_PATH } from "@/lib/natal-paths";

export const ECLIPSE_PATH = `${NATAL_PATH}/zatmeniya-2027`;

// Dates are Moscow civil dates, not UTC. The displayed global maximum and
// the conjunction / opposition used for the natal projection are distinct.
// https://eclipse.gsfc.nasa.gov/OH/OH2027.html
// Phase times from Astronomy Engine SearchMoonPhase(0 or 180, ..., 1.5).
export const EVENTS = [
  { id: "6-fevralya", date: "6 февраля", max: "2027-02-06T19:00:00+03:00", moon: false, kind: "Кольцеобразное солнечное", phase: "2027-02-06T15:56:47.415Z" },
  { id: "21-fevralya", date: "21 февраля", max: "2027-02-21T02:13:00+03:00", moon: true, kind: "Полутеневое лунное", phase: "2027-02-20T23:24:07.298Z" },
  { id: "18-iyulya", date: "18 июля", max: "2027-07-18T19:03:00+03:00", moon: true, kind: "Полутеневое лунное", phase: "2027-07-18T15:45:36.038Z" },
  { id: "2-avgusta", date: "2 августа", max: "2027-08-02T13:07:00+03:00", moon: false, kind: "Полное солнечное", phase: "2027-08-02T10:05:42.274Z" },
  { id: "17-avgusta", date: "17 августа", max: "2027-08-17T10:14:00+03:00", moon: true, kind: "Полутеневое лунное", phase: "2027-08-17T07:29:19.949Z" },
] as const;

export type Eclipse = typeof EVENTS[number];
export type EventId = Eclipse["id"];
export function eventById(id: unknown) {
  return EVENTS.find(item => item.id === id);
}

export function nearestEvent(now: number): Eclipse {
  return EVENTS.find(item => Date.parse(item.max) >= now) ?? EVENTS[EVENTS.length - 1]!;
}

export const FAQ = [
  ["Что такое коридор затмений?", "Так в астрологии называют промежуток между затмениями одного сезона. В 2027 году по Москве это 6–21 февраля и 18 июля – 17 августа. Летом в календаре три события, включая очень слабое полутеневое затмение 18 июля."],
  ["Почему лунное затмение указано 21 февраля, а не 20-го?", "Максимум наступает 20 февраля в 23:13 по всемирному времени. В Москве к этому моменту уже 21 февраля, 02:13. В календаре все пять дат указаны по Москве."],
  ["Что такое дом в натальной карте?", "Карту рождения делят на двенадцать секторов. В астрологии каждый из них связывают с определённой темой. Например, третий дом — с общением и учёбой, седьмой — с партнёрством."],
  ["Как узнать, в какой дом попадает затмение?", "Укажите местное время и город рождения. Мы определим границы домов в системе Плацидуса, а на высоких широтах при необходимости используем систему Порфирия. Для солнечного затмения берём положение Солнца в новолуние, для лунного — положение Луны в полнолуние. Время точной фазы может немного отличаться от максимума затмения."],
  ["Будет ли затмение видно из моего города?", "Здесь собраны затмения по всему миру. Город рождения нужен для построения карты. Видимость затмения зависит от места наблюдения."],
] as const;
