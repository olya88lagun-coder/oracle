import { calculateLifeThread, THREAD_CHAPTER_IDS } from "@oracle/core";
import { buildThreadReport } from "@oracle/content/thread-report";
import { numerologyText } from "@oracle/content/numerology";
import { describe, expect, test } from "vitest";
import { pdfAssetsDir } from "./pdf-assets";
import { buildThreadReportPdf } from "./thread-report-pdf";

const today = new Date("2026-12-28T12:00:00Z");

describe("thread PDF editorial edition", () => {
  test("all nine covers and chapters render compactly with twelve linked months", async () => {
    const values = new Set<number>();
    for (let i = 1; i <= 9; i++) {
      const birthDate = `1990-01-0${i}`;
      const thread = calculateLifeThread(birthDate, today)!;
      values.add(thread.years.find(y => y.year === thread.currentYear)!.value);
      const pdf = await buildThreadReportPdf({
        chapters: buildThreadReport(thread, numerologyText),
        birthDate, today, assetsDir: pdfAssetsDir(), demo: true,
      });
      expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
      const raw = pdf.toString("latin1");
      const pages = raw.match(/\/Type \/Page\n/g)?.length ?? 0;
      expect(pages, birthDate).toBeGreaterThanOrEqual(10);
      expect(pages, birthDate).toBeLessThanOrEqual(19);
      for (const id of THREAD_CHAPTER_IDS) expect(raw).toContain(`(${id})`);
      for (let month = 1; month <= 12; month++) expect(raw).toContain(`(month-${month})`);
    }
    expect(values.size).toBe(9);
  }, 60_000);
});
