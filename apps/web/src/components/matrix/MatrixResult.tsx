"use client";

import type { Matrix, MatrixPoint } from "@oracle/core";
import { arcanumByNumber, SECTION_TITLES } from "@oracle/content";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode, type Ref } from "react";
import { arcanumImage, arcanumPath } from "@/lib/arcana-paths";
import { LILA_GAME_PATH } from "@/lib/lila-paths";
import { KEY_POINTS, positionRows, PURPOSES } from "@/lib/matrix-view";
import { PosterButton } from "@/components/PosterButton";
import { matrixPosterSpec } from "./poster-spec";
import { MatrixDiagram } from "./MatrixDiagram";
import { MATRIX_REPORT_TITLE_ID } from "./matrix-ids";
import { FIRST_KEY_POINT, isKeyPoint, MatrixFocus } from "./MatrixFocus";

// Каждая позиция ведёт в соответствующую бесплатную трактовку; для B и C — суть образа.
const POSITION_SECTIONS: Partial<Record<MatrixPoint, string>> = {
  A: "personality", D: "task", E: "center", love: "love", money: "money",
};

type Props = { matrix: Matrix; dateLabel: string; headingRef?: Ref<HTMLHeadingElement>; actions?: ReactNode; offer?: ReactNode; bookEntry?: ReactNode; showOfferLink?: boolean };

export function MatrixResult({ matrix, dateLabel, headingRef, actions, offer, bookEntry, showOfferLink = false }: Props) {
  const center = arcanumByNumber(matrix.E);
  const [selected, setSelected] = useState(FIRST_KEY_POINT);
  return (
    <section className="matrix-result stack" aria-labelledby="matrix-result-title">
      <p className="eyebrow eyebrow--line">Ваша матрица · {dateLabel}</p>
      <h2 id="matrix-result-title" className="matrix-result__title" tabIndex={-1} ref={headingRef}>
        Ваша матрица судьбы
      </h2>

      <div className="matrix-result__top">
        <div className="matrix-result__visual stack">
          <p className="matrix-result__diagram-instruction">
            Нажмите на одну из трёх золотых точек или выберите вкладку, чтобы увидеть краткую расшифровку.
          </p>
          <MatrixDiagram matrix={matrix} selected={selected} onSelect={(point) => isKeyPoint(point) && setSelected(point)} />
        </div>
        <div className="matrix-result__side stack">
          <MatrixFocus matrix={matrix} selected={selected} onSelect={setSelected} />
          {bookEntry}
          {/* Ruling 1: a visible compact list of positions next to the diagram (A–E plus the love/money line) */}
          <div className="matrix-positions card stack">
            <h3>Позиции</h3>
            <ul className="matrix-positions__list">
              {positionRows(matrix).map((row) => (
                <li key={row.point} data-selected={row.point === selected ? "true" : undefined}>
                  <Link className="matrix-position__link" href={`${arcanumPath(arcanumByNumber(row.value))}#razdel-${POSITION_SECTIONS[row.point] ?? "essence"}`} prefetch={false}>
                    <span className="matrix-position__label">{row.label}:{" "}</span>
                    <span className="matrix-position__value"><strong>{row.value}</strong>, {row.name}</span>
                    <span className="matrix-position__arrow" aria-hidden="true">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <section className="matrix-result__key-section stack" aria-labelledby="matrix-key-title">
      <div className="matrix-result__section-heading">
        <div>
          <h3 id="matrix-key-title">Три ключевые точки вашей матрицы</h3>
          <p>Бесплатные расшифровки личности, центра и задачи. Подробнее о каждом аркане — по ссылкам в карточках.</p>
        </div>
        {showOfferLink && (
          <a className="matrix-result__offer-link touch-link" href={`#${MATRIX_REPORT_TITLE_ID}`}>
            К полному разбору <span aria-hidden="true">↓</span>
          </a>
        )}
      </div>
      <ul className="matrix-keys" aria-label="Ключевые точки">
        {KEY_POINTS.map(({ point, key, label }) => {
          const arcanum = arcanumByNumber(matrix[point]);
          return (
            <li key={point} className={`card matrix-key stack${point === selected ? " is-selected" : ""}`}>
              <div className="matrix-key__intro">
                <div className="matrix-key__art">
                  <Image src={arcanumImage(arcanum, "card")} alt="" fill unoptimized sizes="(min-width: 900px) 380px, 120px" />
                </div>
                <div className="matrix-key__head">
                  <p className="eyebrow">{label} · точка {point}</p>
                  <div className="matrix-key__name">
                    <span className="matrix-key__number" aria-hidden="true">{arcanum.number}</span>
                    <h3>
                      <span className="visually-hidden">Аркан {arcanum.number}, </span>
                      {arcanum.name}
                    </h3>
                  </div>
                </div>
              </div>
              {arcanum[key].map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              <Link className="touch-link" href={arcanumPath(arcanum)}>
                Подробнее об аркане «{arcanum.name}»
              </Link>
            </li>
          );
        })}
      </ul>
      </section>

      {/* Главный коммерческий блок — сразу после трёх бесплатных ключевых карточек, пока интерес самый горячий */}
      {offer}

      <div className="matrix-today">
        <div className="card stack">
          <p className="eyebrow">{SECTION_TITLES.action}</p>
          <p>{center.action}</p>
        </div>
        <div className="card stack">
          <p className="eyebrow">{SECTION_TITLES.question}</p>
          <p className="arcanum-question">{center.question}</p>
        </div>
      </div>

      <section className="card stack" aria-labelledby="matrix-purposes">
        <h3 id="matrix-purposes">Предназначения</h3>
        {/* Ruling 1: three small cards instead of a table — same data, same links */}
        <ul className="matrix-purposes">
          {PURPOSES.map(({ point, label }) => {
            const arcanum = arcanumByNumber(matrix[point]);
            return (
              <li key={point} className="card matrix-purpose stack">
                <Image className="matrix-purpose__art" src={arcanumImage(arcanum, "card")} alt="" width={64} height={64} unoptimized />
                <p className="eyebrow">{label}</p>
                <p>
                  {arcanum.number} · {arcanum.name}
                </p>
                <Link href={arcanumPath(arcanum)}>об аркане</Link>
              </li>
            );
          })}
        </ul>
      </section>

      {actions}

      {/* Картинка с тремя ключевыми арканами для сторис: рисуется в браузере, даты рождения на ней нет */}
      <div className="row matrix-poster">
        <PosterButton spec={matrixPosterSpec(matrix)} />
      </div>

      <aside className="card matrix-next">
        <span className="tag tag--open">Открыто</span>
        <p>
          <Link href={LILA_GAME_PATH}>Лила — игра с вашим вопросом</Link>. Бесплатно, без входа.
        </p>
      </aside>
    </section>
  );
}
