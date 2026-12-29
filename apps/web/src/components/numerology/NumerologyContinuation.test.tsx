import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { NumerologyBookNote } from "./NumerologyBookNote";
import { NumerologyMatrixContinuation, ThreadContinuation } from "./NumerologyContinuation";

test("matrix and compatibility clearly separate the optional paid product from the free practice", () => {
  const matrix = renderToStaticMarkup(<NumerologyMatrixContinuation from="fate_meaning" />);
  expect(matrix).toContain('href="/matrica-sudby"');
  expect(matrix).toContain('href="/matrica-sudby/primer"');
  expect(matrix).toContain("бесплатная");
  expect(matrix).toContain("платную");
  const compat = renderToStaticMarkup(<NumerologyBookNote product="compat" />);
  expect(compat).toContain("платный полный разбор");
  expect(compat).not.toContain("<a ");
});

test("thread continuation uses a plain route without leaking a date and gates the example", () => {
  const closed = renderToStaticMarkup(<ThreadContinuation iso="1990-03-07" from="personal_year" />);
  expect(closed).toContain('href="/numerologiya/grafik-sudby"');
  expect(closed).toContain("Построить Нить по этой дате");
  expect(closed).not.toContain("1990-03-07");
  expect(closed).not.toContain("/primer");
  const open = renderToStaticMarkup(<ThreadContinuation example from="personal_year_meaning" />);
  expect(open).toContain("Построить Нить бесплатно");
  expect(open).toContain('href="/numerologiya/grafik-sudby/primer"');
  expect(open).toContain("платный формат");
});
