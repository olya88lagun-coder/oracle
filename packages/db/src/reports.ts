import type { ChapterId, ScenarioField, ThreadChapterId } from "@oracle/core";
import type { NatalChapterId } from "@oracle/core/natal";
import { eq } from "drizzle-orm";
import { reports } from "./schema";
import type { Database } from "./types";
import { isUuid } from "./uuid";

// Глава хранится вместе с пометкой, кто её написал: ИИ или сборка из блоков без ИИ
export type StoredChapter = {
  id: ChapterId;
  source: "ai" | "fallback";
  generation?: { chapter: string; attempt: number; model: string | null; outcome: "accepted" | "rejected" | "disabled"; reason: string | null; detail?: string; elapsedMs: number; chars?: number; paragraphs?: number; textChars?: number }[];
  paragraphs?: string[];
  scenario?: Record<ScenarioField, string>;
};
export type StoredReport = { chapters: StoredChapter[]; createdAt: Date };
// Глава натального разбора: те же поля, но свои идентификаторы глав
export type StoredNatalChapter = Omit<StoredChapter, "id"> & { id: NatalChapterId };
export type StoredNatalReport = { chapters: StoredNatalChapter[]; createdAt: Date };
// Глава разбора нити: блоки с необязательным заголовком, без ИИ (всегда сборка из готовых текстов)
export type StoredThreadChapter = { id: ThreadChapterId; source: "fallback"; blocks: { heading?: string; paragraphs: string[] }[] };
export type StoredThreadReport = { chapters: StoredThreadChapter[]; createdAt: Date };

// Читатель и PDF используют один и тот же снимок.
export type YearPage = {
  id: string; source: "fallback"; title: string; kicker: string;
  paragraphs: string[]; question?: string; card?: number; month?: number;
};

export async function getYearBook(db: Database, purchaseId: string) {
  const report = await getReport(db, purchaseId);
  return report ? report.chapters as unknown as YearPage[] : null;
}

// Воркер может взять одну задачу дважды: сохранится только первый разбор
export async function saveReport(db: Database, p: { purchaseId: string; chapters: readonly (StoredChapter | StoredNatalChapter | StoredThreadChapter | YearPage)[] }): Promise<{ created: boolean }> {
  const inserted = await db
    .insert(reports)
    .values({ purchaseId: p.purchaseId, chapters: p.chapters })
    .onConflictDoNothing({ target: reports.purchaseId })
    .returning({ id: reports.id });
  return { created: inserted.length > 0 };
}

export async function getReport(db: Database, purchaseId: string): Promise<StoredReport | null> {
  if (!isUuid(purchaseId)) return null;
  const [row] = await db.select().from(reports).where(eq(reports.purchaseId, purchaseId)).limit(1);
  return row ? { chapters: (row.chapters as StoredChapter[]).map(({ generation: _generation, ...chapter }) => chapter), createdAt: row.createdAt } : null;
}

// Разбор натальной карты: хранится в той же таблице, главы читаются со своим типом
export async function getNatalReport(db: Database, purchaseId: string): Promise<StoredNatalReport | null> {
  const report = await getReport(db, purchaseId);
  return report ? { chapters: report.chapters as unknown as StoredNatalChapter[], createdAt: report.createdAt } : null;
}

// Разбор нити жизни: та же таблица, главы читаются со своим типом
export async function getThreadReport(db: Database, purchaseId: string): Promise<StoredThreadReport | null> {
  const report = await getReport(db, purchaseId);
  return report ? { chapters: report.chapters as unknown as StoredThreadChapter[], createdAt: report.createdAt } : null;
}
