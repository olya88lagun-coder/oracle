"use client";

import { THREAD_REPORT_PRICE_KOPECKS } from "@oracle/core";
import { YEAR_NAMES } from "@/lib/life-thread-curve";
import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { checkoutParams, reachGoal, reachGoalThenNavigate } from "@/lib/analytics";
import { useCheckoutGoals } from "../useCheckoutGoals";
import { paidParams, rememberPaidLogin } from "@/lib/paid-funnel";
import { THREAD_PATH, THREAD_PRIMER_PATH } from "@/lib/life-thread";
import { REFUND_DAYS } from "@/lib/legal";
import { sessionStore } from "@/lib/matrix-save";
import { loginHref } from "@/lib/next-path";
import { EMAIL_ERROR, EMAIL_PATTERN, purchaseErrorCode, purchaseErrorMessage, reportPath } from "@/lib/report-offer";
import {
  THREAD_OFFER_BUY,
  THREAD_OFFER_CHAPTERS,
  THREAD_OFFER_DATA_NOTE,
  THREAD_OFFER_EMAIL_LABEL,
  THREAD_OFFER_EXAMPLE,
  THREAD_OFFER_FREE_BUY,
  THREAD_OFFER_FREE_NOTE,
  THREAD_OFFER_LEAD,
  THREAD_OFFER_LOGIN_BUY,
  THREAD_OFFER_TERMS,
  THREAD_OFFER_TEXT_NOTE,
  THREAD_OFFER_TITLE,
  threadOfferRefundLine,
} from "@/lib/thread-copy";
import { rememberThreadExample, markThreadIntent, threadPurchaseBody } from "@/lib/thread-offer";
import { useOfferViewGoal } from "../useOfferViewGoal";

// Блок продажи «Разбора нити» после краткого результата. Дата рождения уходит на сервер только запросом покупки
type Props = { year?: number; currentValue?: number; iso: string; signedIn: boolean; owner: boolean };

const PRICE = `${THREAD_REPORT_PRICE_KOPECKS / 100} ₽`;

function BuyForm({ iso, free, inputId }: { iso: string; free: boolean; inputId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const checkout = useCheckoutGoals("thread", free);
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
    if (!free) reachGoal("thread_offer_click", paidParams("thread"));
    checkout.submit();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/purchases", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(threadPurchaseBody({ iso, email, free })) });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string; purchaseId?: string };
      if (body.ok && body.url) {
        if (free) return window.location.assign(body.url);
        return reachGoalThenNavigate("checkout_redirect", checkoutParams("thread"), body.url, (url) => window.location.assign(url));
      }
      if (body.error === "already_paid" && body.purchaseId) return window.location.assign(reportPath(body.purchaseId));
      if (!free) reachGoal("checkout_error", checkoutParams("thread", purchaseErrorCode(body.error)));
      setError(purchaseErrorMessage(body.error));
    } catch {
      if (!free) reachGoal("checkout_error", checkoutParams("thread", purchaseErrorCode(null)));
      setError(purchaseErrorMessage(null));
    }
    setBusy(false);
  }

  return (
    <form className="stack thread-offer__form" onSubmit={buy} noValidate>
      {!free && (
        <div className="field">
          <label htmlFor={inputId}>{THREAD_OFFER_EMAIL_LABEL}</label>
          <input ref={emailRef} onInput={checkout.start} id={inputId} className="input" type="email" autoComplete="email" inputMode="email" placeholder="name@example.ru" />
        </div>
      )}
      <button type="submit" className="button button--lavender" disabled={busy}>
        {free ? THREAD_OFFER_FREE_BUY : <span className="button__label">{THREAD_OFFER_BUY} — <span className="nowrap">{PRICE}</span></span>}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="muted">{free ? THREAD_OFFER_FREE_NOTE : <>Чек придёт на указанную почту, а книга и PDF будут в «Моём портрете». Оплата через ЮKassa. Нажимая кнопку, вы принимаете <Link href="/oferta">оферту</Link>.</>}</p>
    </form>
  );
}

function ThreadCover({ iso, value }: { iso: string; value?: number }) {
  return (
    <div className="thread-cover">
      <span>Моя нить</span>
      <svg viewBox="0 0 220 138" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="110" cy="69" r="59" opacity=".5" strokeDasharray="1 4" />
        <circle cx="110" cy="69" r="48" opacity=".65" />
        {Array.from({ length: 12 }, (_, i) => (
          <ellipse key={i} cx="110" cy="69" rx="22" ry="45" opacity=".4" transform={`rotate(${i * 15} 110 69)`} />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx="110" cy="15" r={i + 1 === value ? 4 : 1.3}
            fill="currentColor" transform={`rotate(${i * 40} 110 69)`} />
        ))}
        <path d="M0 100 C48 100 45 28 110 69 S174 105 220 38" strokeWidth="1.6" />
        <circle cx="110" cy="69" r="20" fill="var(--surface)" />
        <path d="M110 53 Q111 68 123 69 Q111 70 110 85 Q109 70 97 69 Q109 68 110 53" fill="currentColor" />
      </svg>
      <time dateTime={iso}>{iso.split("-").reverse().join(".")}</time>
    </div>
  );
}

const symbols = [
  "M16 4a12 12 0 1 0 12 12A10 10 0 0 1 16 4Z",
  "M4 24 12 16 17 21 28 8 M19 8H28V17",
  "M6 12a11 11 0 1 1 1 11 M6 5v8h8 M16 10v7l5 3",
  "M16 3 29 16 16 29 3 16Z M16 3v26 M3 16h26",
  "M2 16Q9 0 16 16T30 16 M2 21Q9 5 16 21T30 21",
  "M16 2Q17 15 29 16Q17 17 16 30Q15 17 3 16Q15 15 16 2Z",
];

export function ThreadReportOffer({ iso, signedIn, owner, year, currentValue }: Props) {
  const id = useId();
  // У владелицы цели Метрики не считаются (как у натальной)
  const headingRef = useOfferViewGoal("thread_offer_view", !owner);
  return (
    <section id="thread-offer" tabIndex={-1} className="thread-offer card card--accent" aria-labelledby={`${id}-title`}>
      <h3 ref={headingRef} id={`${id}-title`} className="thread-offer__title">{THREAD_OFFER_TITLE} — <span className="nowrap">{PRICE}</span></h3>
      <div className="thread-offer__intro">
        <ThreadCover iso={iso} value={currentValue} />
        <div>
          <p className="eyebrow">6 глав · онлайн и PDF</p>
          {currentValue && <p className="thread-theme">Сейчас у вас год {currentValue} · {YEAR_NAMES[currentValue]}</p>}
          <p className="lead">{THREAD_OFFER_LEAD}</p>
        </div>
      </div>
      <p><Link className="matrix-link" href={THREAD_PRIMER_PATH} onNavigate={() => { if (year !== undefined) rememberThreadExample(sessionStore(), iso, year); }}>{THREAD_OFFER_EXAMPLE}</Link></p>
      <ol className="thread-offer__chapters">
        {THREAD_OFFER_CHAPTERS.map(([chapter, description], index) => (
          <li key={chapter}>
            <details>
              <summary>
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={symbols[index]} /></svg>
                {chapter}
              </summary>
              <p>{description}</p>
            </details>
          </li>
        ))}
      </ol>
      {signedIn ? (
        <BuyForm iso={iso} free={owner} inputId={`${id}-email`} />
      ) : (
        <a className="button button--lavender thread-offer__cta" href={loginHref(THREAD_PATH)} onClick={() => { markThreadIntent(sessionStore(), iso); reachGoal("thread_offer_click", paidParams("thread")); reachGoal("vk_login_start", paidParams("thread")); rememberPaidLogin("thread"); }}>
          <span className="button__label">{THREAD_OFFER_LOGIN_BUY} — <span className="nowrap">{PRICE}</span></span>
        </a>
      )}
      <p className="muted">{THREAD_OFFER_TERMS} {THREAD_OFFER_TEXT_NOTE}</p>
      {!owner && <p className="muted thread-offer__refund">{threadOfferRefundLine(REFUND_DAYS)}</p>}
      <p className="muted">{THREAD_OFFER_DATA_NOTE}</p>
    </section>
  );
}
