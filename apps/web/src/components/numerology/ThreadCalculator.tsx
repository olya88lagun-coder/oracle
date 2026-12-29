"use client";

import { takeHomeHandoff } from "../observatory-handoff";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sessionStore } from "@/lib/matrix-save";
import { reachGoal } from "@/lib/analytics";
import { paidParams } from "@/lib/paid-funnel";
import { localToday, threadOutcome, type ThreadOutcome, type ThreadTexts } from "@/lib/life-thread";
import { takeThreadExample, takeThreadIntent } from "@/lib/thread-offer";
import { NumerologyBookNote } from "./NumerologyBookNote";
import { ThreadResult, type ThreadOffer } from "./ThreadResult";

export function ThreadCalculator({ texts, offer }: { texts: ThreadTexts; offer?: ThreadOffer }) {
  const input = useRef<HTMLInputElement>(null);
  const destination = useRef("thread-result-title");
  const [restoredYear, setRestoredYear] = useState<number>();
  const [outcome, setOutcome] = useState<ThreadOutcome | null>(null);
  // После входа через «Войти и купить разбор» возвращаем дату из sessionStorage вкладки и сразу строим нить; запись читается и стирается всегда
  useEffect(() => {
    const store = sessionStore();
    const pending = takeThreadIntent(store);
    const example = takeThreadExample(store);
    const gallery = takeHomeHandoff("thread");
    const iso = gallery?.a || (offer?.signedIn && pending) || example?.iso;
    if (!iso || !input.current) return;
    const next = threadOutcome(iso, localToday(new Date()));
    if (!next.ok) return;
    input.current.value = iso;
    if (gallery) reachGoal("thread_calculated", paidParams("thread"));
    else {
      if (!pending && example) setRestoredYear(example.year);
      if (offer) destination.current = "thread-offer";
    }
    setOutcome(next);
    // Только один раз, после загрузки страницы
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!outcome?.ok) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(destination.current);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [outcome]);

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    destination.current = "thread-result-title";
    setRestoredYear(undefined);
    const next = threadOutcome(input.current?.value ?? "", localToday(new Date()));
    setOutcome(next);
    if (next.ok) reachGoal("thread_calculated", paidParams("thread"));
    else input.current?.focus();
  }
  const error = outcome && !outcome.ok ? outcome.error : "";
  return <>
    <section className="thread-hero" aria-labelledby="thread-title">
      <div className="thread-hero__copy stack">
        <p className="eyebrow">График судьбы по дате рождения</p>
        <h1 className="display" id="thread-title">Вся жизнь — <span>одной нитью</span></h1>
        <p className="lead">Узнайте тему своего года и сравните её с прошлыми и будущими годами на графике. Для расчёта нужна только дата рождения.</p>
        <form className="year-form" onSubmit={calculate} noValidate>
          <div className="field"><label htmlFor="thread-birth-date">Дата рождения</label>
            <input ref={input} id="thread-birth-date" className="input" type="date" min="1900-01-01" required aria-invalid={Boolean(error)} aria-describedby={error ? "thread-date-error thread-privacy" : "thread-privacy"} onChange={() => setOutcome(null)} />
          </div>
          <button className="button" type="submit">Показать мою нить</button>
          {error && <p id="thread-date-error" className="error" role="alert">{error}</p>}
          <p className="muted" id="thread-privacy">Бесплатно, без регистрации. Дата остаётся в браузере.</p>
        </form>
        {offer && !outcome?.ok && <NumerologyBookNote product="thread" />}
      </div>
    </section>
    {outcome?.ok && <ThreadResult initialYear={restoredYear} key={outcome.iso} thread={outcome.thread} texts={texts} iso={outcome.iso} offer={offer} />}
  </>;
}
