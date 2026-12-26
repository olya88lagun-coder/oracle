"use client";

import { takeHomeHandoff } from "../observatory-handoff";
import { returningSquare } from "./square-history";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { reachNumerologyGoal } from "@/lib/numerology";
import { squareOutcome, type SquareOutcome } from "@/lib/pythagoras";
import { PythagorasResult, type SquareSummaries } from "./PythagorasResult";

export function PythagorasCalculator({ summaries, fatePages, pairHref }: { summaries: SquareSummaries; fatePages: readonly number[]; pairHref?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [outcome, setOutcome] = useState<SquareOutcome | null>(null);
  useEffect(() => {
    const pending = takeHomeHandoff("square");
    const iso = pending?.a ?? returningSquare()?.a;
    if (!input.current || typeof iso !== "string") return;
    const next = squareOutcome(iso, new Date());
    if (!next.ok) return;
    input.current.value = iso;
    setOutcome(next);
    if (pending) reachNumerologyGoal("pythagoras_calculated");
    requestAnimationFrame(() => document.getElementById("square-result-title")?.scrollIntoView({ block: "start" }));
  }, []);
  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = squareOutcome(input.current?.value ?? "", new Date());
    setOutcome(next);
    if (next.ok) {
      reachNumerologyGoal("pythagoras_calculated");
      requestAnimationFrame(() => {
        const title = document.getElementById("square-result-title");
        title?.focus({ preventScroll: true });
        title?.scrollIntoView({ block: "start" });
      });
    }
    else input.current?.focus();
  }
  const error = outcome && !outcome.ok ? outcome.error : "";
  return <>
    <section className="year-hero square-hero" aria-labelledby="square-title">
      <div className="year-hero__copy stack">
        <p className="eyebrow">Нумерология · психоматрица</p>
        <h1 className="display" id="square-title">Квадрат Пифагора <span>по дате рождения</span></h1>
        <p className="lead">Девять ячеек из цифр вашей даты рождения: какие качества звучат сильнее, а какие тише. Расчёт открытый, расшифровка — сразу и бесплатно.</p>
        <form className="year-form" onSubmit={calculate} noValidate>
          <div className="field"><label htmlFor="square-birth-date">Дата рождения</label>
            <input ref={input} id="square-birth-date" className="input" type="date" min="1900-01-01" required aria-invalid={Boolean(error)} aria-describedby={error ? "square-date-error square-privacy" : "square-privacy"} onChange={() => setOutcome(null)} />
          </div>
          <button className="button" type="submit">Построить квадрат</button>
          {error && <p id="square-date-error" className="error" role="alert">{error}</p>}
          <p className="muted" id="square-privacy">Бесплатно, без регистрации. Дата остаётся в браузере.</p>
        </form>
      </div>
      <div className="square-hero__image" aria-hidden="true" />
    </section>
    {outcome?.ok && <PythagorasResult key={outcome.iso} iso={outcome.iso} square={outcome.square} summaries={summaries} fatePages={fatePages} pairHref={pairHref} />}
  </>;
}
