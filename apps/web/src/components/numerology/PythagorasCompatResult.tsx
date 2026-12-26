import { SQUARE_LINES, type SquareLineId } from "@oracle/core";
import Link from "next/link";
import { SquareNext } from "./SquareNext";
import { PYTHAGORAS_PATH, SQUARE_CELL_NAMES, SQUARE_LINE_NAMES, SQUARE_LINES_PATH, squareCellPath, squareVariant } from "@/lib/pythagoras";
import { LINE_LEVEL_NAMES, type CellRelation, type PairCell, type PairOutcome } from "@/lib/pythagoras-compat";
import { CompatContext } from "../compat/CompatContext";
import { SquareWorking } from "./SquareWorking";

// Первые абзацы разделов партии 8: ячейка → отношение → текст; линия → «один / разный уровень» → текст
export type PairTexts = {
  readonly cells: Readonly<Record<number, Partial<Record<CellRelation, string>>>>;
  readonly lines: Readonly<Partial<Record<SquareLineId, Partial<Record<"same" | "differ", string>>>>>;
};

const ROWS = [[1, 4, 7], [2, 5, 8], [3, 6, 9]] as const;
const LATER = "Описание появится позже.";
const RELATION_LABELS: Readonly<Record<CellRelation, string>> = { empty: "у обоих пусто", close: "похоже", apart: "по-разному" };

const digits = (cell: number, count: number) => (count ? String(cell).repeat(count) : "—");
function TileDigits({ cell, count, person }: { cell: number; count: number; person: "you" | "partner" }) {
  const label = person === "you" ? "Вы: " : "Партнёр: ";
  return <span className={
    count ? "numerology-pair__digits numerology-pair__" + person : "numerology-pair__digits numerology-pair__digits--empty"
  }><span className="numerology-pair__who">{label}</span>{digits(cell, count)}</span>;
}

const variantLabel = (cell: number, count: number) => (count ? squareVariant(cell, count).title : "пустая ячейка");
const variantHref = (cell: number, count: number) => `${squareCellPath(cell)}#${squareVariant(cell, count).anchor}`;
const dateOf = (iso: string) => iso.split("-").reverse().join(".");

function CellCard({ item, texts }: { item: PairCell; texts: PairTexts }) {
  const text = texts.cells[item.cell]?.[item.relation];
  return <li className="numerology-pair__cell">
    <div className="numerology-pair__mini" aria-hidden="true">
      <span>{item.cell}</span>
      <span className={item.you ? "numerology-pair__you" : "numerology-pair__digits--empty"}>{digits(item.cell, item.you)}</span>
      <span className={item.partner ? "numerology-pair__partner" : "numerology-pair__digits--empty"}>{digits(item.cell, item.partner)}</span>
    </div>
    <div className="numerology-pair__cell-body">
      <p><strong>{item.cell} · {SQUARE_CELL_NAMES[item.cell]}</strong>: у вас {digits(item.cell, item.you)}, у партнёра {digits(item.cell, item.partner)}</p>
      {text ? <p>{text}</p> : <p className="muted">{LATER}</p>}
      <p className="numerology-pair__variants">
        <Link className="touch-link numerology-pair__you" href={variantHref(item.cell, item.you)}>Ваш вариант: {variantLabel(item.cell, item.you)}</Link>
        <Link className="touch-link numerology-pair__partner" href={variantHref(item.cell, item.partner)}>Вариант партнёра: {variantLabel(item.cell, item.partner)}</Link>
      </p>
    </div>
  </li>;
}

export function PythagorasCompatResult({ outcome, texts }: { outcome: Extract<PairOutcome, { ok: true }>; texts: PairTexts }) {
  const { pair, youIso, partnerIso } = outcome;
  const similar = pair.cells.filter((item) => item.relation !== "apart");
  const different = pair.cells.filter((item) => item.relation === "apart");
  const shared = similar.filter(item => item.relation === "close")
    .sort((a,b) => b.you + b.partner - a.you - a.partner)[0];
  const gap = (item: PairCell) => Math.abs(item.you - item.partner);
  const contrast = [...different].sort((a,b) => gap(b) - gap(a))[0];
  const byCell = new Map(pair.cells.map((item) => [item.cell, item]));
  return <section className="year-result numerology-pair" aria-labelledby="pair-result-title">
    <div className="year-result__header stack">
      <p className="eyebrow">Совместимость по квадрату Пифагора</p>
      <h2 id="pair-result-title" tabIndex={-1}>Ваши квадраты Пифагора</h2>
      <p className="muted">Вы — {dateOf(youIso)}, партнёр — {dateOf(partnerIso)}.</p>
      {shared && <p>Похожи по ячейке «{SQUARE_CELL_NAMES[shared.cell]}».</p>}
      {contrast && <p>Самая заметная разница в ячейке «{SQUARE_CELL_NAMES[contrast.cell]}». В каких ситуациях вы замечаете её в жизни?</p>}
      <p className="muted">Сравниваем количество цифр. Это повод для разговора, без оценки совместимости.</p>
    </div>
    <SquareNext iso={youIso} partner={partnerIso} />
    <ul className="numerology-pair__legend" aria-label="Обозначения">
      <li className="numerology-pair__you">Вы</li>
      <li className="numerology-pair__partner">Партнёр</li>
      {(["close", "apart", "empty"] as const).map((relation) => <li key={relation} className={`numerology-pair__relation numerology-pair__relation--${relation}`}>{RELATION_LABELS[relation]}</li>)}
    </ul>
    <table className="numerology-pair__grid">
      <caption>Общий квадрат пары: цифры по ячейкам</caption>
      <tbody>{ROWS.map((row) => <tr key={row[0]}>{row.map((cell) => {
        const item = byCell.get(cell)!;
        return <td key={cell} className={`numerology-pair__tile numerology-pair__tile--${item.relation}`}>
          <span className="numerology-square__name">{cell} · {cell === 8 ? "Ответ\u00adствен\u00adность" : cell === 4 ? "Вы\u00adнос\u00adли\u00adвость" : SQUARE_CELL_NAMES[cell]}</span>
          <TileDigits cell={cell} count={item.you} person="you" />
          <TileDigits cell={cell} count={item.partner} person="partner" />
          <span className="numerology-pair__relation">{RELATION_LABELS[item.relation]}</span>
        </td>;
      })}</tr>)}</tbody>
    </table>
    <details className="numerology-pair__working">
      <summary>Как посчитано</summary>
      <div className="numerology-pair__working-people">
        <div className="stack"><h3 className="numerology-pair__you">Вы</h3><SquareWorking iso={youIso} square={pair.you} /></div>
        <div className="stack"><h3 className="numerology-pair__partner">Партнёр</h3><SquareWorking iso={partnerIso} square={pair.partner} /></div>
      </div>
    </details>
    <div className="stack year-reading">
      {similar.length ? <details className="square-fold">
        <summary>Где вы похожи</summary>
        <ul className="numerology-pair__cells numerology-pair__cells--similar">{similar.map((item) => <CellCard key={item.cell} item={item} texts={texts} />)}</ul>
      </details> : <p>Во всех ячейках у вас заметные различия.</p>}
      {different.length ? <details className="square-fold">
        <summary>Где различаетесь</summary>
        <ul className="numerology-pair__cells numerology-pair__cells--different">{different.map((item) => <CellCard key={item.cell} item={item} texts={texts} />)}</ul>
      </details> : <p>Во всех ячейках у вас похожая картина.</p>}
      <details className="square-fold"><summary>Линии пары · 8 сочетаний</summary>
      <ul className="numerology-pair__lines">{pair.lines.map((line) => {
        const text = texts.lines[line.id]?.[line.relation];
        return <li key={line.id} className="numerology-pair__line">
          <p><strong>{SQUARE_LINE_NAMES[line.id]}</strong> ({SQUARE_LINES.find((item) => item.id === line.id)?.cells.join("-")}): у вас {line.you} ({LINE_LEVEL_NAMES[line.youLevel]}), у партнёра {line.partner} ({LINE_LEVEL_NAMES[line.partnerLevel]})</p>
          <div className="numerology-pair__scale" aria-hidden="true">
            {(["low", "mid", "high"] as const).map((level) => {
              const youHere = line.youLevel === level;
              const partnerHere = line.partnerLevel === level;
              const zoneClass = youHere && partnerHere ? "numerology-pair__zone numerology-pair__zone--shared" : "numerology-pair__zone";
              return <div key={level}>
                <div className={zoneClass}>
                  {youHere && <span className="numerology-pair__mark numerology-pair__you">Вы: {line.you}</span>}
                  {partnerHere && <span className="numerology-pair__mark numerology-pair__partner">Партнёр: {line.partner}</span>}
                </div>
                <div className="numerology-pair__zone-label">{LINE_LEVEL_NAMES[level]}</div>
              </div>;
            })}
          </div>
          {text ? <p>{text}</p> : <p className="muted">{LATER}</p>}
          <p><Link className="touch-link" href={`${SQUARE_LINES_PATH}#${line.id}`}>Подробнее о линии</Link></p>
        </li>;
      })}</ul>
      </details>
      <CompatContext />
      <div className="year-action stack numerology-pair__next">
        <p><Link className="touch-link" href={PYTHAGORAS_PATH}>Квадрат Пифагора по одной дате</Link></p>
        <SquareNext iso={youIso} partner={partnerIso} compact />
      </div>
    </div>
  </section>;
}
