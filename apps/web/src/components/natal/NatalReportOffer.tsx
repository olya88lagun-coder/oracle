"use client";

import { eventById, type EventId } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { bookQuestion } from "@/lib/natal-insights";
import { natalStep, orderSource } from "@/lib/natal-funnel";
import { NATAL_REPORT_REFUND_DAYS, type NatalSource } from "@oracle/core";
import { natalChapterOutline } from "@oracle/core/natal-report";
import type { NatalChart } from "@oracle/core/natal";
import Link from "next/link";
import { noteStep } from "./bookSteps";
import { useId, useRef, useState, type FormEvent } from "react";
import { checkoutParams, reachGoal, reachGoalThenNavigate } from "@/lib/analytics";
import { useCheckoutGoals } from "../useCheckoutGoals";
import { paidParams, rememberPaidLogin } from "@/lib/paid-funnel";
import { sessionStore } from "@/lib/matrix-save";
import { rememberBook, type SolarOrder } from "./bookReturn";
import { loginHref } from "@/lib/next-path";
import {
  OFFER_BUY,
  OFFER_EXAMPLE_LINK,
  OFFER_DATA_NOTE,
  OFFER_EMAIL_LABEL,
  OFFER_FREE_BUY,
  OFFER_FREE_NOTE,
  sunMoonAscSummary,
  OFFER_LOGIN_BUY,
  OFFER_NO_TIME,
  OFFER_AI_NOTE,
  OFFER_TERMS,
  OFFER_TITLE,
  offerRefundLine,
} from "@/lib/natal-copy";
import type { NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import { NATAL_PATH } from "@/lib/natal-paths";
import { OFFER_TOPIC_GROUP_LABEL, OFFER_TOPIC_QUESTION, PICKED_MARK, pickedNote } from "@/lib/natal-offer-topics";
import { BOOK_TOPICS, type BookSelection, type BookTopicId } from "./bookTopics";
import { chapterLabel, type NatalOfferState } from "@/lib/natal-report-offer";
import { EMAIL_ERROR, EMAIL_PATTERN, purchaseErrorCode, purchaseErrorMessage, reportPath } from "@/lib/report-offer";
import { natalPrice as PRICE } from "./NatalSales";
import { NatalBookCover, chapterArt } from "./NatalBookCover";
import styles from "./NatalSales.module.css";
import { useOfferViewGoal } from "../useOfferViewGoal";

// Блок продажи «Разбор натальной карты» под результатом: оглавление девяти глав с положениями человека и кнопка по состоянию.
// Данные рождения уходят на сервер только запросом покупки; портрет они не меняют
type Props = { solar?: SolarOrder & { chapter: number }; eclipse?: { id: EventId; chapter: number | null }; selection?: BookSelection; anchor?: string; state: Exclude<NatalOfferState, { kind: "hidden" }>; chart: NatalChart; input: NatalInput; choice: ZoneChoice | null; free?: boolean };

function birthBody(input: NatalInput, choice: ZoneChoice | null) {
  const { city } = input;
  return { birthDate: input.date, time: input.time, name: city.name, latitude: city.latitude, longitude: city.longitude, zone: city.zone, ...(choice ? { zoneChoice: choice } : {}) };
}

function BuyForm({ input, choice, free, inputId, source }: { source: NatalSource; input: NatalInput; choice: ZoneChoice | null; free: boolean; inputId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const checkout = useCheckoutGoals("natal", free, source);
  const emailRef = useRef<HTMLInputElement>(null);

  async function buy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = emailRef.current?.value.trim() ?? "";
    if (!free && !EMAIL_PATTERN.test(email)) {
      checkout.invalidEmail();
      setError(EMAIL_ERROR);
      emailRef.current?.focus();
      return;
    }
    if (!free) reachGoal("natal_offer_click", { ...paidParams("natal"), ...natalStep(source, "buy") });
    checkout.submit();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/purchases", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ product: "natal_report", source: orderSource(source, free), ...(free ? {} : { email }), birth: birthBody(input, choice) }),
      });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string; purchaseId?: string };
      if (body.ok && body.url) {
        if (free) return window.location.assign(body.url);
        return reachGoalThenNavigate("checkout_redirect", { ...checkoutParams("natal"), ...natalStep(source, "redirect") }, body.url, (url) => window.location.assign(url));
      }
      if (body.error === "already_paid" && body.purchaseId) return window.location.assign(reportPath(body.purchaseId));
      if (!free) reachGoal("checkout_error", { ...checkoutParams("natal", purchaseErrorCode(body.error)), ...natalStep(source, "error") });
      setError(purchaseErrorMessage(body.error));
    } catch {
      if (!free) reachGoal("checkout_error", { ...checkoutParams("natal", purchaseErrorCode(null)), ...natalStep(source, "error") });
      setError(purchaseErrorMessage(null));
    }
    setBusy(false);
  }

  return (
    <form className="stack natal-offer__form" onSubmit={buy} noValidate>
      {!free && (
        <div className="field">
          <label htmlFor={inputId}>{OFFER_EMAIL_LABEL}</label>
          <input ref={emailRef} onInput={checkout.start} id={inputId} className="input" type="email" autoComplete="email" inputMode="email" placeholder="name@example.ru" />
        </div>
      )}
      <button type="submit" className="button button--lavender" disabled={busy}>
        {free ? OFFER_FREE_BUY : <span className="button__label">{OFFER_BUY} — <span className="nowrap">{PRICE}</span></span>}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="muted">{free ? OFFER_FREE_NOTE : <>Чек придёт на указанную почту, а книга и PDF будут в «Моём портрете». Оплата через ЮKassa. Нажимая кнопку, вы принимаете <Link href="/oferta">оферту</Link>.</>}</p>
      <p className="muted">{OFFER_DATA_NOTE}</p>
    </form>
  );
}

export function NatalReportOffer({ eclipse, solar, selection, anchor, state, chart, input, choice, free = false }: Props) {
  const id = useId();
  const source = solar ? "solar" : eclipse ? "eclipse" : "natal";
  const headingRef = useOfferViewGoal("natal_offer_view", !free && state.kind !== "no_time", source);
  const outline = chart.timeKnown ? natalChapterOutline(chart) : [];
  const localSelection = useState<BookTopicId | null>(null);
  const [topic, setTopic] = selection ?? localSelection;
  const [storageError, setStorageError] = useState(false);
  const summary = sunMoonAscSummary(chart);
  const selectedId = BOOK_TOPICS.find(item => item.id === topic)?.chapter;
  const pickedNumber = outline.findIndex(chapter => chapter.id === selectedId) + 1;
  const suggested = topic === null && (solar?.chapter ?? eclipse?.chapter);
  const eventDate = eventById(eclipse?.id)?.date;
  return (
    <section id={anchor} tabIndex={-1} className={`natal-offer card card--accent ${styles.offer}`} aria-labelledby={`${id}-title`}>
      <h3 ref={headingRef} id={`${id}-title`} className="natal-offer__title">
        {OFFER_TITLE}{!free && <> — <span className="nowrap">{PRICE}</span></>}
      </h3>
      {state.kind !== "no_time" && (
        <div className="lead">
          {eventDate || solar ? (
            <>
              <p className={styles.label}>{solar ? "Соляр · " + solar.year : "Затмение · " + eventDate}</p>
              <p className={styles.pair}>{input.date.split("-").reverse().join(".")} · {input.time} · {input.city.name}</p>
              <p>Проверьте данные рождения. В книге будут все девять глав, дневник на неделю и PDF.</p>
            </>
          ) : (
          <>
          <div className={styles.orderIntro}>
            <NatalBookCover chart={chart} compact />
            <div>
              <p className={styles.label}>9 глав · PDF · Дневник на неделю</p>
              <p className={styles.pair}>{summary.sun} · {summary.moon}</p>
              <p>{input.date.split("-").reverse().join(".")} · {input.time} · {input.city.name}</p>
            </div>
          </div>
          <p>
            <strong className={styles.bookQuestion}>{bookQuestion(chart)}</strong>
            В первой главе сопоставим ваши чувства с тем, как вас видят другие. В конце — практика на семь дней.
          </p>
          </>
          )}
          {state.kind === "guest" && <p className={styles.notice}>Вход через VK не списывает деньги. После входа вы сможете проверить данные и перейти к оплате. Данные карты временно останутся в этой вкладке, а портрет не изменится.</p>}
          {storageError && <p role="alert">Не удалось запомнить карту. <a href={loginHref(NATAL_PATH)}>Войдите</a> и повторите расчёт перед покупкой.</p>}
        </div>
      )}
      {state.kind !== "no_time" && (
        <p>
          <Link target="_blank" rel="noopener" onClick={() => noteStep(`${source}_example`, free)} className="text-link natal-offer__example" href={`${NATAL_PATH}/primer`}>
            {OFFER_EXAMPLE_LINK} ↗
          </Link>
        </p>
      )}
      {state.kind === "no_time" && <p className="natal-offer__note">{OFFER_NO_TIME}</p>}
      {state.kind === "guest" && (
        <a className="button button--lavender natal-offer__cta" href={loginHref(NATAL_PATH) + "&book=natal"} onClick={(event) => {
          if (!rememberBook(sessionStore(), { input, choice, topic, solar, eclipseId: eclipse?.id })) {
            event.preventDefault();
            if (!free) reachGoal("paid_date_error", paidParams("natal"));
            setStorageError(true);
            return;
          }
          if (free) return;
          reachGoal("natal_offer_click", { ...paidParams("natal"), ...natalStep(source, "login") });
          reachGoal("vk_login_start", { ...paidParams("natal"), source });
          rememberPaidLogin("natal");
        }}>
          <span className="button__label">{OFFER_LOGIN_BUY} — <span className="nowrap">{PRICE}</span></span>
        </a>
      )}
      {state.kind === "buy" && <BuyForm source={source} input={input} choice={choice} free={free} inputId={`${id}-email`} />}
      {/* Одним абзацем: в сетке карточки `.natal-offer > .muted` занимает одну область, второй такой абзац лёг бы поверх */}
      {(!free || state.kind !== "no_time") && (
        <p className="muted">{!free && OFFER_TERMS}{state.kind !== "no_time" && <> {OFFER_AI_NOTE}</>}</p>
      )}
      {state.kind !== "no_time" && !free && <p className="muted natal-offer__refund">{offerRefundLine(NATAL_REPORT_REFUND_DAYS)}</p>}
      {outline.length > 0 && state.kind !== "no_time" && (
        <div className="natal-offer__topics" role="group" aria-label={OFFER_TOPIC_GROUP_LABEL}>
          <p className="natal-offer__question">{OFFER_TOPIC_QUESTION}</p>
          <div className="natal-offer__topic-buttons">
            {BOOK_TOPICS.map((item) => (
              <button key={item.id} type="button" className="natal-offer__topic" aria-pressed={topic === item.id} onClick={() => setTopic(topic === item.id ? null : item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <p className="muted natal-offer__picked-note" aria-live="polite">
            {pickedNumber ? pickedNote(pickedNumber, outline[pickedNumber - 1]!.title) : ""}
          </p>
        </div>
      )}
      {outline.length > 0 && (
        <ol id={(eclipse || solar) && anchor ? `${anchor}-chapters` : undefined} className="natal-offer__chapters report-toc">
          {outline.map((chapter, index) => (
            <li key={chapter.id} className={pickedNumber === index + 1 || suggested === index + 1 ? "natal-offer__chapter natal-offer__chapter--picked" : "natal-offer__chapter"}>
              <span aria-hidden="true" className={styles.seal} style={{ backgroundImage: `url("${chapterArt(chapter.id, chapter)}")` }} />
              <span className="report-toc__number" aria-hidden="true">
                {index + 1}
              </span>
              <span className="report-toc__title">
                {chapter.title}
                {suggested === index + 1 && <span className="natal-offer__picked-mark"> · {solar ? "К теме соляра" : "К теме затмения"}</span>}
                {pickedNumber === index + 1 && <span className="natal-offer__picked-mark"> · {PICKED_MARK}</span>}
              </span>
              <span className="report-toc__arcana">{chapterLabel(chapter)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
