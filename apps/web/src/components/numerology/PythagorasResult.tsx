"use client";

import { calculateFateNumber, SQUARE_LINES, type PythagorasSquare, type SquareLineId } from "@oracle/core";
import Link from "next/link";
import { fatePath } from "@/lib/numerology";
import { SQUARE_CELL_NAMES, SQUARE_LINE_NAMES, SQUARE_LINES_PATH, squareCellPath, squareVariant } from "@/lib/pythagoras";
import { writeHomeHandoff } from "../observatory-handoff";
import { SquareNext } from "./SquareNext";
import { SquareWorking } from "./SquareWorking";

// Первые абзацы принятых текстов: ячейка → якорь варианта → текст; линия → текст. Полные тексты в браузер не попадают
export type SquareSummaries = {
  readonly cells: Readonly<Record<number, Readonly<Record<string, string>>>>;
  readonly lines: Readonly<Partial<Record<SquareLineId, string>>>;
};

// Классическая раскладка: первый столбец — 1, 2, 3
const ROWS = [[1, 4, 7], [2, 5, 8], [3, 6, 9]] as const;
const LATER = "Описание появится позже.";

export function PythagorasResult({ iso, square, summaries, fatePages, pairHref }: { iso: string; square: PythagorasSquare; summaries: SquareSummaries; fatePages: readonly number[]; pairHref?: string }) {
  const [year = "", month = "", day = ""] = iso.split("-");
  const fate = calculateFateNumber(iso, new Date())?.value;
  const cellDigits = (cell: number) => (square.counts[cell] ? String(cell).repeat(square.counts[cell]!) : "—");
  const leading = [1,2,3,4,5,6,7,8,9]
    .filter(cell => (square.counts[cell] ?? 0) >= 2)
    .sort((a,b) => (square.counts[b] ?? 0) - (square.counts[a] ?? 0)).slice(0,3);
  return <section className="year-result numerology-square" aria-labelledby="square-result-title">
    <div className="year-result__header stack">
      <p className="eyebrow">Ваш квадрат Пифагора</p>
      <h2 id="square-result-title" tabIndex={-1}>Квадрат Пифагора для {day}.{month}.{year}</h2>
      {leading.length > 0 && <p>В фокусе вашего квадрата — {leading.map(cell => SQUARE_CELL_NAMES[cell]?.toLowerCase()).join(", ")}.</p>}
    </div>
    <table className="numerology-square__grid">
      <caption>Квадрат Пифагора: цифры по ячейкам</caption>
      <tbody>{ROWS.map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell} className={leading.includes(cell) ? "square-leading" : undefined}><span className="numerology-square__digits">{cellDigits(cell)}</span><span className="numerology-square__name">{cell} · {cell === 8 ? "Ответ\u00adствен\u00adность" : cell === 4 ? "Вы\u00adнос\u00adли\u00adвость" : SQUARE_CELL_NAMES[cell]}</span></td>)}</tr>)}</tbody>
    </table>
    <SquareNext iso={iso} />
    <div className="stack year-reading">
      <details className="square-fold"><summary>Как получились рабочие числа</summary>
        <SquareWorking iso={iso} square={square} />
      </details>
      <details className="square-fold"><summary>Ячейки · 9 качеств</summary>
      <ul className="numerology-square__cells">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((cell) => {
        const variant = squareVariant(cell, square.counts[cell] ?? 0);
        const text = summaries.cells[cell]?.[variant.anchor];
        return <li key={cell}>
          <p><strong>{SQUARE_CELL_NAMES[cell]}: {cellDigits(cell)}</strong></p>
          {text ? <><p>{text}</p><p><Link className="touch-link" href={`${squareCellPath(cell)}#${variant.anchor}`}>Подробнее: {variant.title === "Пустая ячейка" ? "пустая ячейка" : variant.title}</Link></p></> : <p className="muted">{LATER}</p>}
        </li>;
      })}</ul>
      </details>
      <details className="square-fold"><summary>Линии · 8 сочетаний</summary>
      <ul className="numerology-square__lines">{SQUARE_LINES.map((line) => {
        const text = summaries.lines[line.id];
        const count = square.lines.find((item) => item.id === line.id)?.count ?? 0;
        return <li key={line.id} className="numerology-square__line">
          <p><strong>{SQUARE_LINE_NAMES[line.id]}</strong> ({line.cells.join("-")}): цифр {count}</p>
          {text ? <><p>{text}</p><p><Link className="touch-link" href={`${SQUARE_LINES_PATH}#${line.id}`}>Подробнее о линии</Link></p></> : <p className="muted">{LATER}</p>}
        </li>;
      })}</ul>
      </details>
      <div className="year-action stack">
        <p>Первое рабочее число — сумма цифр даты, с неё же начинается число судьбы{fate !== undefined && fatePages.includes(fate) ? <>: у вас <Link href={fatePath(fate)}>число судьбы {fate}</Link></> : null}. Матрица судьбы по той же дате показывает 22 аркана: личность, центр и задачу.</p>
        <SquareNext iso={iso} compact />
        {pairHref && <p><Link className="touch-link numerology-pair-link" href={pairHref} onClick={() => writeHomeHandoff("squarePair", { a: iso })}>Сравнить с квадратом партнёра</Link></p>}
      </div>
    </div>
  </section>;
}
