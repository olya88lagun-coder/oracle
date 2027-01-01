// Модуль загружается целиком через import("./solar-return") при расчёте.
import {
  computeNatalChart,
  eclipticLongitude,
  houseCusps,
  houseOf,
  natalChapterOutline,
  signOf,
  utcOffsetMinutes,
  type BirthMoment,
} from "@oracle/core/natal";
import type { NatalInput } from "@/lib/natal-input";
import { buildBirthMoment, type ZoneChoice } from "@/lib/natal-moment";

type Place = Pick<NatalInput["city"], "latitude" | "longitude" | "zone">;
type Birth = Pick<NatalInput, "date" | "time"> & { city: Place };

const DAY = 86_400_000;
const MINUTE = 60_000;
const MEAN_YEAR = 365.2422 * DAY;
const BIRTH_TIME_SHIFT = 5 * MINUTE;

// Считаем полные обороты от рождения. Для 29 февраля и границ года
// дата по местным часам может не совпадать с календарной годовщиной.
function crossing(birth: Date, target: number, cycles: number): Date {
  const estimate = birth.getTime() + cycles * MEAN_YEAR;
  // В окрестности возврата разность должна непрерывно пройти через 0,
  // в том числе при переходе через 360° в начале Овна.
  const delta = (ms: number) => (eclipticLongitude("sun", new Date(ms)) - target + 540) % 360 - 180;
  let left = estimate - 5 * DAY;
  let right = estimate + 5 * DAY;
  if (!(delta(left) < 0 && delta(right) > 0)) throw new RangeError("Не удалось определить момент соляра");
  while (right - left > 1) {
    const middle = Math.floor((left + right) / 2);
    if (delta(middle) < 0) left = middle;
    else right = middle;
  }
  return new Date(right);
}

// Округляем только для показа. Смещение берём на момент показа в городе соляра.
function localMinute(instant: Date, zone: string) {
  const ms = Math.round(instant.getTime() / MINUTE) * MINUTE;
  const offsetMinutes = utcOffsetMinutes(zone, ms);
  const iso = new Date(ms + offsetMinutes * MINUTE).toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16), offsetMinutes };
}

function previousCycle(at: Date, target: number, place: Place, cycles: number) {
  if (cycles === 1) return null;
  const instant = crossing(at, target, cycles - 1);
  const solarHouse = houseOf(target, houseCusps(instant, place.latitude, place.longitude));
  return { instant, solarHouse };
}

// При поправке времени рождения меняются и исходная долгота, и момент
// соляра. Для проверки границ достаточно пересчитать Солнце и дома.
function sample(birth: BirthMoment, place: Place, cycles: number, shift: number) {
  const at = new Date(birth.instant.getTime() + shift);
  const longitude = eclipticLongitude("sun", at);
  const instant = crossing(at, longitude, cycles);
  const houses = houseCusps(instant, place.latitude, place.longitude);
  return {
    natalHouse: houseOf(longitude, houseCusps(at, birth.latitude, birth.longitude)),
    solarHouse: houseOf(longitude, houses),
    ascendant: signOf(houses.cusps[0]).sign,
    previousHouse: previousCycle(at, longitude, place, cycles)?.solarHouse,
  };
}

// Вход после проверки полей формы. Один и тот же город встречи для обоих
// циклов. Место рождения сохраняется для натальной карты и книги.
export function calculateSolarReturn(input: Birth, year: number, place: Place = input.city, choice?: ZoneChoice) {
  if (input.time === null) return { kind: "unknown-time" } as const;
  const { moment, clock, correctedTime } = buildBirthMoment(input, choice);
  if (clock === "gap") return { kind: "gap", correctedTime } as const;
  if (clock === "ambiguous" && !choice) return { kind: "ambiguous" } as const;

  const cycles = year - Number(input.date.slice(0, 4));
  if (!Number.isInteger(year) || cycles < 1 || year > 9999) return { kind: "invalid-year" } as const;

  const natal = computeNatalChart(moment);
  const sun = natal.points.find(point => point.id === "sun");
  if (!sun?.house) throw new Error("Не удалось определить дом Солнца при рождении");
  const instant = crossing(moment.instant, sun.longitude, cycles);
  const solar = computeNatalChart({ instant, latitude: place.latitude, longitude: place.longitude, timeKnown: true });
  const solarHouse = solar.points.find(point => point.id === "sun")?.house;
  if (!solarHouse) throw new Error("Не удалось определить дом Солнца в соляре");
  const previous = previousCycle(moment.instant, sun.longitude, place, cycles);
  const samples = [-BIRTH_TIME_SHIFT, BIRTH_TIME_SHIFT].map(shift => sample(moment, place, cycles, shift));
  const sensitive = {
    natalHouse: samples.some(s => s.natalHouse !== sun.house),
    solarHouse: samples.some(s => s.solarHouse !== solarHouse),
    ascendant: samples.some(s => s.ascendant !== solar.ascendant?.sign),
  };

  // Подбираем главу по настоящему оглавлению карты рождения. Если дом
  // неоднозначен, персональную рекомендацию откладываем до уточнения времени.
  const chapters = natalChapterOutline(natal);
  const bookChapter = sensitive.natalHouse || sensitive.solarHouse
    ? null
    : chapters.find(chapter => chapter.houses.includes(solarHouse)) ?? chapters.find(chapter => chapter.id === "core") ?? null;

  return {
    kind: "ok",
    year,
    birthInstant: moment.instant,
    instant,
    local: localMinute(instant, place.zone),
    natal,
    solar,
    natalHouse: sun.house,
    solarHouse,
    sensitive,
    bookChapter,
    previous: previous && {
      year: year - 1,
      instant: previous.instant,
      solarHouse: previous.solarHouse,
      sensitive: samples.some(s => s.previousHouse !== previous.solarHouse),
    },
  } as const;
}
