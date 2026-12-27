import { calculateLifeThread, THREAD_CHAPTER_IDS } from "@oracle/core";
import { buildThreadReport } from "@oracle/content/thread-report";
import { numerologyText } from "@oracle/content/numerology";
import { DEMO_THREAD_BIRTH, DEMO_TODAY } from "@/lib/thread-demo";
import { prepareReading } from "@/lib/thread-edition";
import { expect, test, vi } from "vitest";
import { GET } from "./route";

vi.mock("@oracle/content/numerology", async (importOriginal) => (await import("../../thread-fixtures")).mockThreadReportOpen(importOriginal as never));

test("builds the current six-chapter public PDF from the same frozen example as HTML", async () => {
  const thread = calculateLifeThread(DEMO_THREAD_BIRTH, DEMO_TODAY)!;
  const chapters = buildThreadReport(thread, numerologyText);
  expect(chapters.map((chapter) => chapter.id)).toEqual([...THREAD_CHAPTER_IDS]);
  const reading = prepareReading(thread, chapters);
  expect(reading.updated).toBe(true);
  expect(reading.entries(chapters.find((chapter) => chapter.id === "now")!).map((block) => block.heading)).toContain("Близость и доверие");
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("application/pdf");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
  const pdf = Buffer.from(await response.arrayBuffer());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0).toBeGreaterThan(6);
});
