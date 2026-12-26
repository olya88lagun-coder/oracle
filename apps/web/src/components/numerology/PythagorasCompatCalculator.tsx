"use client";

import { returningSquare } from "./square-history";
import Image from "next/image";
import { takeHomeHandoff } from "../observatory-handoff";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { reachNumerologyGoal } from "@/lib/numerology";
import { pairOutcome, type PairOutcome } from "@/lib/pythagoras-compat";
import { PythagorasCompatResult, type PairTexts } from "./PythagorasCompatResult";

// Одноразовый перенос в пределах вкладки только по явному переходу.
export function PythagorasCompatCalculator({ texts }: { texts: PairTexts }) {
  const you = useRef<HTMLInputElement>(null);
  const partner = useRef<HTMLInputElement>(null);
  const [outcome, setOutcome] = useState<PairOutcome | null>(null);
  useEffect(() => {
    const pending = takeHomeHandoff("squarePair");
    if (!you.current || !partner.current) return;
    if (typeof pending?.a === "string") {
      if (!you.current.value) you.current.value = pending.a;
      return;
    }
    const saved = returningSquare();
    if (!saved || typeof saved.b !== "string") return;
    const next = pairOutcome(saved.a, saved.b, new Date());
    if (!next.ok) return;
    you.current.value = saved.a;
    partner.current.value = saved.b;
    setOutcome(next);
    requestAnimationFrame(() => document.getElementById("pair-result-title")?.scrollIntoView({ block: "start" }));
  }, []);
  function compare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = pairOutcome(you.current?.value ?? "", partner.current?.value ?? "", new Date());
    setOutcome(next);
    if (next.ok) {
      reachNumerologyGoal("pythagoras_compat_calculated");
      requestAnimationFrame(() => {
        const title = document.getElementById("pair-result-title");
        title?.focus({ preventScroll: true });
        title?.scrollIntoView({ block: "start" });
      });
    }
    else (next.field === "you" ? you : partner).current?.focus();
  }
  const error = (field: "you" | "partner") => (outcome && !outcome.ok && outcome.field === field ? outcome.error : "");
  const field = (name: "you" | "partner", label: string, ref: typeof you) => {
    const id = `pair-${name}-date`;
    const message = error(name);
    return <div className="field">
      <label htmlFor={id}>{label}</label>
      <input ref={ref} id={id} className="input" type="date" min="1900-01-01" required aria-invalid={Boolean(message)} aria-describedby={message ? `${id}-error pair-privacy` : "pair-privacy"} onChange={() => setOutcome(null)} />
      {message && <p id={`${id}-error`} className="error" role="alert">{message}</p>}
    </div>;
  };
  return <>
    <section className="year-hero numerology-pair-hero" aria-labelledby="pair-title">
      <div className="numerology-pair-hero__background" aria-hidden="true">
        <Image src="/images/numerology/pythagoras-compat-hero.webp" alt="" fill unoptimized loading="eager" />
      </div>
      <div className="year-hero__copy stack">
        <p className="eyebrow">Нумерология · квадрат Пифагора</p>
        <h1 className="display" id="pair-title">Совместимость по квадрату Пифагора</h1>
        <p className="lead">Два квадрата рядом: в каких ячейках и линиях вы похожи, а где каждый устроен по-своему. Без процентов и вердиктов — как повод для разговора.</p>
        <form className="year-form" onSubmit={compare} noValidate>
          {field("you", "Ваша дата рождения", you)}
          {field("partner", "Дата рождения партнёра", partner)}
          <button className="button" type="submit">Сравнить квадраты</button>
          <p className="muted" id="pair-privacy">Бесплатно, без регистрации. Даты остаются в браузере.</p>
        </form>
      </div>
      <div className="year-hero__art" aria-hidden="true">
        <span>3×3</span>
        <p>два квадрата<br />одна пара</p>
      </div>
    </section>
    {outcome?.ok && <PythagorasCompatResult key={outcome.key} outcome={outcome} texts={texts} />}
  </>;
}
