import { calculateMatrix, parseBirthDate } from "@oracle/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ReportOffer } from "./ReportOffer";

test("a different profile date requires an explicit action before the purchase form", () => {
  const date = "1992-03-14";
  const matrix = calculateMatrix(parseBirthDate(date, new Date("2026-12-25"))!);
  const html = renderToStaticMarkup(<ReportOffer orderDate={date} state={{ kind: "save_first" }} matrix={matrix}
    dateChange={{ profileDate: "1990-01-15", date, status: "idle" }}
    onSaveDate={async () => true} />);
  expect(html).toContain("14.03.1992");
  expect(html).toContain("15.01.1990");
  expect(html).toContain("Сохранить дату расчёта");
  expect(html).not.toContain('type="submit"');
  expect(html).not.toContain('type="email"');
});

test.each(["guest", "buy"] as const)("shows the selected date before checkout for %s", (kind) => {
  const orderDate = "1992-03-14";
  const matrix = calculateMatrix(parseBirthDate(orderDate, new Date("2026-12-25"))!);
  const html = renderToStaticMarkup(<ReportOffer orderDate={orderDate} state={{ kind }} matrix={matrix} onSaveDate={async () => true} />);
  expect(html).toContain("Разбор на дату <strong>14.03.1992</strong>");
  expect(html).not.toContain(orderDate);
});


test("guest can inspect the example without leaving the calculation and sees that login is not payment", () => {
  const orderDate = "1992-03-14";
  const matrix = calculateMatrix(parseBirthDate(orderDate, new Date("2026-12-25"))!);
  const html = renderToStaticMarkup(<ReportOffer orderDate={orderDate} state={{ kind: "guest" }} matrix={matrix} onSaveDate={async () => true} />);
  expect(html).toContain("Вход через VK сам по себе ничего не списывает");
  expect(html).toMatch(/href="\/matrica-sudby\/primer"[^>]*target="_blank"|target="_blank"[^>]*href="\/matrica-sudby\/primer"/);
  expect(html).toContain("Войти и купить разбор");
});
