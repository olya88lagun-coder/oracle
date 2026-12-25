"use client";

import type { CSSProperties } from "react";
import "./die.css";

// Точки на гранях в сетке 3×3: номера ячеек слева направо, сверху вниз
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
// Противоположные грани дают семь. Результат броска приходит только из игры.
const faces = [0, 90, 90, -90, -90, 180];
const rotate = (i: number, angle: number) => `rotate${i === 2 || i === 3 ? "X" : "Y"}(${angle}deg)`;
type Props = { value: number | null; rolling: boolean; moveKey: number; rollMs: number };

// Кубик только для глаз: результат озвучивает строка статуса рядом, поэтому сам он скрыт от скринридеров
export function Die({ value, rolling, moveKey, rollMs }: Props) {
  const index = (value ?? 1) - 1;
  const front = rotate(index, -(faces[index] ?? 0));
  return (
    <div className="lila-die" aria-hidden="true" data-rolling={rolling || undefined}>
      <div key={moveKey} className="lila-die-body" style={{ "--roll": `${rollMs}ms`, "--front": front } as CSSProperties}>
        {faces.map((angle, i) => (
          <div key={i} className="lila-die-face" style={{ transform: `${rotate(i, angle)} translateZ(calc(var(--edge) / 2))` }}>
            {value === null && !rolling && i === 0 ? <span className="lila-die-star">✦</span> :
              PIPS[i + 1]!.map((pip) => <i key={pip} style={{ gridArea: `${1 + Math.floor(pip / 3)} / ${1 + pip % 3}` }} />)}
          </div>
        ))}
      </div>
    </div>
  );
}
