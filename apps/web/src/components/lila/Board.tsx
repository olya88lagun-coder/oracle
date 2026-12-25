import Image from "next/image";
import type { CSSProperties } from "react";
import { BOARD_CANVAS, BOARD_COLUMNS, BOARD_ROWS, CELLS, GOAL_CELL, cellCenter, cellPosition, getCell, isLilaCellNumber, lineForCell, type LilaCellNumber } from "./board-data";

export type LilaBoardVariant = "full" | "compact" | "locator";

type BoardProps = {
  current: number;
  move?: { from: number; landed: number; n: number };
  trail?: number[];
  variant?: LilaBoardVariant;
  // Подписи «стрела / змея / текущая клетка» под полем; на странице партии их заменяет строка «Цель игры» с увеличением
  legend?: boolean;
};

// Холст поля — BOARD_CANVAS в board-data (docs/design/codex-brief-lila-board.md). Номера, фишка и след выводятся поверх картинки по тем же координатам
const CANVAS = BOARD_CANVAS;

const BASE_SRC = "/lila/board-base.webp";
const PATHS_SRC = { full: "/lila/board-paths.svg", compact: "/lila/board-paths-compact.svg" } as const;

const centerPoint = cellCenter;

export function Board({ current, move, trail = [], variant = "full", legend = true }: BoardProps) {
  // До первой шестёрки фишки на поле нет: позиция 0 не должна рисовать её на клетке 1
  const onBoard = isLilaCellNumber(current);
  const safeCurrent = onBoard ? current : 1;
  const safeTrail = trail.filter(isLilaCellNumber);
  const currentPoint = centerPoint(safeCurrent);
  const jump = move && isLilaCellNumber(move.from) && isLilaCellNumber(move.landed) && move.landed !== current && move.landed !== move.from
    ? { from: centerPoint(move.from), via: centerPoint(move.landed), n: move.n } : null;
  const classes = ["lila-board", `lila-board--${variant}`].join(" ");
  const style = {
    ...(jump && {
      "--origin-x": jump.from.x / CANVAS.width * 100,
      "--origin-y": jump.from.y / CANVAS.width * 100,
      "--via-x": jump.via.x / CANVAS.width * 100,
      "--via-y": jump.via.y / CANVAS.width * 100,
    }),
    "--lila-token-x": ((currentPoint.x / CANVAS.width) * 100).toFixed(3),
    "--lila-token-y": ((currentPoint.y / CANVAS.height) * 100).toFixed(3),
  } as CSSProperties;

  return (
    <figure className={classes} style={style}>
      <div className="lila-board__paper">
        <Image className="lila-board__base" src={BASE_SRC} alt="" fill unoptimized sizes="(min-width: 900px) 640px, 100vw" />
        {variant !== "locator" ? <Image className="lila-board__art" src={PATHS_SRC[variant]} alt="" fill unoptimized sizes="(min-width: 900px) 640px, 100vw" /> : null}
        {safeTrail.length > 1 ? (
          <svg className="lila-board__trail-layer" viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} aria-hidden="true" focusable="false">
            {/* Золотая нить под пунктиром: key по длине следа заново «ткёт» её при каждом ходе (стили — globals.css) */}
            <path key={safeTrail.length} className="lila-board__thread" d={trailPath(safeTrail)} pathLength={1} />
            <path className="lila-board__trail" d={trailPath(safeTrail)} />
          </svg>
        ) : null}

        {/* Названия и переходы читает список ниже: сами клетки для экранных программ скрыты */}
        <div className="lila-board__cells" aria-hidden="true">
          {CELLS.map((cell) => {
            const position = cellPosition(cell.number);
            const tipX = position.col < 2 ? "start" : position.col > BOARD_COLUMNS - 3 ? "end" : "center";
            const tipY = position.row < 2 ? "below" : "above";
            return (
              <div
                key={cell.number}
                className={[
                  "lila-board__cell",
                  onBoard && cell.number === safeCurrent ? "lila-board__cell--current" : "",
                  cell.number === GOAL_CELL ? "lila-board__cell--goal" : "",
                  safeTrail.includes(cell.number) ? "lila-board__cell--trail" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                style={{ gridColumn: position.col + 1, gridRow: position.row + 1 }}
                data-name={cell.name}
                data-tip-x={tipX}
                data-tip-y={tipY}
              >
                <span className="lila-board__number">{cell.number}</span>
              </div>
            );
          })}
        </div>

        {onBoard ? <span key={jump?.n ?? "step"} className="lila-board__token" data-jump={jump ? "yes" : undefined} aria-hidden="true" /> : null}
      </div>

      {variant !== "locator" && legend ? (
        <figcaption className="lila-board__legend">
          <span>
            <i className="lila-board__legend-line lila-board__legend-line--arrow" aria-hidden="true" />
            стрела
          </span>
          <span>
            <i className="lila-board__legend-line lila-board__legend-line--snake" aria-hidden="true" />
            змея
          </span>
          <span>
            <i className="lila-board__legend-dot lila-board__legend-dot--current" aria-hidden="true" />
            текущая клетка
          </span>
          <span>
            <i className="lila-board__legend-dot lila-board__legend-dot--goal" aria-hidden="true" />
            цель — 68
          </span>
        </figcaption>
      ) : null}

      {/* На странице клетки место на поле уже описано текстом; список 72 клеток там повторялся бы на каждой странице */}
      {variant !== "locator" ? (
        <ol className="visually-hidden">
          {CELLS.map((cell) => (
            <li key={`sr-${cell.number}`}>{cellScreenReaderText(cell.number, onBoard ? safeCurrent : 0)}</li>
          ))}
        </ol>
      ) : null}
    </figure>
  );
}

function trailPath(trail: LilaCellNumber[]) {
  return trail
    .map((number, index) => {
      const point = centerPoint(number);
      return `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`;
    })
    .join(" ");
}

function cellLabel(number: LilaCellNumber) {
  const cell = getCell(number);
  const relation = lineForCell(number);
  const relationText = relation ? `, ${relation.kind === "snake" ? "змея" : "стрела"} на ${relation.to}` : "";
  const goalText = number === GOAL_CELL ? ", цель игры" : "";

  return `${number}, ${cell.name}${relationText}${goalText}`;
}

function cellScreenReaderText(number: LilaCellNumber, current: number) {
  const currentText = number === current ? " — вы здесь" : "";
  return `${cellLabel(number)}${currentText}`;
}

export const BOARD_GRID = { columns: BOARD_COLUMNS, rows: BOARD_ROWS } as const;
