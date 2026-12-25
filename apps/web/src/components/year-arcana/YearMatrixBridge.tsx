"use client";

import Image from "next/image";
import { yearPrompts } from "@/lib/year-prompts";
import { useYearView } from "./useYearView";
import { arcanumByNumber, type Arcanum } from "@oracle/content";
import { calculateMatrix, parseBirthDate } from "@oracle/core";
import Link from "next/link";
import { useMemo, useState } from "react";
import { MatrixDiagram } from "@/components/matrix/MatrixDiagram";
import { arcanumImage, MATRIX_PATH } from "@/lib/arcana-paths";
import { sessionStore } from "@/lib/matrix-save";
import { KEY_POINTS } from "@/lib/matrix-view";
import { rememberYearReturn } from "@/lib/year-return";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { reachYearGoal } from "@/lib/year-arcana-analytics";

export function YearMatrixBridge({ iso, annualCard }: { iso: string; annualCard: Arcanum }) {
  const button = useYearView<HTMLAnchorElement>("year_arcana_bridge_view");
  const matrix = useMemo(() => {
    const date = parseBirthDate(iso, new Date());
    return date ? calculateMatrix(date) : null;
  }, [iso]);
  const [showDiagram, setShowDiagram] = useState(false);
  if (!matrix) return null;
  const center = arcanumByNumber(matrix.E);
  return (
    <aside className="year-bridge stack" aria-labelledby="year-bridge-title">
      <p className="eyebrow">Аркан года и ваша Матрица</p>
      <h3 id="year-bridge-title">Как связаны {annualCard.name} и ваша Матрица?</h3>
      <p>В расчёте аркана года участвует центр вашей Матрицы. У вас это {center.number} — «{center.name}». Его темы — {center.keywords.join(", ")}.</p>
      <p className="year-bridge__prompt">{yearPrompts[annualCard.number]?.[1]}</p>
      <ul className="year-bridge__keys" aria-label="Три ключевые позиции">
        {KEY_POINTS.map(({ point, label }) => (
          <li key={point}>
            <Image src={arcanumImage(arcanumByNumber(matrix[point]), "thumb")} width={64} height={64} alt="" unoptimized />
            <span>{label}</span>
            <strong>{arcanumByNumber(matrix[point]).name}</strong>
          </li>
        ))}
      </ul>
      <p>
        <Link
          ref={button}
          className="button button--lavender"
          href={MATRIX_PATH}
          prefetch={false}
          id="year-link-year"
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            rememberYearReturn(iso, "year");
            prepareMatrixHandoff(sessionStore(), iso, "year");
            reachYearGoal("year_arcana_to_matrix");
          }}
        >
          Открыть Матрицу бесплатно
        </Link>
      </p>
      <p className="muted">Три расшифровки без регистрации. В этой вкладке дата подставится сама.</p>
      <details onToggle={event => setShowDiagram(event.currentTarget.open)}>
        <summary>Посмотреть схему Матрицы</summary>
        {showDiagram && <div className="year-bridge__diagram"><MatrixDiagram matrix={matrix} /></div>}
      </details>
    </aside>
  );
}
