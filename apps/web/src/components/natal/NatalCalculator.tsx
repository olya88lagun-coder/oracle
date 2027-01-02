"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { noteStep, useStart } from "@/components/natal/bookSteps";
import { natalStep } from "@/lib/natal-funnel";
import { reachGoal } from "@/lib/analytics";
import { takeHomeHandoff } from "@/components/observatory-handoff";
import { paidParams } from "@/lib/paid-funnel";
import { sessionStore, type SaveStatus } from "@/lib/matrix-save";
import { ERROR_CITY_REQUIRED, NOTICE_AMBIGUOUS } from "@/lib/natal-copy";
import { planCalculation } from "@/lib/natal-calc";
import type { QuickVariant } from "@/lib/natal-quick-pages";
import { validateAll, validateNatalInput, type NatalField, type NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import {
  natalSaveState,
  replacesOtherBirth,
  savedFromInput,
  savedProfileToInput,
  takeNatalSaveIntent,
  toBirthPlacePayload,
  type SavedBirth,
} from "@/lib/natal-save";
import { EMPTY_FORM_VALUES, NO_FORM_ERRORS, NatalForm, type NatalFormErrors, type NatalFormValues } from "./NatalForm";
import { NatalOutcome, type Outcome } from "./NatalOutcome";
import { natalOfferState } from "@/lib/natal-report-offer";
import { BelowWheel } from "./NatalWheelExplorer";
import { NatalInvitation, NatalShowcase } from "./NatalSales";
import { bookDestination, takeBook } from "./bookReturn";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import type { BookTopicId } from "@/components/natal/bookTopics";
import { NatalReportOffer } from "./NatalReportOffer";
import { SaveToPortrait } from "./SaveToPortrait";

// Калькулятор натальной карты: форма, плашки и результат. Всё считается в браузере; на сервер уходит только поиск города (GET /api/cities)
// и, по нажатию «Сохранить в портрет», запрос POST /api/profile/birth-place (после входа).
// Дата, время и выбранный город живут в состоянии компонента — ни в адресе, ни в localStorage их нет. Исключение: «Войти и сохранить»
// кладёт введённое в sessionStorage этой вкладки на время входа и стирает запись при чтении (lib/natal-save.ts).
// Ядро расчёта (~47 КБ gzip) подгружается отдельным куском после нажатия «Рассчитать карту».

const prefersReducedMotion = (): boolean => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Какие поля формы затрагивает изменение: у них снимается показанная ошибка
function touchedFields(patch: Partial<NatalFormValues>): NatalField[] {
  const fields: NatalField[] = [];
  if ("date" in patch) fields.push("date");
  if ("time" in patch || "unknownTime" in patch) fields.push("time");
  if ("cityText" in patch || "city" in patch) fields.push("city");
  return fields;
}

// signedIn — человек вошёл; savedProfile — что уже лежит в портрете (дата, время, место) или null
// offerEnabled — продаётся ли платный разбор (флаг и шлюз на сервере); ownerFree — владелица: разбор для неё бесплатный
// answer — страница быстрого расчёта («асцендент», «лунный знак»): над картой показывается ответ
type Props = { excerpts?: string[]; preview?: ReactNode; signedIn?: boolean; savedProfile?: SavedBirth | null; offerEnabled?: boolean; ownerFree?: boolean; answer?: QuickVariant };

function valuesFromInput(input: NatalInput): NatalFormValues {
  return { date: input.date, time: input.time ?? "", unknownTime: input.time === null, cityText: input.city.name, city: input.city };
}

export function NatalCalculator({ signedIn = false, savedProfile = null, offerEnabled = false, ownerFree = false, excerpts, preview, answer }: Props) {
  const [values, setValues] = useState<NatalFormValues>(EMPTY_FORM_VALUES);
  const [saved, setSaved] = useState<SavedBirth | null>(savedProfile);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const savingRef = useRef(false); // защита от двойного клика: второй запрос попал бы под лимит и показал бы ложную ошибку
  const initRan = useRef(false); // начальная подстановка выполняется один раз (в разработке эффекты запускаются дважды)
  const [errors, setErrors] = useState<NatalFormErrors>(NO_FORM_ERRORS);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Куда вести фокус после расчёта: на обёртку с результатом и плашками или, если нужен выбор времени, на группу выбора
  const [reveal, setReveal] = useState<{ target: "outcome" | "choice"; count: number }>({ target: "outcome", count: 0 });
  const titleId = `${useId()}-result-title`;
  const run = useRef(0); // номер расчёта: ответ устаревшего расчёта отбрасывается
  const onStart = useStart("natal", ownerFree);
  const resume = useRef(false);
  const selection = useState<BookTopicId | null>(null);
  const [, setTopic] = selection;
  const offerId = `${useId()}-offer`;
  const dateRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const outcomeRef = useRef<HTMLDivElement>(null);
  const choiceRef = useRef<HTMLDivElement>(null);

  // После расчёта переносим фокус и прокрутку: плашки над результатом не должны остаться выше экрана
  useEffect(() => {
    if (reveal.count === 0) return;
    const target = reveal.target === "choice" ? choiceRef.current : outcomeRef.current;
    target?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    target?.focus({ preventScroll: true });
  }, [reveal]);

  useEffect(() => {
    if (!resume.current || !outcome?.chart) return;
    resume.current = false;
    noteStep("natal_restored", ownerFree);
    const card = document.getElementById(offerId);
    card?.scrollIntoView({ block: "start" });
    card?.focus({ preventScroll: true });
  }, [outcome, offerId, ownerFree]);

  const discardOutcome = useCallback(() => {
    resume.current = false;
    setTopic(null);
    run.current += 1; // расчёт, который ещё идёт, больше не нужен
    setBusy(false);
    setFailed(false);
    setOutcome(null);
    if (!savingRef.current) setSaveStatus("idle"); // прежняя ошибка сохранения относилась к прежним данным
  }, [setTopic]);

  const change = useCallback(
    (patch: Partial<NatalFormValues>) => {
      discardOutcome(); // любое изменение поля убирает результат: он относился к прежним данным
      setValues((current) => ({ ...current, ...patch }));
      const touched = touchedFields(patch);
      setErrors((current) => (touched.some((field) => current[field] !== null) ? { ...current, ...Object.fromEntries(touched.map((field) => [field, null])) } : current));
    },
    [discardOutcome],
  );

  // quiet: расчёт не по просьбе человека (данные из портрета или после входа) — фокус и прокрутку не трогаем
  async function calculate(input: NatalInput, choice: ZoneChoice | null, quiet = false) {
    const mine = ++run.current;
    setBusy(true);
    setFailed(false);
    try {
      // Ядро расчёта и сборка момента рождения грузятся только здесь, по нажатию кнопки
      const [{ computeNatalChart }, { buildBirthMoment }] = await Promise.all([import("@oracle/core/natal"), import("@/lib/natal-moment")]);
      if (mine !== run.current) return;
      const planned = planCalculation(input, choice, { buildBirthMoment, computeNatalChart });
      if (planned.kind === "needs-choice") {
        setOutcome({ input, chart: null, clock: "ambiguous", correctedTime: null, choice: null });
        if (!quiet) setReveal((current) => ({ target: "choice", count: current.count + 1 }));
        return;
      }
      setOutcome({ input, chart: planned.chart, clock: planned.clock, correctedTime: planned.correctedTime, choice });
      if (!quiet) {
        // В цели только продукт, цена и источник: ни даты, ни времени, ни города. Подстановка из портрета и после входа не считается
        if (offerEnabled) noteStep(planned.chart.timeKnown ? "natal_eligible" : "natal_without_time", ownerFree);
        if (!ownerFree) reachGoal("natal_calculated", { ...paidParams("natal"), ...natalStep("natal", "calculated") });
        setReveal((current) => ({ target: "outcome", count: current.count + 1 }));
      }
    } catch {
      // Данные рождения в сообщение не попадают и нигде не пишутся
      if (mine === run.current) {
        setOutcome(null);
        setFailed(true);
      }
    } finally {
      if (mine === run.current) setBusy(false);
    }
  }

  // true — данные в портрете. Тело запроса — шесть полей; ни в ответ, ни в сообщения об ошибках они не попадают
  const save = useCallback(async (input: NatalInput): Promise<boolean> => {
    if (savingRef.current) return false;
    savingRef.current = true;
    setSaveStatus("saving");
    try {
      const response = await fetch("/api/profile/birth-place", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(toBirthPlacePayload(input)),
      });
      if (!response.ok) {
        setSaveStatus("error");
        return false;
      }
      setSaved(savedFromInput(input));
      setSaveStatus("idle");
      return true;
    } catch {
      setSaveStatus("error");
      return false;
    } finally {
      savingRef.current = false;
    }
  }, []);

  // Подстановка при загрузке (в эффекте, чтобы разметка совпала с серверной): данные после «Войти и сохранить» или то, что лежит в портрете.
  // Запись о намерении читается и стирается всегда, а используется только у вошедшего. Ни фокус, ни прокрутка не двигаются: человек этого не просил
  useEffect(() => {
    if (initRan.current) return;
    initRan.current = true;
    const fromHome = takeHomeHandoff("natal");
    if (fromHome && typeof fromHome.date === "string" && typeof fromHome.time === "string" && typeof fromHome.unknownTime === "boolean" && fromHome.city && typeof fromHome.city.name === "string") {
      const checked = validateNatalInput(fromHome, new Date());
      if (checked.ok) {
        setValues(valuesFromInput(checked.value));
        void calculate(checked.value, null);
        return;
      }
    }
    const storage = sessionStore();
    const pending = takeNatalSaveIntent(storage);
    const destination = !pending && signedIn && offerEnabled && bookDestination(storage);
    if (destination) {
      window.location.replace(destination === "solar" ? SOLAR_PATH : ECLIPSE_PATH);
      return;
    }
    const book = takeBook(storage);
    if (!pending && signedIn && offerEnabled && book) {
      resume.current = true;
      setTopic(book.topic);
      setValues(valuesFromInput(book.input));
      void calculate(book.input, book.choice, true);
      return;
    }
    if (signedIn && pending) {
      setValues(valuesFromInput(pending));
      void calculate(pending, null, true);
      void save(pending);
      return;
    }
    if (savedProfile?.place) {
      const input = savedProfileToInput({ ...savedProfile, place: savedProfile.place });
      setValues(valuesFromInput(input));
      void calculate(input, null, true);
    } else if (savedProfile) {
      // В портрете только дата (из матрицы): подставляем её, портрет главнее браузера
      setValues((current) => ({ ...current, date: savedProfile.date }));
    }
    // Только один раз, после загрузки страницы
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit() {
    if (busy) return;
    const raw = { date: values.date, time: values.time, unknownTime: values.unknownTime, city: values.city };
    const now = new Date();
    const checked = validateNatalInput(raw, now);
    if (!checked.ok) {
      noteStep("natal_invalid", ownerFree);
      setErrors(validateAll(raw, now)); // сразу все ошибки, фокус — на первом неверном поле
      ({ date: dateRef, time: timeRef, city: cityRef })[checked.field].current?.focus();
      return;
    }
    setErrors(NO_FORM_ERRORS);
    discardOutcome();
    void calculate(checked.value, null);
  }

  // Блок продажи платного разбора: только когда карта построена и продажа включена
  function offerBlock(current: Outcome) {
    if (!current.chart) return undefined;
    const state = natalOfferState({ enabled: offerEnabled, signedIn, timeKnown: current.chart.timeKnown });
    if (state.kind === "hidden") return undefined;
    return <NatalReportOffer onEdit={recalculate} selection={selection} anchor={offerId} state={state} chart={current.chart} input={current.input} choice={current.choice} free={ownerFree} />;
  }

  function recalculate() {
    discardOutcome();
    dateRef.current?.focus();
  }

  // Ушли из поля города, напечатав название и не выбрав город из списка
  function cityBlurred() {
    if (values.city === null && values.cityText.trim() !== "") setErrors((current) => ({ ...current, city: ERROR_CITY_REQUIRED }));
  }

  return (
    <>
      <NatalForm
        values={values}
        errors={errors}
        busy={busy}
        failed={failed}
        note={outcome && !outcome.chart ? NOTICE_AMBIGUOUS : ""}
        onChange={change}
        onStart={onStart}
        onSubmit={submit}
        onCityBlur={cityBlurred}
        dateRef={dateRef}
        timeRef={timeRef}
        cityRef={cityRef}
        showBookInfo={Boolean(offerEnabled && preview)}
        prefillStoredDate={savedProfile === null}
      />
      {offerEnabled && preview && !outcome && (
        <NatalShowcase free={ownerFree}>
          {preview}
        </NatalShowcase>
      )}
      {outcome && (
        <BelowWheel.Provider value={offerEnabled && outcome.chart ? (
          <NatalInvitation selection={selection} excerpts={excerpts} chart={outcome.chart} free={ownerFree} anchor={offerId} />
        ) : null}>
          <NatalOutcome
            outcome={outcome}
            titleId={titleId}
            outcomeRef={outcomeRef}
            choiceRef={choiceRef}
            onChoose={(choice) => void calculate(outcome.input, choice)}
            onRecalculate={recalculate}
            offer={offerBlock(outcome)}
            onOfferShortcut={() => noteStep("natal_order_intent", ownerFree)}
            answer={answer}
            saveAction={
              <SaveToPortrait
                state={natalSaveState({ signedIn, saved, input: outcome.input, status: saveStatus })}
                input={outcome.input}
                replacesOther={replacesOtherBirth(saved, outcome.input)}
                onSave={() => void save(outcome.input)}
              />
            }
          />
        </BelowWheel.Provider>
      )}
    </>
  );
}
