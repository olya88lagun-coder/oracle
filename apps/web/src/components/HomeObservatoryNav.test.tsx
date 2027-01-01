import { expect, test } from "vitest";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { findHomeLinks } from "./HomeObservatoryNav";

test.each(["затмения", "ЗАТМЕНИЕ", "солнечное затмение", "лунное затмение", "затмения 2027 года", "когда солнечное затмение в 2027 году", "коридор затмений", "  2027   затмения "])(
  "finds the calendar for %s", query => {
    expect(findHomeLinks(query).map(([, href]) => href)).toEqual([ECLIPSE_PATH]);
  },
);

test("keeps the other navigation destinations and requires every search term", () => {
  expect(findHomeLinks("карта дня").map(([, href]) => href)).toEqual(["/taro/karta-dnya"]);
  expect(findHomeLinks("затмение 2037")).toHaveLength(0);
  expect(findHomeLinks("")).toContainEqual(expect.arrayContaining([ECLIPSE_PATH]));
});

test.each(["соляр", "СОЛЯР 2027", "рассчитать соляр бесплатно", "день рождения", "возвращение солнца"])(
  "finds the solar return for %s", query => {
    expect(findHomeLinks(query).map(([, href]) => href)).toEqual([SOLAR_PATH]);
  },
);
