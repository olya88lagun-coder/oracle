"use client";

import Image from "next/image";
import { yearPrompts } from "@/lib/year-prompts";
import { useYearView } from "./useYearView";
import { arcanumByNumber, type Arcanum } from "@oracle/content";
import { calculateMatrix, parseBirthDate } from "@oracle/core";
import Link from "next/link";
import { useMemo, type MouseEvent } from "react";
import { MatrixDiagram } from "@/components/matrix/MatrixDiagram";
import { arcanumImage, MATRIX_PATH } from "@/lib/arcana-paths";
import { sessionStore } from "@/lib/matrix-save";
import { KEY_POINTS } from "@/lib/matrix-view";
import { rememberYearReturn, type YearTopic } from "@/lib/year-return";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { reachYearGoal } from "@/lib/year-arcana-analytics";

function followMatrix(event: MouseEvent<HTMLAnchorElement>, iso: string, source: YearTopic | "year") {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  rememberYearReturn(iso, source);
  prepareMatrixHandoff(sessionStore(), iso, "year");
  reachYearGoal("year_arcana_to_matrix");
  if (source !== "year") reachYearGoal(`year_arcana_${source}_matrix`);
}

const questions = {
  love: "Как вы ведёте себя в близких отношениях? Начните с позиции «Личность» и вспомните ваш последний важный разговор.",
  money: "На что вы опираетесь, когда выбираете между стабильной работой и новым проектом? Загляните в «Центр» своей Матрицы.",
  task: "Какое дело вы давно хотите попробовать? Прочитайте позицию «Задача» и выберите один шаг на эту неделю.",
};

export function YearTopicLink({ topic, iso }: { topic: YearTopic; iso: string }) {
  return <div className="year-next">
    <p>{questions[topic]}</p>
    <Link className="touch-link" href={MATRIX_PATH} prefetch={false} id={`year-link-${topic}`}
      onClick={event => followMatrix(event, iso, topic)}>
      Открыть мою Матрицу бесплатно →
    </Link>
    <small>Три позиции с расшифровкой по вашей дате рождения</small>
  </div>;
}

// The main entry is visible before the card and topics; count its impression once.
export function YearMatrixEntry({ iso }: { iso: string }) {
  const button = useYearView<HTMLAnchorElement>("year_arcana_bridge_view");
  return (
    <div className="year-matrix-entry">
      <p>Ваша Матрица уже рассчитана. В ней — три личные расшифровки: Личность, Центр и Задача.</p>
      <Link ref={button} className="button button--lavender" href={MATRIX_PATH} prefetch={false}
        id="year-link-year" onClick={event => followMatrix(event, iso, "year")}>
        Моя Матрица — бесплатно
      </Link>
      <p className="muted">Без регистрации и повторного ввода даты.</p>
    </div>
  );
}

export function YearMatrixBridge({ iso, annualCard }: { iso: string; annualCard: Arcanum }) {
  const matrix = useMemo(() => {
    const date = parseBirthDate(iso, new Date());
    return date ? calculateMatrix(date) : null;
  }, [iso]);
  if (!matrix) return null;
  const center = arcanumByNumber(matrix.E);
  return (
    <aside className="year-bridge stack" aria-labelledby="year-bridge-title">
      <p className="eyebrow">Аркан года и ваша Матрица</p>
      <h3 id="year-bridge-title">Как связаны {annualCard.name} и ваша Матрица?</h3>
      <p>В расчёте аркана года участвует центр вашей Матрицы. У вас это {center.number} — «{center.name}». Его темы — {center.keywords.join(", ")}.</p>
      <p className="year-bridge__prompt">{yearPrompts[annualCard.number]?.[1]}</p>
      <div className="year-bridge__diagram"><MatrixDiagram matrix={matrix} /></div>
      <ul className="year-bridge__keys" aria-label="Три ключевые позиции">
        {KEY_POINTS.map(({ point, label }) => (
          <li key={point}>
            <Image src={arcanumImage(arcanumByNumber(matrix[point]), "thumb")} width={64} height={64} alt="" unoptimized />
            <span>{label}</span>
            <strong>{arcanumByNumber(matrix[point]).name}</strong>
          </li>
        ))}
      </ul>
      <p className="year-bridge__action">
        <Link
          className="button button--ghost"
          href={MATRIX_PATH}
          prefetch={false}
          onClick={event => followMatrix(event, iso, "year")}
        >
          Открыть Матрицу бесплатно
        </Link>
      </p>
      <p className="muted">Три расшифровки без регистрации. В этой вкладке дата подставится сама.</p>

    </aside>
  );
}
