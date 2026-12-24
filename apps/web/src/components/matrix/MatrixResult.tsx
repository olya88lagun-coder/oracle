"use client";

import type { Matrix } from "@oracle/core";
import { arcanumByNumber, SECTION_TITLES } from "@oracle/content";
import Image from "next/image";
import Link from "next/link";
import { useState, type ReactNode, type Ref } from "react";
import { arcanumImage, arcanumPath } from "@/lib/arcana-paths";
import { LILA_GAME_PATH } from "@/lib/lila-paths";
import { KEY_POINTS, pointTitle, positionRows, PURPOSES } from "@/lib/matrix-view";
import { PosterButton } from "@/components/PosterButton";
import { matrixPosterSpec } from "./poster-spec";
import { MatrixDiagram } from "./MatrixDiagram";
import { FIRST_KEY_POINT, isKeyPoint, MatrixFocus } from "./MatrixFocus";

type Props = { matrix: Matrix; dateLabel: string; headingRef?: Ref<HTMLHeadingElement>; actions?: ReactNode; offer?: ReactNode };

export function MatrixResult({ matrix, dateLabel, headingRef, actions, offer }: Props) {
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
          <div className="matrix-result__visual-heading">
            <p className="eyebrow">ВАША СХЕМА</p>
            <p>Выберите одну из трёх выделенных точек, чтобы увидеть её краткую расшифровку.</p>
          </div>
          <MatrixDiagram matrix={matrix} selected={selected} onSelect={(point) => isKeyPoint(point) && setSelected(point)} />
        </div>
        <div className="matrix-result__side stack">
          <MatrixFocus matrix={matrix} selected={selected} onSelect={setSelected} />
          {/* Ruling 1: a visible compact list of positions next to the diagram (A–E plus the love/money line) */}
          <div className="matrix-positions card stack">
            <h3>Позиции</h3>
            <ul className="matrix-positions__list">
              {positionRows(matrix).map((row) => (
                <li key={row.point}>{pointTitle(row.point, row.value)}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <section className="matrix-result__key-section stack" aria-labelledby="matrix-key-title">
      <div className="matrix-result__section-heading">
        <p className="eyebrow">ПЕРВОЕ ЗНАКОМСТВО С РЕЗУЛЬТАТОМ</p>
        <h3 id="matrix-key-title">Три ключевые точки вашей матрицы</h3>
        <p>Краткие значения основных позиций. Нажмите на иллюстрацию или название аркана, чтобы перейти к подробному разбору.</p>
      </div>
      <ul className="matrix-keys" aria-label="Ключевые точки">
        {KEY_POINTS.map(({ point, key, label }) => {
          const arcanum = arcanumByNumber(matrix[point]);
          return (
            <li key={point} className={`card matrix-key stack${point === selected ? " is-selected" : ""}`}>
              <div className="matrix-key__art">
                <Image src={arcanumImage(arcanum, "card")} alt="" fill unoptimized sizes="(min-width: 1200px) 220px, (min-width: 900px) 45vw, 100vw" />
              </div>
              <div className="matrix-key__head">
                <span className="matrix-key__number" aria-hidden="true">
                  {arcanum.number}
                </span>
                <div>
                  <p className="eyebrow">
                    {label} · точка {point}
                  </p>
                  <h3>
                    <span className="visually-hidden">Аркан {arcanum.number}, </span>
                    {arcanum.name}
                  </h3>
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
