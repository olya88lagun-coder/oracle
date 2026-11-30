import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { CompatCalculator } from "./CompatCalculator";

describe("CompatCalculator privacy explanation", () => {
  test("explains browser calculation and the PDF exception once before calculation", () => {
    const markup = renderToStaticMarkup(<CompatCalculator profileDate={null} signedIn={false} paidReports={false} paid={[]} />);

    expect(markup).toContain("Расчёт — в браузере. Даты отправляются на сервер только при создании PDF.");
    expect(markup).not.toContain("Дата партнёра нигде не сохраняется");
    expect(markup.match(/создании PDF/g)).toHaveLength(1);
  });
});
