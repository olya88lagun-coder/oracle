import type { ChapterId, ScenarioField } from "@oracle/core";

export type Prompt = { system: string; user: string };
export type ReportWriter = { readonly name: string; readonly model?: string; complete(prompt: Prompt, signal: AbortSignal): Promise<string>; runExclusive?<T>(task: (writer: ReportWriter) => Promise<T>): Promise<T> };

// Та же форма, что StoredChapter в @oracle/db: пакет ИИ не зависит от базы
export type GeneratedChapter = {
  id: ChapterId;
  source: "ai" | "fallback";
  paragraphs?: string[];
  scenario?: Record<ScenarioField, string>;
};

// Только технические метрики, без исходных текстов и персональных данных.
export type GenerationAttempt = {
  chapter: string;
  attempt: number;
  model: string | null;
  outcome: "accepted" | "rejected" | "disabled";
  reason: string | null;
  detail?: string; // только сформированная кодом ошибка, без текста модели
  elapsedMs: number;
  chars?: number;
  paragraphs?: number;
  textChars?: number;
};
