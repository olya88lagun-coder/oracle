"use client";

import { MATRIX_REPORT_PRICE_KOPECKS, reportChapters, type Matrix } from "@oracle/core";
import { arcanumByNumber } from "@oracle/content";
import { MatrixBook } from "./MatrixBook";
import bookStyles from "./MatrixBook.module.css";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { checkoutParams, reachGoal, reachGoalThenNavigate, type CheckoutProduct, type Goal } from "@/lib/analytics";
import { useCheckoutGoals } from "../useCheckoutGoals";
import { paidParams, rememberPaidLogin } from "@/lib/paid-funnel";
import { arcanumImage, MATRIX_PATH } from "@/lib/arcana-paths";
import { loginHref } from "@/lib/next-path";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { sessionStore, type SaveStatus } from "@/lib/matrix-save";
import { formatIsoDate, chapterArcanaLabel, EMAIL_ERROR, EMAIL_PATTERN, purchaseErrorCode, purchaseErrorMessage, reportPath, type OfferState } from "@/lib/report-offer";
import { useOfferViewGoal } from "../useOfferViewGoal";
import { REPORT_EXAMPLE_EXCERPTS } from "@/lib/report-example";
import { chapterTeaser, QUESTION_TOPICS, type TeaserChapter } from "./chapter-teaser";
import { MATRIX_REPORT_TITLE_ID } from "./matrix-ids";

// compat — предложение под результатом совместимости: разбор покупается для собственной даты человека, а не для пары.
// Цели у него свои, чтобы конверсия матрицы не смешивалась с совместимостью
type CompatContext = { dateLabel: string; saveFirstNote: ReactNode; onLoginClick: () => void };
// free — владелица сайта: платное для неё бесплатно, почта не нужна, цели Метрики не считаются
type DateChange = { profileDate: string; date: string; status: SaveStatus };
type Props = { orderDate: string; dateChange?: DateChange; state: Exclude<OfferState, { kind: "hidden" }>; matrix: Matrix; onSaveDate: () => Promise<boolean>; compat?: CompatContext; free?: boolean };
type Goals = { view: Goal; click: Goal; sticky: Goal };

const PRICE = `${MATRIX_REPORT_PRICE_KOPECKS / 100} ₽`;
const MATRIX_GOALS: Goals = { view: "report_offer_view", click: "report_offer_click", sticky: "report_sticky_click" };
const COMPAT_GOALS: Goals = { view: "compat_offer_view", click: "compat_offer_click", sticky: "compat_sticky_click" };

// Главы, кроме выбранной темы, «запечатаны»: тонкий замок у номера. Выбранная глава отмечена — это та, о которой человек хочет прочитать
function ChapterList({ matrix, topic }: { matrix: Matrix; topic: TeaserChapter }) {
  return (
    <ol className="report-toc report-toc--sealed">
      {reportChapters(matrix).map((chapter, index) => (
        <li key={chapter.id} data-chosen={chapter.id === topic ? "true" : undefined}>
          <span className="report-toc__number" aria-hidden="true">
            {index + 1}
          </span>
          <span className="report-toc__title">
            {chapter.title}
            {chapter.id === topic && <span className="report-toc__chosen"> · ваш вопрос</span>}
          </span>
          <span className="report-toc__arcana">{chapterArcanaLabel(chapter)}</span>
        </li>
      ))}
    </ol>
  );
}

function BuyForm({ orderDate, onSaveDate, clickGoal, product, free }: { orderDate: string; onSaveDate: Props["onSaveDate"]; clickGoal: Goal; product: CheckoutProduct; free: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const checkout = useCheckoutGoals(product, free);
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
    if (!free) reachGoal(clickGoal, paidParams(product));
    checkout.submit();
    setBusy(true);
    setError(null);
    try {
      if (!(await onSaveDate())) throw new Error("no_birth_date");
      const response = await fetch("/api/purchases", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ expectedBirthDate: orderDate, email: free ? undefined : email }) });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string; purchaseId?: string };
      if (body.ok && body.url) {
        if (free) return window.location.assign(body.url);
        return reachGoalThenNavigate("checkout_redirect", checkoutParams(product), body.url, (url) => window.location.assign(url));
      }
      if (body.error === "already_paid" && body.purchaseId) return window.location.assign(reportPath(body.purchaseId));
      if (!free) reachGoal("checkout_error", checkoutParams(product, purchaseErrorCode(body.error)));
      setError(purchaseErrorMessage(body.error));
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : null;
      if (!free) reachGoal("checkout_error", checkoutParams(product, purchaseErrorCode(code)));
      setError(purchaseErrorMessage(code));
    }
    setBusy(false);
  }

  return (
    <form className="stack report-offer__form" onSubmit={buy} noValidate>
      {!free && (
        <div className="field">
          <label htmlFor="receipt-email">E-mail для чека</label>
          <input ref={emailRef} onInput={checkout.start} id="receipt-email" className="input" type="email" autoComplete="email" inputMode="email" placeholder="name@example.ru" aria-describedby="receipt-note" />
        </div>
      )}
      <button type="submit" className="button button--lavender" disabled={busy}>
        {free ? "Получить разбор бесплатно" : <span className="button__label">Купить разбор — <span className="nowrap">{PRICE}</span></span>}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {free ? (
        <p className="muted">Вы владелица сайта: разбор для вас бесплатный, оплата и чек не нужны.</p>
      ) : (
        <p id="receipt-note" className="muted">
          Чек придёт на указанную почту, а книга и PDF будут в «Моём портрете». Оплата через ЮKassa. Нажимая кнопку, вы принимаете <Link href="/oferta">оферту</Link>.
        </p>
      )}
    </form>
  );
}

// Действие по состоянию: кнопка стоит сразу под вводным абзацем, а не в конце колонки, и всегда с ценой
function ChangeProfileDate({ change, onSaveDate }: { change: DateChange; onSaveDate: Props["onSaveDate"] }) {
  const [confirm, setConfirm] = useState(false);
  const busy = change.status === "saving";
  const next = formatIsoDate(change.date);
  return (
    <div className={bookStyles.dateChange}>
      <p>Расчёт на <strong>{next}</strong>. В портрете сейчас {formatIsoDate(change.profileDate)}.</p>
      {!confirm ? (
        <>
          <p className="muted">Чтобы купить разбор, сохраните дату расчёта в портрете.</p>
          <button type="button" className="button button--lavender" disabled={busy} onClick={() => setConfirm(true)}>
            Сохранить дату расчёта
          </button>
        </>
      ) : (
        <>
          <p>Заменить дату в портрете на {next}? Она будет использоваться в следующих расчётах. Деньги не спишутся.</p>
          <button type="button" className="button button--lavender" disabled={busy} onClick={() => {
            reachGoal("matrix_save_click");
            void onSaveDate();
          }}>
            {busy ? "Сохраняем…" : "Подтвердить замену"}
          </button>
          <button type="button" className="button button--ghost" disabled={busy} onClick={() => setConfirm(false)}>Отмена</button>
          {change.status === "error" && <p role="alert" className="error">Не удалось сохранить дату. Попробуйте ещё раз.</p>}
        </>
      )}
    </div>
  );
}

function OfferAction({ orderDate, state, onSaveDate: saveDate, goals, compat, free, dateChange }: { orderDate: string; dateChange?: DateChange; state: Props["state"]; onSaveDate: Props["onSaveDate"]; goals: Goals; compat?: CompatContext; free: boolean }) {
  async function onSaveDate() {
    const saved = await saveDate();
    if (!free && !saved) reachGoal("paid_date_error", paidParams(compat ? "compat" : "matrix"));
    return saved;
  }
  if (state.kind === "guest") {
    return (
      <a
        className="button button--lavender report-offer__cta"
        href={loginHref(MATRIX_PATH)}
        onClick={(event) => {
          if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
          prepareMatrixHandoff(sessionStore(), orderDate, "offer");
          compat?.onLoginClick();
          const product: CheckoutProduct = compat ? "compat" : "matrix";
          reachGoal(goals.click, paidParams(product));
          reachGoal("vk_login_start", paidParams(product));
          rememberPaidLogin(product);
        }}
      >
        <span className="button__label">
          Войти и купить разбор — <span className="nowrap">{PRICE}</span>
        </span>
      </a>
    );
  }
  if (state.kind === "save_first") {
    if (!compat && dateChange) {
      return <ChangeProfileDate key={dateChange.date} change={dateChange} onSaveDate={onSaveDate} />;
    }
    return <p className="muted">{compat?.saveFirstNote ?? "Разбор покупается для даты из портрета. Чтобы купить разбор этой даты, сначала сохраните её в портрет — блок ниже."}</p>;
  }
  if (state.kind === "buy") return <BuyForm orderDate={orderDate} onSaveDate={onSaveDate} clickGoal={goals.click} product={compat ? "compat" : "matrix"} free={free} />;
  return (
    <Link className="button button--lavender report-offer__cta" href={reportPath(state.purchaseId)}>
      Открыть разбор
    </Link>
  );
}

export function ReportOffer({ orderDate, state, matrix, onSaveDate, compat, dateChange, free = false }: Props) {
  const center = arcanumByNumber(matrix.E);
  // Тема вопроса меняет только то, какую главу показывает превью справа; цена, кнопки и тексты разбора не меняются
  const [topic, setTopic] = useState<TeaserChapter>("love");
  const teaser = chapterTeaser(matrix, topic);
  const chapterNumber = reportChapters(matrix).findIndex((chapter) => chapter.id === topic) + 1;
  const goals = compat ? COMPAT_GOALS : MATRIX_GOALS;
  const ref = useOfferViewGoal(goals.view, !free);
  const sectionRef = useRef<HTMLElement>(null);
  const actionRef = useRef<HTMLDivElement>(null);
  // Липкая кнопка (только телефон, см. CSS): пока блок продажи на экране, а настоящая кнопка с формой — нет
  const [showSticky, setShowSticky] = useState(false);
  const canSticky = !free && (state.kind === "guest" || state.kind === "buy");
  useEffect(() => {
    const section = sectionRef.current;
    const action = actionRef.current;
    if (!canSticky || !section || !action || typeof IntersectionObserver === "undefined") return;
    let inSection = false;
    let inAction = false;
    const update = () => setShowSticky(inSection && !inAction);
    // последняя запись — самое свежее состояние
    const sectionObserver = new IntersectionObserver((entries) => { inSection = entries.at(-1)?.isIntersecting ?? inSection; update(); });
    const actionObserver = new IntersectionObserver((entries) => { inAction = entries.at(-1)?.isIntersecting ?? inAction; update(); });
    sectionObserver.observe(section);
    actionObserver.observe(action);
    return () => { sectionObserver.disconnect(); actionObserver.disconnect(); };
  }, [canSticky]);
  const purchaseNotes = (
    <>
      <p className="muted">
        Разовая оплата за разбор одной даты. Готов за несколько минут, хранится в «Моём портрете», пока вы не удалите свои данные, и скачивается в PDF.
      </p>
      <p className="muted">Текст готовится автоматически с помощью ИИ на основе описаний арканов вашей матрицы.</p>
    </>
  );
  const purchase = (
    <div ref={actionRef} id="report-offer-action" className="stack report-offer__action">
      {(state.kind === "guest" || state.kind === "buy") && (
        <p>Разбор на дату <strong>{formatIsoDate(orderDate)}</strong></p>
      )}
      <OfferAction key={orderDate} orderDate={orderDate} dateChange={dateChange} state={state} onSaveDate={onSaveDate} goals={goals} compat={compat} free={free} />
      {/* Тот же пример, что и ниже, но у кнопки: сомневающийся видит его до решения. Текст другой, чтобы имена ссылок не совпадали */}
      <p>
        <Link className="text-link" href="/matrica-sudby/primer" {...(!compat ? { target: "_blank", rel: "noopener noreferrer" } : {})}>Сначала посмотреть пример разбора{!compat && <span className="visually-hidden"> (откроется в новой вкладке)</span>}</Link>
      </p>
      {!compat && state.kind === "guest" && <p className="muted">Вход через VK сам по себе ничего не списывает. После входа вы сможете проверить дату и указать e-mail для чека.</p>}
      {compat && purchaseNotes}
    </div>
  );
  return (
    <section ref={sectionRef} className="card card--accent report-offer" aria-labelledby={MATRIX_REPORT_TITLE_ID}>
      {!compat ? (
        <div className={`stack ${bookStyles.main}`}>
          <h2 ref={ref} id={MATRIX_REPORT_TITLE_ID} className="report-offer__title" tabIndex={-1}>
            Разбор всей матрицы — <span className="nowrap">{PRICE}</span>
          </h2>
          <div className="report-offer__purchase-entry">
            <p className="lead report-offer__purchase-lead">Семь глав по вашей дате рождения: не отдельные описания, а связи между арканами личности, отношений, денег и рода. В конце — вопрос для себя и эксперимент на неделю.</p>
            {purchase}
            <div className="report-offer__purchase-notes stack">{purchaseNotes}</div>
          </div>
          <MatrixBook matrix={matrix} price={canSticky ? PRICE : undefined}>{null}</MatrixBook>
        </div>
      ) : (
      <>
      <div className="stack report-offer__main">
        <p className="eyebrow">{compat ? `Разбор вашей матрицы · по дате ${compat.dateLabel}` : "Разбор всей матрицы"}</p>
        <h2 ref={ref} id={MATRIX_REPORT_TITLE_ID} className="report-offer__title" tabIndex={-1}>
          Разбор всей матрицы — <span className="nowrap">{PRICE}</span>
        </h2>
        <p className="lead">
          {compat
            ? "Личный разбор по вашей дате рождения. Внутри семь глав вашей матрицы и эксперимент на 7 дней. Отдельный платный разбор пары здесь не предлагается."
            : "Получите семь глав по вашей матрице: о личности и центре, задаче, отношениях, деньгах и деле, роде, предназначениях и вашем сценарии. В итоговой главе есть эксперимент на 7 дней и вопрос для себя."}
        </p>
        {purchase}
        <ChapterList matrix={matrix} topic={topic} />
      </div>
      <div className="stack report-offer__side">
        <Image className="report-offer__art" src={arcanumImage(center, "card")} alt="" width={480} height={480} sizes="(min-width: 960px) 380px, 100vw" unoptimized />
        <div className="report-offer__topics stack" role="group" aria-labelledby="report-topic-label">
          <p id="report-topic-label" className="eyebrow">
            О чём ваш вопрос?
          </p>
          <div className="report-topics">
            {QUESTION_TOPICS.map((item) => (
              <button key={item.chapter} type="button" className="report-topic" aria-pressed={item.chapter === topic} onClick={() => setTopic(item.chapter)}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="report-offer__sample report-sealed stack">
          <p className="eyebrow">Основа главы «{teaser.title}» · ваши арканы</p>
          {/* key — чтобы при смене темы текст появлялся заново */}
          <div key={topic} className="report-sealed__text stack">
            <dl className="relation-link">
              {teaser.points.map((item) => (
                <div key={item.role} className="relation-link__point">
                  <dt>
                    {item.role}: <span className="relation-link__number">{item.number}</span> {item.name}
                  </dt>
                  <dd>{item.meaning}</dd>
                </div>
              ))}
            </dl>
            <p className="relation-link__text">{teaser.text}</p>
          </div>
          <p className="report-sealed__seal">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
              <rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            <span>Дальше разбор развивает это в целый текст — глава {chapterNumber} и ещё шесть.</span>
          </p>
        </div>
        {/* Настоящий текст из демонстрационного разбора (первые абзацы главы); пример на вымышленной дате, подписан */}
        <div className="report-offer__example report-sealed stack">
          <p className="eyebrow">Так выглядит глава «{teaser.title}» в разборе</p>
          <div key={`example-${topic}`} className="report-sealed__text report-sealed__text--example stack">
            {REPORT_EXAMPLE_EXCERPTS[topic].map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <p className="muted">Фрагмент примера на вымышленной дате 15.01.1990, это не ваш текст: ваш разбор собирается по вашим арканам.</p>
          <Link className="text-link" href="/matrica-sudby/primer">Посмотреть полный пример и PDF</Link>
        </div>
      </div>
      </>
      )}
      {/* Другое имя, чтобы не дублировать «Купить разбор — …» / «Войти и купить разбор — …»: настоящая кнопка и форма остаются в блоке выше */}
      {canSticky && showSticky && (
        <div className="report-offer__sticky">
          <a className="button button--lavender" href="#report-offer-action" onClick={() => reachGoal(goals.sticky)}>
            К покупке разбора — <span className="nowrap">{PRICE}</span>
          </a>
        </div>
      )}
    </section>
  );
}
