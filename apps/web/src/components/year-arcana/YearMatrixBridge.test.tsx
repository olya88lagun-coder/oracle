import { arcanumByNumber } from "@oracle/content";
import { calculateMatrix, parseBirthDate } from "@oracle/core";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { YearMatrixBridge, YearMatrixEntry } from "./YearMatrixBridge";

test("the bridge names the three key arcana of the person's matrix and offers the free calculation", () => {
  const markup = renderToStaticMarkup(<YearMatrixBridge annualCard={arcanumByNumber(5)} iso="1992-03-14" />);
  const matrix = calculateMatrix(parseBirthDate("1992-03-14", new Date("2026-11-14"))!);
  expect(markup).toContain("Как связаны Иерофант и ваша Матрица?");
  for (const point of ["A", "E", "D"] as const) expect(markup).toContain(arcanumByNumber(matrix[point]).name);
  expect(markup).toContain("Открыть Матрицу бесплатно");
  expect(markup).toContain('href="/matrica-sudby"');
  expect(markup).toContain('class="matrix-diagram"');
  expect(markup).not.toContain("<details");
  // Дата в разметке и в адресе не появляется
  expect(markup).not.toContain("1992-03-14");
});

test("a broken date renders nothing", () => {
  expect(renderToStaticMarkup(<YearMatrixBridge annualCard={arcanumByNumber(5)} iso="not-a-date" />)).toBe("");
});


test("the early entry is free, uses the existing return target and never puts the date in the URL", () => {
  const markup = renderToStaticMarkup(<YearMatrixEntry iso="1992-03-14" />);
  expect(markup).toContain('href="/matrica-sudby"');
  expect(markup).toContain('id="year-link-year"');
  expect(markup).toContain("Моя Матрица — бесплатно");
  expect(markup).toContain("Без регистрации и повторного ввода даты");
  expect(markup).not.toContain("1992-03-14");
});
