"use client";

import { useEffect, useRef, useState } from "react";
import type { City } from "@oracle/geo";
import { takeSolarDate } from "@/components/year-arcana/solarTransfer";
import { CityField } from "@/components/natal/CityField";
import { bookDestination, takeBook } from "@/components/natal/bookReturn";
import { noteStep, useStart } from "@/components/natal/bookSteps";
import { natalStep } from "@/lib/natal-funnel";
import { reachGoal } from "@/lib/analytics";
import { paidParams } from "@/lib/paid-funnel";
import { sessionStore } from "@/lib/matrix-save";
import { ERROR_CITY_REQUIRED, NOTICE_AMBIGUOUS } from "@/lib/natal-copy";
import { validateAll, validateNatalInput, type NatalInput } from "@/lib/natal-input";
import { savedProfileToInput, type SavedBirth } from "@/lib/natal-save";
import type { ZoneChoice } from "@/lib/natal-moment";
import type { BookTopicId } from "@/components/natal/bookTopics";
import { questions } from "./content";
import { SolarResult, type Reading } from "./SolarResult";
import s from "./solar.module.css";

type Props = {
  currentYear: number;
  signedIn: boolean;
  enabled: boolean;
  free: boolean;
  saved: SavedBirth | null;
  excerpts: string[];
  passages?: string[];
};
type Request = {
  input: NatalInput;
  place: City;
  year: number;
  demo: boolean;
  choice?: ZoneChoice;
  resume?: boolean;
  topic?: BookTopicId | null;
};

const example = savedProfileToInput({
  date: "1990-03-07", time: "12:25",
  place: { name: "Москва", latitude: 55.7558, longitude: 37.6173, zone: "Europe/Moscow" },
});
const empty = { date: "", time: "", city: null as City | null, name: "", away: false, place: null as City | null, where: "" };
const clean = { date: null, time: null, city: null, place: null, year: null } as Record<"date" | "time" | "city" | "place" | "year", string | null>;

function fields(input: NatalInput, place?: City) {
  const { date, time, city } = input;
  const away = Boolean(place && (place.name !== city.name || place.longitude !== city.longitude || place.latitude !== city.latitude));
  return { ...empty, date, time: time ?? "", city, name: city.name, away, place: place ?? null, where: place?.name ?? "" };
}

function focus(id: string) {
  const node = document.getElementById(id);
  node?.focus({ preventScroll: true });
  node?.scrollIntoView({ block: "start" });
}

function Year({ year, years, select }: { year: number; years: number[]; select: (year: number) => void }) {
  return <div className={s.timeline} role="group" aria-label="Год соляра">
    <button type="button" disabled={!years.includes(year - 1)} onClick={() => select(year - 1)} aria-label={`Выбрать ${year - 1} год`}>‹ {year - 1}</button>
    <label><span aria-live="polite">{year}</span>
      <select aria-label="Выбрать год соляра" value={year} onChange={e => select(Number(e.target.value))}>
        {years.map(item => <option key={item} value={item}>{item}</option>)}
      </select>
    </label>
    <button type="button" disabled={!years.includes(year + 1)} onClick={() => select(year + 1)} aria-label={`Выбрать ${year + 1} год`}>{year + 1} ›</button>
  </div>;
}

export function SolarExperience({ currentYear, signedIn, saved, enabled, free, excerpts, passages }: Props) {
  const [year, setYear] = useState(currentYear);
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState(clean);
  const [twice, setTwice] = useState<Request | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [reading, setReading] = useState<Reading | null>(null);
  const [book, setBook] = useState(false);
  const start = useRef(false);
  const fromArcana = useRef(false);
  const onStart = useStart("solar", free);
  const run = useRef(0);
  const jump = useRef("");
  const birthCity = useRef<HTMLInputElement>(null);
  const solarCity = useRef<HTMLInputElement>(null);
  const years = Array.from({ length: 6 }, (_, i) => currentYear - 2 + i);

  useEffect(() => {
    if (jump.current) {
      focus(jump.current);
      jump.current = "";
    }
  }, [reading, book, twice, failure, errors]);

  useEffect(() => {
    if (start.current) return;
    start.current = true;
    const date = takeSolarDate();
    const store = sessionStore();
    if (signedIn && enabled && bookDestination(store) === "solar") {
      const intent = takeBook(store);
      if (intent?.solar && years.includes(intent.solar.year)) {
        const { place, year } = intent.solar;
        setValues(fields(intent.input, place));
        setYear(year);
        void show({ input: intent.input, place, year, choice: intent.choice ?? undefined, topic: intent.topic, demo: false, resume: true });
        return;
      }
    }
    if (date) {
      fromArcana.current = true;
      noteStep("arcana_solar_arrival", free);
      if (saved?.date !== date) {
        setValues({ ...empty, date });
        return;
      }
    }
    if (saved?.place) setValues(fields(savedProfileToInput({ ...saved, place: saved.place })));
    else if (saved) setValues({ ...empty, date: saved.date });
  }, []);

  function change(patch: Partial<typeof empty>) {
    ++run.current;
    setBusy(false);
    setTwice(null);
    setFailure("");
    setErrors(clean);
    setValues(old => ({ ...old, ...patch }));
  }

  async function show(request: Request) {
    const token = ++run.current;
    setBusy(true);
    setFailure("");
    try {
      const { calculateSolarReturn } = await import("./solar-return");
      if (token !== run.current) return;
      const { input, year, place, choice, demo, resume } = request;
      const result = calculateSolarReturn(input, year, place, choice);
      if (result.kind === "ambiguous") {
        jump.current = "solar-choice";
        setTwice(request);
        return;
      }
      setTwice(null);
      if (result.kind !== "ok") {
        const yearError = result.kind === "invalid-year";
        setErrors({
          ...clean,
          year: yearError ? "Выберите год после года рождения." : null,
          time: yearError ? null : result.kind === "gap"
            ? "В этот день часы перевели вперёд. Такого местного времени не было. Проверьте время рождения."
            : "Для расчёта нужно время рождения.",
        });
        jump.current = yearError ? "solar-year" : "solar-time";
        return;
      }
      const order = Boolean(resume && result.bookChapter && enabled);
      jump.current = order ? "solar-order" : "solar-main";
      setBook(order);
      setYear(year);
      setReading({ ...request, result });
      if (order) noteStep("solar_restored", free);
      if (!demo && !resume && !free) {
        if (!reading) {
          reachGoal("natal_calculated", { ...paidParams("natal"), ...natalStep("solar", "calculated") });
          if (fromArcana.current) noteStep("arcana_solar_result");
        }
        if (enabled && (!reading || Boolean(reading.result.bookChapter) !== Boolean(result.bookChapter))) {
          noteStep(result.bookChapter ? "solar_eligible" : "solar_boundary");
        }
      }
    } catch {
      if (token === run.current) setFailure("Не удалось рассчитать соляр. Проверьте данные и попробуйте ещё раз.");
    } finally {
      if (token === run.current) setBusy(false);
    }
  }

  function submit() {
    if (busy) return;
    const now = new Date();
    const raw = { ...values, unknownTime: false };
    const valid = validateNatalInput(raw, now);
    const place = values.away ? values.place : values.city;
    if (!valid.ok || !place || year <= Number(values.date.slice(0, 4))) {
      noteStep("solar_invalid", free);
      const issues = {
        ...clean, ...validateAll(raw, now),
        place: values.away && !place ? ERROR_CITY_REQUIRED : null,
        year: valid.ok && year <= Number(values.date.slice(0, 4)) ? "Выберите год после года рождения." : null,
      };
      setErrors(issues);
      if (issues.date || issues.time) focus(issues.date ? "solar-date" : "solar-time");
      else if (issues.city || issues.place) (issues.city ? birthCity : solarCity).current?.focus();
      else focus("solar-year");
      return;
    }
    setErrors(clean);
    void show({ input: valid.value, place, year, demo: false });
  }

  function back(edit: boolean) {
    change({});
    jump.current = edit ? "solar-form" : "solar-main";
    setReading(null);
    setBook(false);
  }

  const select = (next: number) => {
    change({});
    if (reading) void show({ ...reading, year: next, topic: undefined, resume: false });
    else setYear(next);
  };
  const selector = <Year year={year} years={reading ? years.filter(y => y > Number(reading.input.date.slice(0, 4))) : years} select={select} />;
  const demo = () => void show({ input: example, place: example.city, year, demo: true });

  return <main className={s.root} id="solar-main" tabIndex={-1}>
    {failure && <p role="alert" className={s.warn}>{failure}</p>}
    {reading ? (
      <SolarResult key={reading.year} reading={reading} selector={selector} back={back} book={book}
        open={next => { jump.current = next ? "solar-main" : "solar-bridge"; setBook(next); }}
        enabled={enabled} signedIn={signedIn} free={free} excerpts={excerpts} passages={passages} />
    ) : <>
      <section className={s.hero}>
        <div className={s.land} aria-hidden="true"><i /><b /></div>
        <a href="/natalnaya-karta" className={s.brow}>Натальная карта</a>
        <h1>Соляр <em>на год</em></h1>
        <p>Раз в год Солнце возвращается в ту точку, где было при вашем рождении. Узнайте, когда начнётся ваш солнечный год и какая тема выделится в его карте.</p>
        <div id="solar-year" tabIndex={-1} className={s.band}>
          {selector}
          <span>От дня рождения в {year} году до следующего</span>
          {errors.year && <p role="alert">{errors.year}</p>}
        </div>
      </section>

      <form noValidate autoComplete="off" className={s.form} id="solar-form" tabIndex={-1}
        onInputCapture={onStart} onSubmitCapture={onStart}
        onSubmit={e => { e.preventDefault(); submit(); }}>
        <div className={s.formTop}>
          <p className={s.brow}>Бесплатный расчёт</p>
          <button type="button" onClick={demo} disabled={busy} className={s.link}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M1 12Q12 -3 23 12Q12 27 1 12Z"/><circle cx="12" cy="12" r="3.5"/></svg>
            <span>Посмотреть </span>пример
          </button>
          <h2>Когда вы родились?</h2>
        </div>
        <div className={s.fields}>
          {(["date", "time"] as const).map(key => (
            <div className="natal-field" key={key}>
              <label htmlFor={"solar-" + key}>{key === "date" ? "Дата рождения" : "Время рождения"}</label>
              <input id={"solar-" + key} type={key} min={key === "date" ? "1900-01-01" : undefined} value={values[key]}
                aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? "err-" + key : undefined}
                onChange={e => change({ [key]: e.target.value })} />
              {errors[key] && <p role="alert" id={"err-" + key}>{errors[key]}</p>}
            </div>
          ))}
          <CityField value={values.name} selected={values.city} inputRef={birthCity} error={errors.city}
            copy={{ label: "Город рождения", hint: "Выберите город из подсказок" }}
            onTextChange={name => change({ name, city: null })} onSelect={city => change({ city, name: city.name })} />
        </div>
        <label className={s.check}>
          <input type="checkbox" checked={values.away} onChange={e => change({ away: e.target.checked })} />
          В момент соляра я в другом городе
        </label>
        {values.away && <CityField value={values.where} selected={values.place} inputRef={solarCity} error={errors.place}
          copy={{ label: "Город встречи соляра", hint: "Где вы будете в момент возвращения Солнца?" }}
          onTextChange={where => change({ where, place: null })} onSelect={place => change({ place, where: place.name })} />}
        {twice && <div id="solar-choice" tabIndex={-1} className={s.warn}>
          <p>{NOTICE_AMBIGUOUS}</p>
          {(["first", "second"] as const).map(choice => <button key={choice} type="button" disabled={busy}
            className={s.link} onClick={() => void show({ ...twice, choice })}>{choice === "first" ? "Первый раз" : "Второй раз"}</button>)}
        </div>}
        <div className={s.actions}>
          <button className={s.gold} type="submit" disabled={busy}>{busy ? "Рассчитываем…" : `Рассчитать соляр на ${year} год →`}</button>
          <button type="button" className={s.link} onClick={() => change(empty)}>Очистить</button>
        </div>
        <details className={s.timeHelp}><summary>Не знаю времени рождения</summary>
          <p>Даже несколько минут могут изменить дом Солнца. Попробуйте уточнить время у близких или в записи о рождении.</p>
          <button type="button" className={s.link} onClick={demo} disabled={busy}>Посмотреть пример →</button>
        </details>
        <p className={s.caption}>Расчёт выполняется в браузере. Для поиска города отправляем только введённое название.</p>
      </form>
      <section className={s.faq}>
        <h2>О соляре</h2>
        {questions(enabled).map(([question, text]) =>
          <details key={question}><summary>{question}</summary><p>{text}</p></details>)}
        <a href="/natalnaya-karta/zatmeniya-2027" className={s.link}>Затмения 2027 в вашей натальной карте →</a>
      </section>
    </>}
    <p className={s.footer}>Астрологические трактовки символичны и не предсказывают события. <a href="/metodika">Методика</a></p>
  </main>;
}
