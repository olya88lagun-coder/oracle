import { NATAL_CHAPTER_IDS, type NatalChapterOutline } from "@oracle/core/natal-report";
import type { NatalSource } from "@oracle/core";
import type { ReactNode } from "react";
import { chapterArt } from "./NatalBookCover";
import { useStepView } from "./bookSteps";
import { firstPage } from "./firstPage";
import s from "./BookSpread.module.css";

type Props = {
  chapter: NatalChapterOutline;
  house?: number | null;
  source: NatalSource;
  free: boolean;
  demo?: boolean;
  excerpt?: string;
  children?: ReactNode;
};

export function BookSpread({ chapter, house, source, free, demo = false, excerpt, children }: Props) {
  const ref = useStepView<HTMLHeadingElement>(`${source}_page_view`, demo || free);
  const page = firstPage(chapter, house);
  if (!page) return null;
  const number = NATAL_CHAPTER_IDS.indexOf(chapter.id) + 1;
  return <div className={s.frame}>
    <div className={s.spread}>
      <div className={s.plate}>
        <span className={s.folio}>Глава {number} из 9</span>
        <div className={s.image} aria-hidden="true" style={{ backgroundImage: `url("${chapterArt(chapter.id, { ...chapter, points: [page.portrait] })}")` }} />
        <strong>{chapter.title}</strong>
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
      {children}
      {excerpt && <blockquote><span>Из примера книги на вымышленных данных</span>{excerpt}</blockquote>}
    </div>
  </div>;
}
