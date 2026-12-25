import Image from "next/image";
import { LILA_CONCLUSION_TITLES, type FactsMove } from "@oracle/core";
import { lilaCellByNumber } from "@oracle/content/lila";
import type { StoredConclusionChapter } from "@oracle/db";
import { bookCells } from "@/lib/lila-book";
import { lilaCellImage } from "@/lib/lila-paths";
import { BookPages } from "./BookPages";
import "./lila-book.css";

type Props = {
  chapters: readonly StoredConclusionChapter[];
  intention: string;
  moves: readonly (FactsMove & { n: number })[];
  demo?: boolean;
};

export function ConclusionView({ chapters, intention, moves, demo = false }: Props) {
  const { cover, chapters: art, visits } = bookCells(moves);
  const last = lilaCellByNumber(cover);
  return (
    <div className="lila-volume">
      <BookPages labels={["Обложка", ...chapters.map((chapter) => LILA_CONCLUSION_TITLES[chapter.id])]}>
        {[
          <section key="cover" className="lv-cover">
            <div className="lv-portrait">
              <Image src={lilaCellImage(last)} alt="" width={960} height={960} unoptimized priority />
            </div>
            <div>
              <span className="lv-gold">{demo ? "Пример книги" : "Ваша партия"} · Лила</span>
              <h2>Книга моего пути</h2>
              <p className="lv-question">«{intention}»</p>
              <p>Ходов · {moves.length}　Открыто клеток · {visits.size}</p>
              {visits.size > 0 && <p>Последняя клетка · {last.number} {last.name}</p>}
            </div>
          </section>,
          ...chapters.map((chapter, index) => {
            const cell = lilaCellByNumber(art[chapter.id]);
            return (
              <section key={chapter.id} className="lv-leaf">
                <div className="lv-banner">
                  <Image src={lilaCellImage(cell)} alt="" width={960} height={960} unoptimized />
                  <div>
                    <span className="lv-gold">Глава 0{index + 1}{visits.size > 0 && <> · {cell.number} {cell.name}</>}</span>
                    <h2>{LILA_CONCLUSION_TITLES[chapter.id]}</h2>
                  </div>
                </div>
                <div className="lv-copy">
                  {chapter.paragraphs.map((paragraph, i) => (
                    <p key={i} className={chapter.id === "outcome" && i === chapter.paragraphs.length - 1 ? "lv-step" : undefined}>{paragraph}</p>
                  ))}
                </div>
              </section>
            );
          }),
        ]}
      </BookPages>
      {demo && <details className="lv-route">
        <summary>Маршрут и записи · {moves.length}</summary>
        <ol>
          {moves.map((move) => {
            const pause = move.from === move.landed;
            const cell = pause ? null : lilaCellByNumber(move.to);
            return (
              <li key={move.n}>
                {cell && <Image src={lilaCellImage(cell, "thumb")} alt="" width={58} height={58} unoptimized />}
                <div>
                  <span className="lv-gold">Ход {move.n}{move.transition === "snake" ? " · змея" : move.transition === "arrow" ? " · стрела" : ""}</span>
                  <p>{!cell ? "Пауза" : <>{move.landed !== move.to && <>{move.landed} {lilaCellByNumber(move.landed).name} → </>}{move.to} {cell.name}</>}</p>
                  {move.note && <p>«{move.note}»</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </details>}
    </div>
  );
}
