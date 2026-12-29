"use client";

import {
  calculateMatrix,
  formatBirthDateRu,
  parseBirthDate,
  toIsoDate,
} from "@oracle/core";
import { arcanumByNumber } from "@oracle/content";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { observeYearView } from "@/lib/year-arcana-analytics";
import { reachGoal } from "@/lib/analytics";
import { paidParams } from "@/lib/paid-funnel";
import { prepareMatrixHandoff, takeMatrixEntry } from "@/lib/year-arcana";
import { COMPAT_PATH } from "@/lib/compat";
import {
  browserStorage,
  pickBirthDate,
  readStoredBirthDate,
  storeBirthDate,
} from "@/lib/birth-date-storage";
import {
  DATE_ERROR,
  saveBlockState,
  sessionStore,
  takeSaveIntent,
  type SaveStatus,
} from "@/lib/matrix-save";
import { FREE_RESULT_PROMISE } from "@/lib/practices";
import { offerState, type PaidReport } from "@/lib/report-offer";
import { MatrixHeroLive } from "./MatrixHeroLive";
import { MATRIX_DATE_ID, MATRIX_FORM_ID, MATRIX_REPORT_TITLE_ID } from "./matrix-ids";
import { revealMatrixResult, scheduleMatrixHandoffReveal } from "./matrix-reveal";
import { MatrixResult } from "./MatrixResult";
import { MatrixBookEntry } from "./MatrixBookEntry";
import { ReportOffer } from "./ReportOffer";
import { SaveBlock } from "./SaveBlock";
import { ShareButton } from "./ShareButton";

// paidReports: продажа разбора включена; paid — уже купленные разборы этого пользователя (по датам)
type Props = {
  signedIn: boolean;
  profileDate: string | null;
  intro: ReactNode;
  paidReports: boolean;
  paid: readonly PaidReport[];
  // Владелица сайта: разбор для неё бесплатный
  ownerFree?: boolean;
};

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function MatrixCalculator({
  signedIn,
  profileDate: initialProfileDate,
  intro,
  paidReports,
  paid,
  ownerFree = false,
}: Props) {
  const [value, setValue] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [profileDate, setProfileDate] = useState(initialProfileDate);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Защита от двойного клика: второй запрос попал бы под лимит и показал бы ложную ошибку
  const savingRef = useRef(false);
  const offerHandoff = useRef(false);
  const pendingYearView = useRef(false);
  const yearHandoffRef = useRef<string | null | undefined>(undefined);

  const parsed = useMemo(
    () => (date ? parseBirthDate(date, new Date()) : null),
    [date],
  );
  const matrix = useMemo(
    () => (parsed ? calculateMatrix(parsed) : null),
    [parsed],
  );

  const currentOffer = offerState({ enabled: paidReports, signedIn, date, profileDate, paid });

  // true — дата в портрете; покупка разбора ждёт этого ответа
  const save = useCallback(async (iso: string): Promise<boolean> => {
    if (savingRef.current) return false;
    savingRef.current = true;
    setStatus("saving");
    try {
      const response = await fetch("/api/profile/birth-date", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ birthDate: iso }),
      });
      if (!response.ok) {
        setStatus("error");
        return false;
      }
      reachGoal("birth_date_saved");
      setProfileDate(iso);
      setStatus("idle");
      return true;
    } catch {
      setStatus("error");
      return false;
    } finally {
      savingRef.current = false;
    }
  }, []);

  // Дата из портрета или из браузера; после «Войти и сохранить» — сохраняем браузерную дату в пустой портрет
  useEffect(() => {
    const storage = browserStorage();
    const stored = readStoredBirthDate(storage, new Date());
    if (yearHandoffRef.current === undefined) {
      const entry = takeMatrixEntry(sessionStore(), new Date());
      yearHandoffRef.current = entry?.iso ?? null;
      pendingYearView.current = entry?.fromYear ?? false;
      offerHandoff.current = !!entry && (entry.toOffer ||
        (!entry.fromYear && window.location.hash === `#${MATRIX_REPORT_TITLE_ID}`));
    }
    const handoff = yearHandoffRef.current;
    const picked = handoff ? { date: handoff } : pickBirthDate({ profile: initialProfileDate, stored });
    if (picked.date) {
      setValue(picked.date);
      setDate(picked.date);
      if (!handoff) storeBirthDate(storage, picked.date);
    }
    if (
      takeSaveIntent(sessionStore()) &&
      signedIn &&
      !initialProfileDate &&
      picked.date
    )
      void save(picked.date);
  }, [initialProfileDate, signedIn, save]);

  // Результат и предложение разбора появляются после применения даты из другой страницы.
  useEffect(() => {
    if (!date || yearHandoffRef.current !== date) return;
    const reportHeading = offerHandoff.current
      ? document.getElementById(MATRIX_REPORT_TITLE_ID)
      : null;
    const heading = headingRef.current;
    const cancel = scheduleMatrixHandoffReveal(reportHeading ?? heading, prefersReducedMotion());
    if (!heading || !pendingYearView.current) return cancel;
    const stop = observeYearView(heading, "year_arcana_matrix_open", () => {
      pendingYearView.current = false;
    });
    return () => { cancel(); stop(); };
  }, [date]);

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Дату читаем из поля: её могли ввести до гидратации, когда onChange ещё не работал и состояние пустое
    yearHandoffRef.current = null;
    pendingYearView.current = false;
    offerHandoff.current = false;
    const raw = inputRef.current?.value ?? value;
    setValue(raw);
    const next = parseBirthDate(raw, new Date());
    if (!next) {
      // Прежний результат убираем: рядом с ошибкой он выглядел бы как расчёт по новой дате
      setError(DATE_ERROR);
      setDate(null);
      setStatus("idle");
      return;
    }
    const iso = toIsoDate(next);
    setError(null);
    setStatus("idle");
    setDate(iso);
    storeBirthDate(browserStorage(), iso);
    reachGoal("matrix_calculated", paidParams("matrix"));
    requestAnimationFrame(() => revealMatrixResult(headingRef.current, prefersReducedMotion()));
  }

  return (
    <>
      <section className="matrix-hero" aria-labelledby="matrix-title">
        <picture className="matrix-hero__art">
          <source
            media="(max-width: 700px)"
            srcSet="/images/matrix/matrix-stone-clean-mobile.webp"
          />
          {/* Декоративный кадр: пустой alt. Чистый камень без узора: узор рисует живая диаграмма. Первый экран страницы, поэтому грузится с приоритетом.
              Старый камень с узором остаётся только картинкой превью ссылок (matrix-stone.webp) */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/matrix/matrix-stone-clean.webp"
            alt=""
            width={1536}
            height={1024}
            fetchPriority="high"
          />
        </picture>
        <div className="matrix-wrap matrix-hero__inner">
          <div className="matrix-hero__copy">
            {intro}
            <MatrixHeroLive value={value} />
            <form
              id={MATRIX_FORM_ID}
              className="matrix-form"
              onSubmit={calculate}
              noValidate
            >
              <div className="field">
                <label htmlFor={MATRIX_DATE_ID}>Дата рождения</label>
                <div className="matrix-form__row">
                  <input
                    ref={inputRef}
                    id={MATRIX_DATE_ID}
                    className="input"
                    type="date"
                    min="1900-01-01"
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                  />
                  <button type="submit" className="button button--lavender">
                    Рассчитать матрицу
                  </button>
                </div>
              </div>
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
              <p className="matrix-form__promise">{FREE_RESULT_PROMISE}</p>
              <p className="matrix-form__note">
                Считается в вашем браузере — дату мы не получаем.
              </p>
            </form>
          </div>
        </div>
      </section>
      <div className="matrix-band">
        <ul className="matrix-wrap matrix-band__list">
          <li>
            <strong>22 аркана</strong> <span>на вашей диаграмме</span>
          </li>
          <li>
            <strong>3 ключевые точки</strong>{" "}
            <span>личность, центр и задача</span>
          </li>
          <li>
            <strong>Без регистрации</strong> <span>бесплатный расчёт</span>
          </li>
        </ul>
      </div>

      {matrix && parsed && date && (
        <div className="matrix-wrap matrix-result-wrap stack" onClickCapture={(event) => {
          // Explicit login/save/purchase intent may return through VK in this same tab.
          // Preserve the temporary year date without persisting it in localStorage.
          if (date !== yearHandoffRef.current || !(event.target instanceof Element)) return;
          const href = event.target.closest("a")?.getAttribute("href");
          if (href?.startsWith("/login?")) prepareMatrixHandoff(sessionStore(), date);
        }}>
          <MatrixResult
            matrix={matrix}
            dateLabel={formatBirthDateRu(parsed)}
            headingRef={headingRef}
            showOfferLink={paidReports}
            bookEntry={<MatrixBookEntry kind={currentOffer.kind} free={ownerFree} />}
            offer={
              <OfferSlot
                orderDate={date}
                state={currentOffer}
                matrix={matrix}
                free={ownerFree}
                dateChange={profileDate && profileDate !== date ? { profileDate, date, status } : undefined}
                onSaveDate={() =>
                  profileDate === date ? Promise.resolve(true) : save(date)
                }
              />
            }
            actions={
              <div className="matrix-actions">
                <SaveBlock
                  state={saveBlockState({
                    signedIn,
                    profileDate,
                    date,
                    status,
                  })}
                  profileDate={profileDate}
                  onSave={() => void save(date)}
                />
                <ShareButton arcanum={arcanumByNumber(matrix.E)} />
                <Link className="touch-link" href={COMPAT_PATH}>
                  Проверить совместимость с партнёром
                </Link>
              </div>
            }
          />
        </div>
      )}
    </>
  );
}

function OfferSlot({
  state,
  ...rest
}: { state: ReturnType<typeof offerState> } & Omit<
  Parameters<typeof ReportOffer>[0],
  "state"
>) {
  return state.kind === "hidden" ? null : (
    <ReportOffer state={state} {...rest} />
  );
}
