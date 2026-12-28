import { prepareReading } from "@/lib/thread-edition";
import { Fragment } from "react";
import Image from "next/image";
import { calculateLifeThread, THREAD_CHAPTER_IDS, THREAD_CHAPTER_TITLES } from "@oracle/core";
import type { StoredThreadChapter } from "@oracle/db";
import { calendarMatches } from "@/lib/thread-book";
import { formatIsoDate } from "@/lib/report-offer";
import { MonthIndex, NightScene } from "./ThreadBook";
import Link from "next/link";
import "@/app/numerologiya/grafik-sudby/thread.css";
import { ThreadChart } from "@/components/numerology/ThreadChart";
import { DISCLAIMER } from "@/lib/legal";
import { THREAD_REPORT_TITLE } from "@/lib/thread-copy";
import { ReportPdfLink } from "./ReportPdfLink";

// today нужен примеру: у него «сегодня» заморожено, чтобы картинка не менялась со временем.
// Готовый разбор нити: картинка на всю жизнь, оглавление и главы в порядке THREAD_CHAPTER_IDS. Главы, которых нет в хранилище, пропускаются.
export function ThreadReportView({ chapters, birthDate, today, purchaseId }: { purchaseId?: string; chapters: readonly StoredThreadChapter[]; birthDate: string; today?: Date }) {
  const byId = new Map(chapters.map((chapter) => [chapter.id, chapter]));
  const ordered = THREAD_CHAPTER_IDS.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const thread = calculateLifeThread(birthDate, today ?? new Date());
  const reading = prepareReading(thread, chapters);
  const { book } = reading;
  const now = byId.get("now");
  const calendar = book && now && calendarMatches(book, now.blocks) ? book : null;
  return (
    <article className="report thread-report stack">
      <header className="stack">
        <div className="thread-front">
          {book ? (
            <Image className="thread-front__art" src={`/${book.cover}`} alt="" width={1024} height={498} unoptimized priority />
          ) : <NightScene id="now" />}
          {book && <p className="eyebrow">Моя нить · {formatIsoDate(birthDate)}</p>}
          <h1 className="display">{THREAD_REPORT_TITLE}</h1>
          {book && <p>Личный год {book.year.value} · {book.theme}<br /><small>{formatIsoDate(book.year.start)} — {formatIsoDate(book.year.end)}</small></p>}
        </div>
        <p>
          {purchaseId ? <ReportPdfLink purchaseId={purchaseId} product="thread_report" /> : <a className="button button--ghost report-pdf" href="/numerologiya/grafik-sudby/primer/pdf" download>Скачать пример PDF</a>}
        </p>
        {ordered.length > 0 && (
          <nav className="card report-contents thread-report__contents" aria-labelledby="thread-report-contents">
            <h2 id="thread-report-contents">Оглавление</h2>
            <ol className="report-toc">
              {ordered.map((chapter, index) => (
                <li key={chapter.id}>
                  <span className="report-toc__number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <a className="report-toc__title thread-report__toc-link" href={`#thread-chapter-${chapter.id}`}>
                    {THREAD_CHAPTER_TITLES[chapter.id]}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        {thread && <ThreadChart thread={thread} initialMode="all" />}
      </header>

      {ordered.map((chapter, index) => (
        <section key={chapter.id} id={`thread-chapter-${chapter.id}`} className="report-chapter thread-report__chapter stack" aria-labelledby={`thread-chapter-${chapter.id}-title`}>
          <Image className="thread-scene thread-art" src={`/thread-book/${chapter.id}.jpg`} alt="" width={1100} height={358} unoptimized />
          <p className="eyebrow">Глава {index + 1}</p>
          <h2 id={`thread-chapter-${chapter.id}-title`}>{THREAD_CHAPTER_TITLES[chapter.id]}</h2>
          {book?.notes[chapter.id] && <p className="thread-note">{book.notes[chapter.id]}</p>}
          {chapter.id === "now" && calendar && !reading.updated && <MonthIndex book={calendar} />}
          {reading.entries(chapter).map((block, position) => (
            <Fragment key={position}>
              {chapter.id === "now" && calendar && reading.updated && position === reading.monthStart && <MonthIndex book={calendar} />}
              <div id={chapter.id === "now" && calendar && position >= reading.monthStart ? `thread-month-${position - reading.monthStart + 1}` : undefined} className="thread-report__block stack">
                {block.heading && <h3>{block.heading}</h3>}
                {block.paragraphs.map((paragraph, i) => (
                  <p key={i} className="report-text">
                    {paragraph}
                  </p>
                ))}
                {chapter.id === "now" && calendar && position >= reading.monthStart && <a className="thread-up" href="#thread-calendar">К календарю ↑</a>}
              </div>
            </Fragment>
          ))}
          <a className="thread-up" href="#thread-report-contents">К оглавлению ↑</a>
        </section>
      ))}

      <p className="muted">{DISCLAIMER}</p>
      <p>
        <Link className="thread-report__back" href="/portret">← Мой портрет</Link>
      </p>
    </article>
  );
}
