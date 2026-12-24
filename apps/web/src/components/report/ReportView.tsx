import { CHAPTER_TITLES, reportChapters, SCENARIO_FIELDS, SCENARIO_TITLES, type Matrix } from "@oracle/core";
import { arcanumByNumber } from "@oracle/content";
import type { StoredChapter } from "@oracle/db";
import Image from "next/image";
import type { CSSProperties } from "react";
import Link from "next/link";
import { arcanumImage, arcanumPath } from "@/lib/arcana-paths";
import { DISCLAIMER } from "@/lib/legal";
import { chapterAnchor, chapterArcanaLabel, formatIsoDate, orderedChapters } from "@/lib/report-offer";
import { PosterButton } from "@/components/PosterButton";
import { matrixPosterSpec } from "@/components/matrix/poster-spec";
import { chapterQuestions } from "../matrix/chapter-questions";
import { Bookmark, ReadingProvider, Resume, Week } from "./ReadingTools";
import styles from "./Edition.module.css";
import { ReportPdfLink } from "./ReportPdfLink";

type Props = { matrix: Matrix; birthDate: string; chapters: readonly StoredChapter[] } & ({ demo: true; purchaseId?: never } | { demo?: false; purchaseId: string });

const HIGHLIGHTED = new Set(["turningPoint", "experiment"]);

export function Scenario({ chapter }: { chapter: Pick<StoredChapter, "scenario"> }) {
  if (!chapter.scenario) return null;
  return (
    <div className="report-scenario">
      {SCENARIO_FIELDS.map((field) => (
        <div key={field} className={`card stack report-scenario__item${HIGHLIGHTED.has(field) ? " card--accent" : ""}${field === "question" ? " report-scenario__item--question" : ""}`}>
          <h3>{SCENARIO_TITLES[field]}</h3>
          <p className={field === "question" ? "report-question" : undefined}>{chapter.scenario![field]}</p>
        </div>
      ))}
    </div>
  );
}

export function ReportView({ matrix, birthDate, chapters, purchaseId, demo = false }: Props) {
  const center = arcanumByNumber(matrix.E);
  const toc = reportChapters(matrix);
  const ordered = orderedChapters(chapters);
  const links = ordered.map(({ id }) => ({ anchor: chapterAnchor(id), title: CHAPTER_TITLES[id] }));
  const storageKey = demo ? "matrix:demo" : `matrix:reading:${purchaseId}`;
  const arcanaOf = new Map(toc.map((chapter) => [chapter.id, chapter.arcana]));
  return (
    <ReadingProvider key={storageKey} storageKey={storageKey}>
    <article className="report stack">
      <header className="report-cover">
        <Image className="report-cover__art" src={arcanumImage(center)} alt="" width={960} height={960} sizes="(min-width: 960px) 420px, 100vw" priority unoptimized />
        <div className="stack">
          <p className="eyebrow">{demo ? "Демонстрационная дата" : "Разбор матрицы судьбы · по дате"} {formatIsoDate(birthDate)}</p>
          <h1 className="display report-cover__title">{demo ? "Пример полного разбора" : "Ваша книга Матрицы"}</h1>
          {demo && <p className="muted">Вымышленный пример, семь глав. Главы написал ИИ по вымышленной дате, текст приведён как есть. Ваш разбор будет другим: он строится на вашей дате. Пример не использует вашу дату и не является отзывом.</p>}
          <p className={styles.center}>Аркан центра · {center.number} {center.name}</p>
          <p className="lead">Начните с вопроса, который сейчас ближе всего. Вспомните конкретный разговор или решение и посмотрите, что в описании совпадает с вашим опытом.</p>
          <Resume links={links} />
          <p>
            {demo ? <a className="button button--ghost" href="/examples/matrix.pdf" download>Скачать пример PDF</a> : <ReportPdfLink purchaseId={purchaseId!} />}
          </p>
          {!demo && (
            <p className="row report-cover__share">
              <PosterButton spec={matrixPosterSpec(matrix, "Мой разбор матрицы")} />
            </p>
          )}
          <nav className="card report-contents" aria-labelledby="report-contents">
            <h2 id="report-contents">Оглавление</h2>
            <ol className="report-toc">
              {toc.map((chapter, index) => (
                <li key={chapter.id} style={{ "--i": index } as CSSProperties}>
                  <span className="report-toc__number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <a className="report-toc__title" href={`#${chapterAnchor(chapter.id)}`}>
                    {chapter.title}
                  </a>
                  <span className="report-toc__arcana">{chapterArcanaLabel(chapter)}</span>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </header>

      {ordered.map((chapter, position) => {
        const next = links[position + 1];
        const number = toc.findIndex((item) => item.id === chapter.id) + 1;
        const arcana = chapter.id === "scenario" ? [] : (arcanaOf.get(chapter.id) ?? []);
        const art = arcanumByNumber(arcana[0] ?? matrix.E);
        return (
          <section key={chapter.id} id={chapterAnchor(chapter.id)} className="report-chapter stack" aria-labelledby={`${chapterAnchor(chapter.id)}-title`}>
            <div className={styles.opener}>
              <Image src={arcanumImage(art, "page")} width={960} height={960} unoptimized alt="" />
              <div>
                <p className="eyebrow">Глава {number} · {art.name}</p>
                <h2 id={`${chapterAnchor(chapter.id)}-title`}>{CHAPTER_TITLES[chapter.id]}</h2>
                <p className={styles.question}>{chapterQuestions[chapter.id]}</p>
                <Bookmark anchor={chapterAnchor(chapter.id)} title={CHAPTER_TITLES[chapter.id]} />
              </div>
            </div>
            {arcana.length > 0 && (
              <ul className="report-chapter__arcana" aria-label="Арканы главы">
                {arcana.map((value, index) => {
                  const arcanum = arcanumByNumber(value);
                  return (
                    <li key={`${value}-${index}`}>
                      <Link className="tag report-tag" href={arcanumPath(arcanum)}>
                        {arcanum.number} {arcanum.name}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {chapter.paragraphs?.map((paragraph, index) => (
              <p key={index} className="report-text">
                {paragraph}
              </p>
            ))}
            <Scenario chapter={chapter} />
            {chapter.scenario?.experiment && <Week />}
            <div className={styles.navigation}>
              <a href="#report-contents">↑ Оглавление</a>
              {next && <a href={`#${next.anchor}`}>{next.title} →</a>}
            </div>
          </section>
        );
      })}

      <p className="muted">{DISCLAIMER}</p>
      <p>
        <Link href={demo ? "/matrica-sudby" : "/portret"}>{demo ? "Рассчитать свою матрицу" : "← Мой портрет"}</Link>
      </p>
    </article>
    </ReadingProvider>
  );
}
