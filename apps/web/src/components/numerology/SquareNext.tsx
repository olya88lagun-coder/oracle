"use client";

import Link from "next/link";
import { useState } from "react";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { COMPAT_PATH } from "@/lib/compat";
import { sessionStore } from "@/lib/matrix-save";
import { reachNumerologyGoal } from "@/lib/numerology";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { writeHomeHandoff } from "../observatory-handoff";
import { useOfferViewGoal } from "../useOfferViewGoal";

export function SquareNext({ iso, partner, compact = false }: { iso: string; partner?: string; compact?: boolean }) {
  const [manual, setManual] = useState(false);
  const title = useOfferViewGoal(partner ? "pythagoras_compat_view" : "pythagoras_matrix_view", !compact);
  const href = partner ? COMPAT_PATH : MATRIX_PATH;
  return <div className={compact ? "square-repeat" : "square-next"}>
    {!compact && <>
      <div aria-hidden="true" className="square-next__art" style={{ backgroundImage: partner ? "url(/thread-book/covers/year-2.jpg)" : "url(/thread-book/covers/year-1.jpg)" }} />
      <h3 ref={title}>{partner ? "Как вы принимаете решения вместе?" : "Как вы проявляете себя в отношениях?"}</h3>
      <p>{partner
        ? "Квадрат сравнивает ваши качества. Узнайте общий аркан пары и обсудите, что помогает вам договариваться."
        : "В Матрице судьбы по этой же дате вы увидите три аркана. Начните с аркана личности и сравните его с тем, что заметили в квадрате."}</p>
    </>}
    <Link className="button" href={href} prefetch={false} onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const ready = partner
        ? writeHomeHandoff("compat", { a: iso, b: partner })
        : prepareMatrixHandoff(sessionStore(), iso);
      if (!ready && !manual) {
        event.preventDefault();
        setManual(true);
        return;
      }
      reachNumerologyGoal(partner ? "pythagoras_to_compat" : "pythagoras_to_matrix");
    }}>{manual ? "Перейти и ввести вручную" : partner ? "Узнать общий аркан бесплатно" : "Открыть мою Матрицу бесплатно"}</Link>
    {manual && <p role="status">Браузер заблокировал перенос. Проверьте и введите {partner ? "обе даты" : "дату"} на следующей странице.</p>}
  </div>;
}
