import type { Ref } from "react";
import { NATAL_CHAPTER_IDS, type NatalChapterOutline } from "@oracle/core/natal-report";
import type { NatalChart } from "@oracle/core/natal";
import { bookAction } from "@/lib/natal-funnel";
import { firstPage } from "./firstPage";
import { houseOpening } from "./houseChapter";
import { NatalBookCover } from "./NatalBookCover";
import { natalPrice } from "./NatalSales";
import s from "./ChapterInvitation.module.css";

type Props = {
  source: "solar" | "eclipse";
  chart: NatalChart;
  house: number;
  chapter: NatalChapterOutline;
  excerpt?: string;
  demo: boolean;
  free: boolean;
  invitation: Ref<HTMLElement>;
  onOpen: () => void;
};

export function ChapterInvitation({ source, chart, house, chapter, excerpt, demo, free, invitation, onOpen }: Props) {
  const opening = houseOpening(house);
  const page = firstPage(chapter, house, opening);
  if (!page || !chart.timeKnown || chapter.id !== opening.chapter) return null;
  const number = NATAL_CHAPTER_IDS.indexOf(chapter.id) + 1;
  const id = source + "-bridge";
  return (
    <aside ref={invitation} className={s.card} id={id} aria-labelledby={id + "-title"} tabIndex={-1} data-source={source}>
      <div className={s.cover}><NatalBookCover chart={chart} compact /></div>
      <header className={s.intro}>
        <span className={s.label}>Натальная книга · Глава {number}</span>
        <h2 id={id + "-title"}>{opening[source]}</h2>
      </header>
      <div className={s.connection}>
        <strong>{demo ? "В примере" : "В карте рождения"} · {page.placement}</strong>
        <p>{opening.why}</p>
      </div>
      {excerpt && <blockquote className={s.sample}>
        <span>Из примера книги на вымышленных данных</span>
        {excerpt}
      </blockquote>}
      <div className={s.actions}>
        <button type="button" className="button" onClick={() => {
          bookAction(source, "book_open", demo, free);
          onOpen();
        }}>Заглянуть в главу «{chapter.title}» →</button>
        <p>{free ? "9 глав и PDF · Бесплатно для вас" : `Фрагмент бесплатно · 9 глав и PDF за ${natalPrice}`}</p>
      </div>
    </aside>
  );
}
