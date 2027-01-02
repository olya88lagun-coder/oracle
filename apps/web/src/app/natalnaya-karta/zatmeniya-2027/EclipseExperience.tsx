"use client";

import { useEffect, useRef, useState } from "react";
import { noteStep, useStart } from "@/components/natal/bookSteps";
import { natalStep } from "@/lib/natal-funnel";
import { reachGoal } from "@/lib/analytics";
import { paidParams } from "@/lib/paid-funnel";
import { sessionStore } from "@/lib/matrix-save";
import { ERROR_CITY_REQUIRED, NOTICE_AMBIGUOUS } from "@/lib/natal-copy";
import { savedProfileToInput, type SavedBirth } from "@/lib/natal-save";
import { validateAll, validateNatalInput, type NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import type { BookTopicId } from "@/components/natal/bookTopics";
import { hasEclipseBook, takeBook } from "@/components/natal/bookReturn";
import { EMPTY_FORM_VALUES, NO_FORM_ERRORS, NatalForm, type NatalFormValues } from "@/components/natal/NatalForm";
import { EVENTS, eventById, FAQ, type Eclipse } from "./calendar";
import { calculate, type Reading } from "./reading";
import { EclipseResult } from "./EclipseResult";
import s from "./eclipse.module.css";

type Props = {
  first: Eclipse;
  saved: SavedBirth | null;
  signedIn: boolean;
  enabled: boolean;
  free: boolean;
  excerpts: string[];
  passages?: string[];
};

const demo = savedProfileToInput({
  date: "1990-03-07", time: "12:25",
  place: { name: "Москва", latitude: 55.7558, longitude: 37.6173, zone: "Europe/Moscow" },
});

function fields({ date, time, city }: NatalInput): NatalFormValues {
  return { date, time: time ?? "", unknownTime: time === null, city, cityText: city.name };
}

function focus(id: string) {
  const element = document.getElementById(id);
  element?.focus({ preventScroll: true });
  element?.scrollIntoView({ block: "start" });
}

export function EclipseExperience({ first, signedIn, saved, enabled, free, excerpts, passages }: Props) {
  const [selected, select] = useState(first);
  const [view, setView] = useState<"calendar" | "result" | "book">("calendar");
  const [values, setValues] = useState<NatalFormValues>(EMPTY_FORM_VALUES);
  const [errors, setErrors] = useState(NO_FORM_ERRORS);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [twice, setTwice] = useState<NatalInput | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const [topic, setTopic] = useState<BookTopicId | null | undefined>();
  const [example, setExample] = useState(false);
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const run = useRef(0);
  const onStart = useStart("eclipse", free);
  const mounted = useRef(false);
  const jump = useRef("");

  useEffect(() => {
    if (jump.current) {
      focus(jump.current);
      jump.current = "";
    }
  }, [view, twice, reading, failed]);

  async function show(input: NatalInput, choice: ZoneChoice | null, mode: "demo" | "personal" | "resume") {
    const token = ++run.current;
    setBusy(true);
    setFailed(false);
    try {
      const result = await calculate(input, choice);
      if (run.current !== token) return;
      if (result.kind === "needs-choice") {
        setTwice(input);
        jump.current = "clock-choice";
        return;
      }
      if (result.kind === "gap") {
        setErrors({ ...NO_FORM_ERRORS, time: "В этот день часы перевели вперёд. Такого местного времени не было. Проверьте время рождения." });
        timeRef.current?.focus();
        return;
      }
      setTwice(null);
      setExample(mode === "demo");
      setReading(result);
      const resume = mode === "resume" && enabled && result.chart.timeKnown;
      jump.current = resume ? "eclipse-order" : "eclipse-main";
      setView(resume ? "book" : "result");
      if (resume) noteStep("eclipse_restored", free);
      if (mode === "personal" && !free) {
        if (enabled) noteStep(result.chart.timeKnown ? "eclipse_eligible" : "eclipse_without_time");
        reachGoal("natal_calculated", { ...paidParams("natal"), ...natalStep("eclipse", input.time ? "calculated" : "no_time"), result: input.time ? "house" : "no_time" });
      }
    } catch {
      if (run.current === token) {
        jump.current = "birth-form";
        setFailed(true);
      }
    } finally {
      if (run.current === token) setBusy(false);
    }
  }

  useEffect(() => {
    if (mounted.current) return;
    mounted.current = true;
    const storage = sessionStore();
    if (signedIn && hasEclipseBook(storage)) {
      const intent = takeBook(storage);
      const event = eventById(intent?.eclipseId);
      if (intent && event && enabled) {
        select(event);
        setTopic(intent.topic);
        setValues(fields(intent.input));
        void show(intent.input, intent.choice, "resume");
        return;
      }
    }
    const hash = eventById(window.location.hash.slice(1));
    if (hash) select(hash);
    if (saved?.place) setValues(fields(savedProfileToInput({ ...saved, place: saved.place })));
    else if (saved) setValues(old => ({ ...old, date: saved.date }));
  }, []);

  function submit() {
    if (busy) return;
    const now = new Date();
    const valid = validateNatalInput(values, now);
    if (!valid.ok) {
      noteStep("eclipse_invalid", free);
      setErrors(validateAll(values, now));
      ({ date: dateRef, time: timeRef, city: cityRef })[valid.field].current?.focus();
      return;
    }
    setErrors(NO_FORM_ERRORS);
    void show(valid.value, null, "personal");
  }

  function back(edit: boolean) {
    jump.current = edit ? "birth-form" : "eclipse-main";
    setTopic(undefined);
    setReading(null);
    setView("calendar");
  }

  return (
    <main className={s.root} id="eclipse-main" tabIndex={-1}>
      {view === "calendar" || !reading ? (
        <>
          <div className={s.hero}>
            <div className={s.wrap}>
              <p className={s.kicker}>✦　Натальная карта</p>
              <h1>Затмения <span>2027</span></h1>
              <p className={s.lead}>Узнайте, в какой дом вашей натальной карты попадает затмение и с какой сферой жизни он связан.</p>
              <div className={s.actions}>
                <button type="button" className="button button--lavender" onClick={() => focus("birth-form")}>Рассчитать для себя　→</button>
                <button type="button" className={s.text} disabled={busy} onClick={() => void show(demo, null, "demo")}>Посмотреть пример</button>
              </div>
            </div>
          </div>
          <section className={s.calendar} aria-labelledby="eclipse-list">
            <h2 id="eclipse-list">Выберите затмение</h2>
            <div className={s.dates}>
              {EVENTS.map(event => (
                <button id={event.id} key={event.id} type="button" aria-pressed={event.id === selected.id}
                  aria-label={event.date + ", " + event.kind + " затмение, " + event.max.slice(11,16) + " мск"}
                  onClick={() => select(event)}>
                  <span aria-hidden="true" className={event.moon ? s.moon : s.sun} />
                  <time dateTime={event.max}>{event.date.slice(0, event.date.indexOf(" ") + 4)}<span>{event.date.slice(event.date.indexOf(" ") + 4)}</span></time>
                  <span className={s.kind}>{event.moon ? "Лунное" : "Солнечное"}</span>
                </button>
              ))}
            </div>
            <p aria-live="polite" className={s.chosen}>{selected.kind} затмение <span>{selected.date} · {selected.max.slice(11,16)} мск</span></p>
          </section>
          <section id="birth-form" tabIndex={-1} className={s.form}>
            <p className={s.kicker}>{selected.date} · {selected.moon ? "Лунное" : "Солнечное"} затмение</p>
            <h2>Когда вы родились?</h2>
            <NatalForm eclipse values={values} errors={errors} busy={busy} failed={failed}
              prefillStoredDate={false} dateRef={dateRef} timeRef={timeRef} cityRef={cityRef}
              onStart={onStart}
              onSubmit={submit}
              onChange={patch => {
                run.current++;
                setBusy(false);
                setTwice(null);
                setFailed(false);
                setValues(old => ({ ...old, ...patch }));
                setErrors(old => ({
                  date: "date" in patch ? null : old.date,
                  time: "time" in patch || "unknownTime" in patch ? null : old.time,
                  city: "city" in patch || "cityText" in patch ? null : old.city,
                }));
              }}
              onCityBlur={() => {
                if (!values.city && values.cityText.trim()) setErrors(old => ({ ...old, city: ERROR_CITY_REQUIRED }));
              }}
            />
            {twice && <div tabIndex={-1} id="clock-choice">
              <p>{NOTICE_AMBIGUOUS}</p>
              {(["first","second"] as const).map(choice => <button className={s.text} key={choice} disabled={busy}
                onClick={() => void show(twice, choice, "personal")}>{choice === "first" ? "Первый раз" : "Второй раз"}</button>)}
            </div>}
          </section>
          <section className={s.faq} aria-label="О затмениях">
            {FAQ.map(([question, text]) => <details key={question}><summary>{question}</summary><p>{text}</p></details>)}
            <details><summary>Все даты и время затмений в 2027 году</summary>
              {EVENTS.map(item => <p key={item.id}><a href={"#" + item.id} onClick={() => select(item)}>{item.date}, {item.max.slice(11,16)} мск</a> · {item.kind}</p>)}
              <p>Указан мировой максимум каждого затмения. <a href="https://eclipse.gsfc.nasa.gov/OH/OH2027.html" target="_blank" rel="noopener noreferrer">Данные NASA ↗</a></p>
            </details>
          </section>
        </>
      ) : (
        <EclipseResult key={selected.id} event={selected} reading={reading} demo={example} signedIn={signedIn} enabled={enabled}
          free={free} excerpts={excerpts} passages={passages} book={view === "book"} topic={topic}
          select={event => { select(event); setTopic(undefined); }}
          back={back} open={book => { jump.current = "eclipse-main"; setView(book ? "book" : "result"); }} />
      )}
    </main>
  );
}
