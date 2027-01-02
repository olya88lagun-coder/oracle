import { angularDistance, natalChapterOutline, type NatalChart } from "@oracle/core/natal";
import { describe, expect, test } from "vitest";
import { calculateSolarReturn } from "./solar-return";

const moscow = { latitude: 55.7558, longitude: 37.6173, zone: "Europe/Moscow" };
const chelyabinsk = { latitude: 55.1644, longitude: 61.4368, zone: "Asia/Yekaterinburg" };
const newYork = { latitude: 40.7128, longitude: -74.006, zone: "America/New_York" };
const demo = { date: "1990-03-07", time: "12:25", city: moscow };

function calculate(...args: Parameters<typeof calculateSolarReturn>) {
  const result = calculateSolarReturn(...args);
  if (result.kind !== "ok") throw new Error(result.kind);
  return result;
}

function sun(chart: NatalChart) {
  const point = chart.points.find(p => p.id === "sun");
  if (!point) throw new Error("Нет Солнца");
  return point;
}

describe("Возвращение Солнца", () => {
  // Независимые опорные точки, Swiss Ephemeris 2.10.03 (Moshier, SEFLG_MOSEPH).
  // swe_calc_ut для Солнца в момент рождения, swe_solcross_ut для этой долготы
  // от пяти дней до годовщины, swe_houses в момент возврата (P, выше 66° — O).
  // Вход и выход в UTC. Допуски учитывают разницу моделей, а не точность поиска корня.
  test.each([
    ["Москва", "1990-03-07", "09:25", 55.7558, 37.6173, "03-07T08:43:22.605", 10, 100.9110],
    ["Мурманск", "1990-03-07", "09:00", 68.9585, 33.0827, "03-07T08:18:23.965", 10, 120.9372],
    ["Кейптаун", "1960-02-29", "00:00", -33.9249, 18.4241, "02-28T06:08:05.257", 12, 358.5576],
    ["Сидней", "1985-12-25", "03:30", -33.8688, 151.2093, "12-25T08:02:41.779", 7, 79.8057],
    ["Кито", "1999-09-09", "09:09", -0.1807, -78.4678, "09-09T03:28:27.674", 4, 53.9285],
    ["Лондон", "1900-01-01", "12:00", 51.5074, -0.1278, "01-01T08:04:29.756", 1, 278.4478],
  ] as const)("%s, %s", (_, date, time, latitude, longitude, expected, house, ascendant) => {
    const city = { latitude, longitude, zone: "UTC" };
    const r = calculate({ date, time, city }, 2027);
    expect(Math.abs(r.instant.getTime() - Date.parse("2027-" + expected + "Z"))).toBeLessThan(60_000);
    expect(angularDistance(sun(r.natal).longitude, sun(r.solar).longitude)).toBeLessThan(0.00000002);
    expect(r.solarHouse).toBe(house);
    expect(r.solar.houses?.system).toBe(Math.abs(latitude) > 66 ? "porphyry" : "placidus");
    expect(angularDistance(r.solar.ascendant!.longitude, ascendant)).toBeLessThan(0.25);
  });

  // Контроль четырёх долгот по таблице Фреда Эспенака (GMT с точностью до минуты)
  // https://www.astropixels.com/ephemeris/soleq2001.html
  test.each([
    ["2001-03-20", "13:31", "2027-03-20T20:25Z"],
    ["2001-06-21", "07:38", "2027-06-21T14:11Z"],
    ["2001-09-22", "23:05", "2027-09-23T06:02Z"],
    ["2001-12-21", "19:22", "2027-12-22T02:43Z"],
  ])("равноденствие или солнцестояние %s", (date, time, expected) => {
    const r = calculate({ date, time, city: { ...moscow, zone: "UTC" } }, 2027);
    expect(Math.abs(r.instant.getTime() - Date.parse(expected))).toBeLessThan(120_000);
  });

  test("переезд меняет дома в обоих циклах, карта рождения остаётся прежней", () => {
    const here = calculate(demo, 2027);
    const away = calculate(demo, 2027, chelyabinsk);
    expect(away.instant).toEqual(here.instant);
    expect(away.natal).toEqual(here.natal);
    expect(here.local).toEqual({ date: "2027-03-07", time: "11:43", offsetMinutes: 180 });
    expect(away.local).toEqual({ date: "2027-03-07", time: "13:43", offsetMinutes: 300 });
    expect([here.solarHouse, away.solarHouse]).toEqual([10, 9]);
    expect([here.previous?.solarHouse, away.previous?.solarHouse]).toEqual([1, 12]);
    const lastYear = calculate(demo, 2026, chelyabinsk);
    expect(away.previous).toMatchObject({ year: 2026, instant: lastYear.instant, solarHouse: lastYear.solarHouse });
    expect(here.bookChapter).toEqual(natalChapterOutline(here.natal).find(c => c.id === "work"));
    expect(away.bookChapter).toEqual(natalChapterOutline(here.natal).find(c => c.id === "mind"));
  });

  test("отсчёт от местного года рождения по обе стороны линии перемены даты", () => {
    const island = { latitude: 1.8721, longitude: -157.4278, zone: "Pacific/Kiritimati" };
    const jan = calculate({ date: "2000-01-01", time: "00:15", city: island }, 2027);
    const dec = calculate({ date: "2000-12-31", time: "23:45", city: newYork }, 2027);
    expect(jan.birthInstant.getUTCFullYear()).toBe(1999);
    expect(dec.birthInstant.getUTCFullYear()).toBe(2001);
    expect(jan.local.date).toBe("2026-12-31");
    expect(dec.local.date).toBe("2028-01-01");
  });

  test("первый оборот без сравнения с годом рождения", () => {
    expect(calculate(demo, 1991).previous).toBeNull();
  });

  test("при округлении до полуночи меняется местная дата, момент для карты сохраняет секунды", () => {
    const result = calculate({ ...demo, time: "18:55" }, 2028);
    expect(result.instant.toISOString()).toMatch(/^2028-03-06T20:59:/);
    expect(result.local).toMatchObject({ date: "2028-03-07", time: "00:00" });
  });

  test.each([1989, 1990, 2027.5, NaN, Infinity, 10000])("недопустимый год %s", year => {
    expect(calculateSolarReturn(demo, year)).toEqual({ kind: "invalid-year" });
  });
});

describe("Время рождения и границы домов", () => {
  test("без времени не подставляем полдень, при переводе часов ждём уточнения", () => {
    expect(calculateSolarReturn({ ...demo, time: null }, 2027)).toEqual({ kind: "unknown-time" });
    const gap = { date: "1990-04-01", time: "02:30", city: newYork };
    expect(calculateSolarReturn(gap, 2027)).toEqual({ kind: "gap", correctedTime: "03:30" });
    const twice = { date: "1990-10-28", time: "01:30", city: newYork };
    expect(calculateSolarReturn(twice, 2027)).toEqual({ kind: "ambiguous" });
    const a = calculate(twice, 2027, newYork, "first");
    const b = calculate(twice, 2027, newYork, "second");
    expect(a.birthInstant.toISOString()).toBe("1990-10-28T05:30:00.000Z");
    expect(b.birthInstant.toISOString()).toBe("1990-10-28T06:30:00.000Z");
    expect(Math.abs(b.instant.getTime() - a.instant.getTime() - 3_600_000)).toBeLessThan(5_000);
  });

  test("у границы 9 и 10 домов выбор главы ненадёжен даже при расхождении около минуты", () => {
    const city = { latitude: 1.3521, longitude: 103.8198, zone: "Asia/Singapore" };
    const input = { date: "2010-10-10", time: "10:00", city };
    const r = calculate(input, 2027);
    // Swiss Ephemeris даёт 9-й дом, вторая модель может дать 10-й.
    expect(Math.abs(r.instant.getTime() - Date.parse("2027-10-10T04:52:08.393Z"))).toBeLessThan(90_000);
    expect([9, 10]).toContain(r.solarHouse);
    expect(r.sensitive.solarHouse).toBe(true);
    expect(r.bookChapter).toBeNull();
    expect(calculate(input, 2028).previous?.sensitive).toBe(true);
  });

  test("отдельно отмечаем границу в карте рождения и смену знака асцендента в соляре", () => {
    const birthEdge = calculate({ ...demo, time: "00:40" }, 2027);
    expect(birthEdge.sensitive).toEqual({ natalHouse: true, solarHouse: false, ascendant: false });
    expect(birthEdge.bookChapter).toBeNull();
    const ascEdge = calculate({ ...demo, time: "02:10" }, 2027);
    expect(ascEdge.sensitive).toEqual({ natalHouse: false, solarHouse: false, ascendant: true });
  });

  test("у границы 10 и 11 домов заметна даже разница в 24 секунды", () => {
    const city = { ...moscow, zone: "UTC" };
    const result = calculate({ date: "2001-12-21", time: "19:22", city }, 2028);
    expect(Math.abs(result.instant.getTime() - Date.parse("2028-12-21T08:20:11.288Z"))).toBeLessThan(60_000);
    expect([10, 11]).toContain(result.solarHouse);
    expect(result.sensitive.solarHouse).toBe(true);
    expect(result.bookChapter).toBeNull();
  });

  test("главы берём из натальной книги для всех 12 домов", () => {
    // Стабильные примеры для Москвы, 7 марта 1990 по местному времени.
    const times = ["07:25", "05:25", "03:25", "23:25", "21:25", "19:25", "17:25", "15:25", "13:55", "12:25", "11:25", "09:25"];
    const ids = ["core", "work", "mind", "core", "action", "work", "love", "love", "mind", "work", "growth", "depth"];
    times.forEach((time, index) => {
      const r = calculate({ ...demo, time }, 2027);
      const house = index + 1;
      expect(r.solarHouse).toBe(house);
      expect(r.bookChapter?.id).toBe(ids[index]);
    });
  });
});
