import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { HomeSeasonal } from "./HomeSeasonal";

const render = (instant: string) => renderToStaticMarkup(<HomeSeasonal now={new Date(instant)} />);

test("keeps the annual arcana through the last second of January in Moscow", () => {
  const html = render("2027-01-31T20:59:59Z");
  expect(html).toContain('href="/arkan-2027"');
  expect(html).not.toContain(ECLIPSE_PATH);
});

test.each([
  ["2027-01-31T21:00:00Z", "6 и 21 февраля"],
  ["2027-02-21T20:59:59Z", "6 и 21 февраля"],
  ["2027-07-04T21:00:00Z", "18 июля, 2 и 17 августа"],
  ["2027-08-17T20:59:59Z", "18 июля, 2 и 17 августа"],
])("shows the right eclipse dates and one link at %s", (instant, dates) => {
  const html = render(instant);
  expect(html).toContain(dates);
  expect(html).toContain(`href="${ECLIPSE_PATH}"`);
  expect(html.match(/<a /g)).toHaveLength(1);
});

test.each(["2027-02-21T21:00:00Z", "2027-07-04T20:59:59Z", "2027-08-17T21:00:00Z", "2028-01-05T00:00:00Z"])(
  "removes the whole slot at %s", instant => expect(render(instant)).toBe(""),
);
