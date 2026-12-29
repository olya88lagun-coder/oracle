"use client";

import Link from "next/link";
import { useState } from "react";
import { reachGoal } from "@/lib/analytics";
import { isAnalyticsReady } from "@/lib/analytics-runtime";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { THREAD_PATH } from "@/lib/life-thread";
import { writeHomeHandoff } from "../observatory-handoff";
import { NumerologyBookNote } from "./NumerologyBookNote";

export function NumerologyMatrixContinuation({ from }: { from: "fate_meaning" | "square_meaning" }) {
  return <aside className="year-action stack numerology-continuation" aria-label="Матрица судьбы">
    <h2>От отдельного значения к своей Матрице</h2>
    <p>По полной дате рождения рассчитайте три ключевые позиции — Личность, Центр и Задачу. Это отдельная бесплатная практика для размышления.</p>
    <Link className="button" href={MATRIX_PATH} onClick={() => {
      if (isAnalyticsReady()) reachGoal("numerology_to_matrix", { from });
    }}>Рассчитать Матрицу бесплатно</Link>
    <NumerologyBookNote product="matrix" />
  </aside>;
}

export function ThreadContinuation({ iso, example = false, from }: { iso?: string; example?: boolean; from: "personal_year" | "personal_year_meaning" | "personal_year_landing" }) {
  const [manual, setManual] = useState(false);
  return <aside className="year-action stack numerology-continuation" aria-label="График судьбы">
    <h2>Ваш год — часть большого цикла</h2>
    <p>Постройте бесплатную «Нить»: график личных годов, четыре периода жизни и точку «вы здесь». Здесь год отсчитывается от дня рождения, а не от 1 января.</p>
    <Link className="button" href={THREAD_PATH} prefetch={false} onClick={(event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
      if (iso && !writeHomeHandoff("thread", { a: iso }) && !manual) {
        event.preventDefault();
        setManual(true);
        return;
      }
      if (isAnalyticsReady()) reachGoal("numerology_card_click", { practice: "thread", from });
    }}>{manual ? "Перейти и ввести дату вручную" : iso ? "Построить Нить по этой дате" : "Построить Нить бесплатно"}</Link>
    {manual && <p role="status">Браузер заблокировал перенос даты. Нажмите ещё раз и введите её на следующей странице.</p>}
    {example && <NumerologyBookNote product="thread" />}
  </aside>;
}
