import { describe, expect, test } from "vitest";
import { SCENARIO_FIELDS, type ScenarioField } from "@oracle/core";
import { createPdfDoc, registerPdfFonts } from "./pdf-common";
import { pdfAssetsDir } from "./pdf-assets";
import { drawScenario } from "./pdf-journal";

function scenario(length: number) {
  const text = "Проверьте, какие слова помогают договориться и что меняется в разговоре. ";
  return Object.fromEntries(SCENARIO_FIELDS.map(field => [field, (text.repeat(Math.ceil(length / text.length))).slice(0, length)])) as Record<ScenarioField, string>;
}

describe("shared paid book scenario pagination", () => {
  for (const [length, pages] of [[200, 1], [650, 2]] as const) {
    test(`keeps ${length} character fields on ${pages} balanced page(s)`, () => {
      const doc = createPdfDoc({ Title: "Scenario test", Subject: "Pagination" });
      registerPdfFonts(doc, pdfAssetsDir());
      doc.y = 240;
      drawScenario(doc, scenario(length));
      expect(doc.bufferedPageRange().count).toBe(pages);
      doc.end();
    });
  }
});
