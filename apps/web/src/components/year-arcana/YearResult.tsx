"use client";

import { arcanumByNumber, type Arcanum } from "@oracle/content";
import { calculateMatrix, parseBirthDate, MATRIX_REPORT_PRICE_KOPECKS, type YearArcana } from "@oracle/core";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { reachYearGoal } from "@/lib/year-arcana-analytics";
import { yearPrompts } from "@/lib/year-prompts";
import { YearSolarLink } from "./YearSolarLink";
import { useYearView } from "./useYearView";
import { arcanumImage, arcanumPath, MATRIX_PATH } from "@/lib/arcana-paths";
import { sessionStore } from "@/lib/matrix-save";
import { rememberYearReturn, type YearTarget } from "@/lib/year-return";
import { prepareMatrixHandoff, yearArcanumPath } from "@/lib/year-arcana";
import { yearAdvice } from "@/lib/year-arcana-advice";
import { MATRIX_REPORT_TITLE_ID } from "../matrix/matrix-ids";
import { YearBookOffer } from "./YearBookOffer";
import { YearCardActions } from "./YearCardActions";
import { YearMatrixBridge, YearMatrixEntry, YearTopicLink } from "./YearMatrixBridge";
import { MatrixBook } from "../matrix/MatrixBook";

function YearOffer({ iso }: { iso: string }) {
  const ref = useYearView<HTMLHeadingElement>("year_arcana_offer_view");
  const date = parseBirthDate(iso, new Date());
  if (!date) return null;
  const matrix = calculateMatrix(date);
  const center = arcanumByNumber(matrix.E);
  const price = `${MATRIX_REPORT_PRICE_KOPECKS / 100} ₽`;
  return <aside className="year-offer" aria-labelledby="year-offer-title">
    <div className="year-offer__copy">
      <p className="eyebrow">Полный разбор Матрицы · {price}</p>
      <h3 id="year-offer-title" ref={ref}>Что повторяется из года в год?</h3>
      <p>Когда вы в последний раз согласились, хотя хотели отказать? В книге вы сможете разобрать похожие ситуации через арканы вашей Матрицы.</p>
      <p>Семь глав о характере, отношениях, деньгах и семейных привычках. В конце — эксперимент на семь дней, чтобы попробовать другой способ действовать.</p>
    </div>
    <MatrixBook key={iso} matrix={matrix} coverOnly price={price}>
      <span className="year-cover">
        <span>Матрица судьбы</span>
        <Image src={arcanumImage(center, "page")} width={360} height={360} alt="" unoptimized />
        <span>Центр · {center.number} · {center.name}</span>
      </span>
      <span className="year-cover-link">Листать фрагменты бесплатно →</span>
    </MatrixBook>
    <div className="year-offer__actions">
      <Link className="button" href={`${MATRIX_PATH}#${MATRIX_REPORT_TITLE_ID}`} prefetch={false} id="year-link-offer" onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        rememberYearReturn(iso, "offer");
        prepareMatrixHandoff(sessionStore(), iso, "offer");
        reachYearGoal("year_arcana_offer_click");
      }}>Что входит в разбор за {price}</Link>
      <a className="touch-link" href="/examples/matrix.pdf" onClick={() => reachYearGoal("year_arcana_pdf_click")} target="_blank" rel="noopener">
        Посмотреть пример PDF<span className="visually-hidden"> (откроется в новой вкладке)</span>
      </a>
      <p className="muted">Разовая покупка · Книга в личном кабинете и PDF. Книга «Мой 2027» продаётся отдельно.</p>
    </div>
  </aside>;
}

export function YearResult({ result, arcanum, iso, day, month, returnTo }: { result: YearArcana; arcanum: Arcanum; iso: string; day: number; month: number; returnTo?: YearTarget }) {
  const reading = useYearView<HTMLParagraphElement>("year_arcana_reading_view");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (returnTo) {
      // Let the router finish restoring its scroll position before revealing the link.
      const frame = requestAnimationFrame(() => {
        const link = document.getElementById(`year-link-${returnTo}`) ?? heading.current;
        link?.focus({ preventScroll: true });
        link?.scrollIntoView({ block: "center", behavior: "instant" });
      });
      return () => cancelAnimationFrame(frame);
    }
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [iso, returnTo]);

  return <section className="year-result" aria-labelledby="year-result-title">
    <div className="year-result__grid">
      <div className="year-result__header stack">
        <p className="eyebrow">Ваш символ на 2027 год</p>
        <h2 id="year-result-title" ref={heading} tabIndex={-1}>Аркан {arcanum.number} — {arcanum.name}</h2>
        <p className="year-keywords">{arcanum.keywords.join(" · ")}</p>
        <p className="year-prompt" ref={reading}>{yearPrompts[arcanum.number]?.[0]}</p>
        <YearBookOffer iso={iso} returning={returnTo === "book"} />
        <YearMatrixEntry iso={iso} />
      </div>
      <div className="year-share-card">
        <Image src={arcanumImage(arcanum)} width={960} height={960} alt="" unoptimized />
        <details>
          <summary>Сохранить или поделиться</summary>
          <YearCardActions arcanum={arcanum} />
        </details>
      </div>
      <div className="year-topics">
        <h3>Что вас сейчас волнует?</h3>
        {(["love", "money", "task"] as const).map(key => (
          <details key={key} open={returnTo === key} data-restored={returnTo === key ? "yes" : undefined} onToggle={event => {
            if (event.currentTarget.open && event.currentTarget.dataset.restored !== "yes") reachYearGoal(`year_arcana_${key}_open`);
            delete event.currentTarget.dataset.restored;
          }}>
            <summary>{{ love: "Отношения", money: "Деньги и работа", task: "Самореализация" }[key]}</summary>
            {arcanum[key].map(text => <p key={text}>{text}</p>)}
            <YearTopicLink topic={key} iso={iso} />
          </details>
        ))}
      </div>
    </div>
    <YearMatrixBridge iso={iso} annualCard={arcanum} />
    <div className="year-reading stack">
        <h3>Что означает этот аркан</h3>
        {arcanum.essence.map(text => <p key={text}>{text}</p>)}
        <p className="muted">Какая из этих ситуаций вам знакома? Вспомните один случай, прежде чем читать советы.</p>
        <div className="year-reading__pair">
          <section><h3>Что может помочь</h3><ul>{arcanum.resource.map((text) => <li key={text}>{text}</li>)}</ul></section>
          <section><h3>Что может помешать</h3><ul>{arcanum.distortion.map((text) => <li key={text}>{text}</li>)}</ul></section>
        </div>
        <section className="year-action stack"><h3>Три практических совета</h3><ol className="year-advice">{yearAdvice(arcanum).map((tip) => <li key={tip.title}><strong>{tip.title}</strong><p>{tip.text}</p></li>)}</ol><p><strong>Вопрос для себя.</strong> {arcanum.question}</p></section>
        <YearSolarLink iso={iso} />
        <details className="year-calculation"><summary>Как получился ваш аркан</summary>
          <p>Центр вашей Матрицы — <strong>{result.center}</strong>. Мы рассчитали его по полной дате рождения.</p>
          <p>Сумма цифр года равна 11. Считаем 2 + 0 + 2 + 7 = 11.</p>
          <p>Прибавляем 11 к дню и месяцу рождения. Если число больше 22, складываем его цифры.</p>
          <p>{day} + {month} + 11 = {day + month + 11}{day + month + 11 > 22 && <> → <strong>{result.annual}</strong></>}.</p>
          <p>Теперь прибавляем центр. Если сумма снова больше 22, повторяем тот же приём.</p>
          <p>{result.annual} + {result.center} = {result.center + result.annual}{result.center + result.annual > 22 && <> → <strong>{result.arcanum}</strong></>}. Получается аркан «{arcanum.name}».</p>
        </details>
        {/* В новой вкладке: результат живёт только в этой вкладке, дата нигде не сохраняется */}
        <Link className="touch-link" href={yearArcanumPath(arcanum)} target="_blank" rel="noopener">Аркан {arcanum.number} как тема года — подробнее<span className="visually-hidden"> (откроется в новой вкладке)</span></Link>
        <Link className="touch-link" href={arcanumPath(arcanum)}>Читать полное значение аркана {arcanum.number}</Link>
    </div>
    <YearOffer iso={iso} />
  </section>;
}
