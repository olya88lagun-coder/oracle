"use client";

import { YEAR_BOOK_PRICE_KOPECKS, YEAR_BOOK_PRODUCT } from "@oracle/core";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { checkoutParams, reachGoal, reachGoalThenNavigate } from "@/lib/analytics";
import { REFUND_DAYS } from "@/lib/legal";
import { loginHref } from "@/lib/next-path";
import { paidParams, rememberPaidLogin } from "@/lib/paid-funnel";
import { EMAIL_ERROR, EMAIL_PATTERN, formatIsoDate, purchaseErrorCode, purchaseErrorMessage, reportPath } from "@/lib/report-offer";
import { monthPage, seasonImage, topics, yearProfile, type MonthDraft } from "@/lib/year-page";
import { useCheckoutGoals } from "../useCheckoutGoals";
import { useOfferViewGoal } from "../useOfferViewGoal";
import { saveYearLogin } from "./year-login";
import "./year-book.css";

const PRICE = YEAR_BOOK_PRICE_KOPECKS / 100 + " ₽";
type Sample = { enabled: boolean; signedIn: boolean; owner: boolean; month: number; draft: MonthDraft };
type Props = { iso: string; returning: boolean };

function BuyForm({ iso, free, inputId }: { iso: string; free: boolean; inputId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const checkout = useCheckoutGoals("year", free);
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
    if (!free) reachGoal("year_book_offer_click", paidParams("year"));
    checkout.submit();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/purchases", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product: YEAR_BOOK_PRODUCT, birth: iso, email: free ? undefined : email }) });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string; purchaseId?: string };
      if (body.ok && body.url) {
        if (free) return window.location.assign(body.url);
        return reachGoalThenNavigate("checkout_redirect", checkoutParams("year"), body.url, (url) => window.location.assign(url));
      }
      if (body.error === "already_paid" && body.purchaseId) return window.location.assign(reportPath(body.purchaseId));
      if (!free) reachGoal("checkout_error", checkoutParams("year", purchaseErrorCode(body.error)));
      setError(response.status === 401 ? "Срок входа истёк. Обновите страницу и войдите снова." : purchaseErrorMessage(body.error));
    } catch {
      if (!free) reachGoal("checkout_error", checkoutParams("year", purchaseErrorCode(null)));
      setError(purchaseErrorMessage(null));
    }
    setBusy(false);
  }

  return (
    <form className="yb-form" onSubmit={buy} noValidate>
      {!free && (
        <div className="field">
          <label htmlFor={inputId}>Электронная почта для чека</label>
          <input ref={emailRef} onInput={checkout.start} id={inputId} className="input" type="email" autoComplete="email" inputMode="email" placeholder="name@example.ru" />
        </div>
      )}
      <button type="submit" className="button button--lavender" disabled={busy}>
        {free ? "Открыть книгу бесплатно" : <span className="button__label">Купить книгу — <span className="nowrap">{PRICE}</span></span>}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="muted">{free ? "Доступ владельца сайта. Оплата не требуется." : <>Чек придёт на указанную почту, а книга и PDF будут в «Моём портрете». Оплата через ЮKassa. Нажимая кнопку, вы принимаете <Link href="/oferta">оферту</Link>.</>}</p>
    </form>
  );
}

function SampleBook({ iso, returning, sample }: Props & { sample: Sample }) {
  const { month, draft, owner, signedIn } = sample;
  const [open, setOpen] = useState(returning);
  const [topic, setTopic] = useState(0);
  const heading = useOfferViewGoal("year_book_view", !owner);
  const offer = useOfferViewGoal("year_book_offer_view", open && !owner);
  const buy = useRef<HTMLDivElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const page = monthPage(yearProfile(iso, new Date()), month, draft);
  const seen = useRef(returning);
  const restored = useRef(false);
  useEffect(() => {
    if (!open) return;
    if (returning && !restored.current) {
      restored.current = true;
      buy.current?.focus({ preventScroll: true });
      buy.current?.scrollIntoView({ block: "center", behavior: "instant" });
    } else {
      preview.current?.focus({ preventScroll: true });
      preview.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [open, returning]);
  return <section className="yb-box" aria-labelledby="yb-name">
    <div className="yb-intro">
      <div className="yb-mini" aria-hidden="true">Мой 2027</div>
      <div><p>Персональная книга</p>
        <h3 id="yb-name" ref={heading}>Мой 2027</h3>
        <span>12 месяцев · 36 заданий</span>
      </div>
    </div>
    <button type="button" className="button button--lavender" aria-expanded={open} aria-controls="yb-page" onClick={() => {
      if (!seen.current && !owner) reachGoal("year_book_preview", paidParams("year"));
      seen.current = true;
      setOpen(!open);
    }}>{open ? "Свернуть страницу" : "Читать " + page.kicker.toLowerCase() + " бесплатно"}</button>
    {!open && <p className="yb-price">Вся книга с PDF · {PRICE} · без подписки</p>}
    <div ref={preview} id="yb-page" className="yb-page" tabIndex={-1} hidden={!open}>
      <div className="yb-wide" style={{ backgroundImage: "url(/year-book/" + seasonImage(month) + ")" }} />
      <div className="yb-excerpt">
        <strong>{page.kicker} · 2027</strong>
        <h4>{page.title}</h4>
        <p>{page.paragraphs[0]}</p>
        <p className="yb-detail">{page.paragraphs[1]}</p>
        <div role="group" aria-label="Выберите тему месяца">{topics.map((t,i) => <button type="button" key={t} aria-pressed={topic === i} onClick={() => setTopic(i)}>{t}</button>)}</div>
        <p aria-live="polite">{page.paragraphs[2 + topic]}</p>
        <p>{page.paragraphs[5]}</p>
        <blockquote>{page.question}</blockquote>
      </div>
    </div>
    {open && <div ref={buy} tabIndex={-1} className="yb-check">
      <h4 ref={offer}>Что ещё есть в книге</h4>
      <p>Вы договорились о 6 000 ₽ за три часа работы. Потом добавились созвон, переписка и правки. В главе о деньгах разберём, как ставка упала с 2 000 до 1 200 ₽ в час и что сказать заказчику в следующий раз.</p>
      <p>Как связаны ваш аркан года и центр Матрицы? Где вы рискуете по привычке усложнить себе жизнь? Внутри — ваш портрет на год, разбор одной такой ловушки и два варианта главы об отношениях — для тех, кто в паре, и тех, кто сейчас без пары.</p>
      <p>На каждый месяц мы подберём по вашей дате рождения историю, вопрос и три задания. В «Моём портрете» можно читать книгу, скачать PDF на 27 страниц и сохранить карточку «Мой 2027 в одном кадре» без даты рождения.</p>
      <p>Для даты рождения <b className="ym-hide-content">{formatIsoDate(iso)}</b></p>
      {signedIn ? <BuyForm iso={iso} free={owner} inputId="yb-email" /> :
        <a href={loginHref("/arkan-2027")} className="button button--lavender" onClick={() => {
          saveYearLogin(iso);
          rememberPaidLogin("year");
          reachGoal("year_book_offer_click", paidParams("year"));
          reachGoal("vk_login_start", paidParams("year"));
        }}><span>Войти через VK и купить за <span className="nowrap">{PRICE}</span></span></a>}
      <p className="yb-note">{!signedIn && "После входа вы вернётесь сюда. "}Разовая оплата, без подписки. Возврат в течение {REFUND_DAYS} дней со дня оплаты. Дата сохранится в заказе. Книга составлена из готовых авторских текстов и не предсказывает события.</p>
    </div>}
  </section>;
}

export function YearBookOffer(props: Props) {
  const [sample, setSample] = useState<Sample | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/year-book", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Unavailable");
        const data: Sample = await response.json();
        if (active) setSample(data);
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);
  if (error) return <button className="button" type="button" onClick={() => { setError(false); setAttempt(n => n + 1); }}>Загрузить фрагмент книги ещё раз</button>;
  return sample?.enabled ? <SampleBook {...props} sample={sample} /> : null;
}
