import { natalChapterOutline, NATAL_CHAPTER_IDS, type NatalChapterOutline } from "@oracle/core/natal-report";
import type { NatalSource } from "@oracle/core";
import type { NatalChart } from "@oracle/core/natal";
import { useId, useState, type ReactNode } from "react";
import { BOOK_TOPICS, type BookSelection, type BookTopicId } from "./bookTopics";
import { chapterArt } from "./NatalBookCover";
import { noteStep, useStepView } from "./bookSteps";
import type { HouseOpening } from "./houseChapter";
import { firstPage } from "./firstPage";
import s from "./BookSpread.module.css";

type Props = {
  chapter: NatalChapterOutline;
  house?: number | null;
  opening?: HouseOpening;
  source: NatalSource;
  free: boolean;
  demo?: boolean;
  chart: NatalChart;
  selection?: BookSelection;
  excerpts?: string[];
  children?: ReactNode;
};

const recommendation = { solar: "По соляру", eclipse: "По затмению", natal: "По положению Солнца" };

export function BookSpread({ chapter: suggested, chart, house, opening, source, free, demo = false, excerpts, selection, children }: Props) {
  const ref = useStepView<HTMLHeadingElement>(`${source}_page_view`, demo || free);
  const id = useId();
  const localSelection = useState<BookTopicId | null>(null);
  const [topic, choose] = selection ?? localSelection;
  const outline = natalChapterOutline(chart);
  const picked = BOOK_TOPICS.find(item => item.id === topic);
  const recommended = !picked || picked.chapter === suggested.id;
  const chapter = recommended ? suggested : outline.find(c => c.id === picked.chapter) ?? suggested;
  const page = firstPage(chapter, recommended ? house : null, recommended ? opening : undefined);
  if (!page) return null;
  const number = NATAL_CHAPTER_IDS.indexOf(chapter.id) + 1;
  const excerpt = excerpts?.[number - 1];
  return <div className={s.frame}>
    <div className={s.picker} role="group" aria-labelledby={id}>
      <strong id={id}>С какой главы начать?</strong>
      <div className={s.options}>
        {BOOK_TOPICS.map(item => {
          const active = item.chapter === chapter.id;
          const matches = item.chapter === suggested.id;
          return <button type="button" key={item.id} aria-pressed={active}
            aria-describedby={matches ? id + "-suggested" : undefined}
            onClick={() => {
              if (active) return;
              choose(item.id);
              noteStep(`${source}_chapter_change`, demo || free);
            }}>
            {matches && <span aria-hidden="true">✦ </span>}{item.short}
          </button>;
        })}
      </div>
      <span id={id + "-suggested"}><span aria-hidden="true">✦ </span>{recommendation[source]}</span>
      <span>В книге все 9 глав</span>
    </div>
    <div className={s.spread}>
      <div className={s.plate}>
        <span className={s.folio}>Глава {number} из 9</span>
        <div className={s.image} aria-hidden="true" style={{ backgroundImage: `url("${chapterArt(chapter.id, { ...chapter, points: [page.portrait] })}")` }} />
        <strong aria-live="polite" aria-atomic="true">{chapter.title}</strong>
        <span className={s.place}>{page.placement}</span>
      </div>
      <div className={s.paper}>
        <span className={s.folio}>{demo ? "Пример на вымышленных данных" : "По вашей карте рождения"}</span>
        <h3 ref={ref}>{page.question}</h3>
        <p>{page.story}</p>
        <p>{page.focus}</p>
        <div className={s.practice}><strong>Попробуйте сегодня</strong><p>{page.practice}</p></div>
        <span className={s.end} aria-hidden="true">✦</span>
      </div>
    </div>
    <div className={s.continue}>
      <p>{page.more}</p>
      {recommended && children}
      {excerpt && <blockquote><span>Из примера книги на вымышленных данных</span>{excerpt}</blockquote>}
    </div>
  </div>;
}
