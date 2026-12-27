import { calculateMatrix } from "@oracle/core";
import { computeNatalChart } from "@oracle/core/natal";
import { fallbackNatalReport, generateReport } from "@oracle/ai";
import { expect, test } from "vitest";
import { pdfAssetsDir } from "./pdf-assets";
import { buildReportPdf } from "./report-pdf";
import { buildNatalReportPdf } from "./natal-report-pdf";

// Синтетические данные; проверяем фактическую сборку, а не PDF-макет.
test("builds complete Matrix and natal PDFs with the new pagination", async () => {
  const assetsDir = pdfAssetsDir();
  const date = "1992-08-25";
  const matrix = calculateMatrix({ year: 1992, month: 8, day: 25 });
  const matrixPdf = await buildReportPdf({ matrix, birthDate: date, chapters: await generateReport(null, matrix), assetsDir });
  const chart = computeNatalChart({ instant: new Date("1992-08-25T09:30:00Z"), latitude: 55.7558, longitude: 37.6173, timeKnown: true });
  const natalPdf = await buildNatalReportPdf({ chapters: fallbackNatalReport(chart), date, placeName: "Москва", chartData: { chart, birth: { city: "Москва", date, time: "12:30" } }, assetsDir });
  for (const [pdf, minPages, maxPages] of [[matrixPdf, 10, 14], [natalPdf, 13, 21]] as const) {
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const pages = pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0;
    expect(pages).toBeGreaterThanOrEqual(minPages);
    expect(pages).toBeLessThanOrEqual(maxPages);
  }
});
