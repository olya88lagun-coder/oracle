"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CHAPTER_IDS, CHAPTER_TITLES } from "@oracle/core";
import { useEffect, useState, type CSSProperties } from "react";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { THREAD_PATH } from "@/lib/life-thread";
import { PORTRAIT_REPORT_TITLE, REPORT_WAITING_BODY } from "@/lib/natal-copy";
import { NATAL_PATH } from "@/lib/natal-paths";
import { purchaseErrorMessage, reportPath } from "@/lib/report-offer";
import { THREAD_BACK_LABEL, THREAD_REPORT_TITLE, THREAD_WAITING_BODY } from "@/lib/thread-copy";
import { ReportGoals } from "./ReportGoals";

type Status = "pending" | "generating" | "canceled";
// center — аркан центра матрицы для картинки ожидания; у натального разбора его нет
type Props = { purchaseId: string; initial: Status; center?: { number: number; image: string }; product?: "matrix_report" | "natal_report" | "thread_report" | "year_book_2027" };

const POLL_MS = 3000;

const TEXT: Record<Status, { title: string; body: string }> = {
  pending: { title: "Ждём подтверждения оплаты", body: "Обычно это несколько секунд. Страницу можно не обновлять." },
  generating: {
    title: "Готовим разбор",
    body: "Обычно до 5 минут. Мы связываем тексты ваших арканов в семь глав. Можно уйти — разбор будет в «Моём портрете».",
  },
  canceled: { title: "Оплата не прошла", body: "Деньги не списаны. Можно попробовать ещё раз." },
};

function RetryButton({ purchaseId, natal = false, thread = false, year = false }: { purchaseId: string; natal?: boolean; thread?: boolean; year?: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function retry() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/purchases", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ retry: purchaseId }) });
      const body = (await response.json().catch(() => ({}))) as { ok?: boolean; url?: string; error?: string; purchaseId?: string };
      if (body.ok && body.url) return window.location.assign(body.url);
      if (body.error === "already_paid" && body.purchaseId) return window.location.assign(reportPath(body.purchaseId));
      setError(purchaseErrorMessage(body.error));
    } catch {
      setError(purchaseErrorMessage(null));
    }
    setBusy(false);
  }
  return (
    <>
      <button type="button" className="button button--lavender button--block" onClick={() => void retry()} disabled={busy}>
        Попробовать снова
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p>
        <Link href={year ? "/arkan-2027" : thread ? THREAD_PATH : natal ? NATAL_PATH : MATRIX_PATH}>{year ? "К аркану года" : thread ? THREAD_BACK_LABEL : natal ? "Вернуться к карте" : "Вернуться к матрице"}</Link>
      </p>
    </>
  );
}

export function ReportWaiting({ purchaseId, initial, center, product = "matrix_report" }: Props) {
  const natal = product === "natal_report";
  const year = product === "year_book_2027";
  const thread = product === "thread_report";
  const router = useRouter();
  const [status, setStatus] = useState<Status>(initial);

  useEffect(() => {
    if (status === "canceled") return;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/purchases/${purchaseId}`, { cache: "no-store" });
        const body = (await response.json()) as { ok?: boolean; status?: string };
        if (!body.ok) return;
        if (body.status === "ready") router.refresh();
        else if (body.status === "pending" || body.status === "generating" || body.status === "canceled") setStatus(body.status);
      } catch {
        // Сеть мигнула — спросим на следующем круге
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [purchaseId, status, router]);

  const text = year && status === "generating" ? { title: "Собираем книгу", body: "«Мой 2027» появится в «Моём портрете». Страницу можно закрыть." } : (natal || thread) && status === "generating" ? { ...TEXT.generating, body: thread ? THREAD_WAITING_BODY : REPORT_WAITING_BODY } : TEXT[status];
  return (
    <section className={natal ? "card stack report-waiting report-waiting--natal" : "card stack report-waiting"}>
      <ReportGoals purchaseId={purchaseId} paid={status === "generating"} product={product} />
      <p className="eyebrow">{year ? "Мой 2027" : thread ? THREAD_REPORT_TITLE : natal ? PORTRAIT_REPORT_TITLE : "Разбор матрицы судьбы"}</p>
      <h1 className="report-waiting__title">{text.title}</h1>
      <p role={status === "canceled" ? "alert" : "status"} className={status === "canceled" ? "error" : "lead"}>
        {text.body}
      </p>
      {status === "generating" && center ? (
        <Image className="report-waiting__art" src={center.image} alt="" width={480} height={480} sizes="(min-width: 760px) 640px, 100vw" unoptimized />
      ) : (
        <div className="report-waiting__orbit" aria-hidden="true">
          <span>{center?.number ?? 9}</span>
        </div>
      )}
      {/* Бегущий блик по главам — «пишется», а не шкала хода: сколько глав готово, страница не знает */}
      {status === "generating" && !natal && !thread && !year && (
        <ol className="report-waiting__chapters" aria-label="Главы разбора">
          {CHAPTER_IDS.map((id, index) => (
            <li key={id} style={{ "--i": index } as CSSProperties}>
              {CHAPTER_TITLES[id]}
            </li>
          ))}
        </ol>
      )}
      {status === "canceled" && <RetryButton purchaseId={purchaseId} natal={natal} thread={thread} year={year} />}
    </section>
  );
}
