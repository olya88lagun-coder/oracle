import { NATAL_CHAPTER_TITLES } from "@oracle/core/natal-report";
import type { ReactNode } from "react";
import { BookExampleProvider } from "./BookExample";
import { ReportBook } from "@/components/report/ReportBook";
import { DEMO_NATAL_AI_CHAPTERS } from "@/server/natal-demo-ai";

// The public example is the same as on /primer. Never pass the customer’s report here.
export function NatalExamples({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  if (!enabled) return <>{children}</>;
  const pages = DEMO_NATAL_AI_CHAPTERS.map(({ id, paragraphs, scenario }) => ({
    id, title: NATAL_CHAPTER_TITLES[id], paragraphs, scenario,
  }));
  return <BookExampleProvider pages={pages}>{children}</BookExampleProvider>;
}

// In the free reading itself show only the opening paragraph.
export const sampleExcerpts = DEMO_NATAL_AI_CHAPTERS.map(chapter => chapter.paragraphs?.[0] ?? "");

export function NatalSampleBook() {
  return (
    <ReportBook
      cover={{ title: "Натальная карта", subtitle: "Фрагменты · Москва · 07.03.1990", image: "/natal/solntse-v-rybah.webp" }}
      pages={DEMO_NATAL_AI_CHAPTERS.map(({ id, paragraphs, scenario }) => ({
        id,
        title: NATAL_CHAPTER_TITLES[id],
        paragraphs: scenario ? [scenario.pattern, scenario.experiment] : paragraphs?.slice(0, 1),
      }))}
    />
  );
}
