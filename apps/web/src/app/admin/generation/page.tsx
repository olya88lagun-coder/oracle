import type { Metadata } from "next";
import { purchases, reports, type StoredChapter, type StoredNatalChapter } from "@oracle/db";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/server/db";
import { requireOwner } from "@/server/owner";
import { redirect } from "next/navigation";
import { paymentsDeps } from "@/server/payments-deps";
import { repeatOwnerBookTest } from "@/server/payments-service";
import { purchaseLimiter } from "@/server/rate-limit";
import { CHAPTER_TITLES } from "@oracle/core";
import { NATAL_CHAPTER_TITLES } from "@oracle/core/natal-report";
import "../sales/sales.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Генерация книг", robots: { index: false, follow: false } };

const reasons: Record<string, string> = {
  timeout: "Истёк тайм-аут", provider_error: "Ошибка провайдера", provider_disabled: "ИИ не настроен",
  output_truncated: "Ответ обрезан", content_filtered: "Ответ отфильтрован", empty_answer: "Пустой ответ", oauth_invalid: "Ошибка авторизации",
  not_json: "Не удалось разобрать ответ", schema: "Неверный формат", length: "Объём текста", stop_words: "Категоричность или запрещённые обороты",
  missing_data: "Не хватает обязательных данных", unexpected_arcana: "Неверная или посторонняя пара арканов", chart_facts: "Расхождение с расчётом карты", gendered: "Ненейтральный род",
  filler: "Штампы", occupation: "Домыслы о занятиях", vague: "Неконкретная практика", repeat: "Повтор текста",
  off_topic: "Отклонение от темы", punctuation: "Редакционная ошибка",
};

async function repeatTest(form: FormData) {
  'use server';
  const owner = await requireOwner();
  const id = form.get('purchaseId');
  const deps = paymentsDeps();
  if (typeof id !== 'string' || !deps || !purchaseLimiter.allow('owner-test:' + owner.id)) redirect('/admin/generation?test=unavailable');
  const result = await repeatOwnerBookTest(deps, { userId: owner.id, purchaseId: id });
  if (!result.ok) redirect('/admin/generation?test=unavailable');
  redirect(result.url);
}

export default async function GenerationPage({ searchParams }: { searchParams: Promise<{ test?: string }> }) {
  const owner = await requireOwner();
  const query = await searchParams;
  const rows = await getDb().select({ purchase: purchases.id, product: purchases.product, userId: purchases.userId, amount: purchases.amountKopecks, inputKey: purchases.inputKey, created: reports.createdAt, chapters: reports.chapters })
    .from(reports).innerJoin(purchases, eq(reports.purchaseId, purchases.id))
    .where(inArray(purchases.product, ["matrix_report", "natal_report"]))
    .orderBy(desc(reports.createdAt)).limit(50);
  const books = rows.map(row => ({ ...row, chapters: row.chapters as (StoredChapter | StoredNatalChapter)[] }));
  const recent = books.flatMap(book => book.chapters);
  const tracked = recent.filter(chapter => chapter.generation?.length);
  const ai = tracked.filter(chapter => chapter.source === "ai").length;
  const rejected = tracked.flatMap(chapter => chapter.generation ?? []).filter(attempt => attempt.outcome === "rejected");
  const counts = new Map<string, number>();
  for (const attempt of rejected) { const key = attempt.reason ?? "provider_error"; counts.set(key, (counts.get(key) ?? 0) + 1); }
  const reasonLabel = (reason: string) => reasons[reason] ?? reason;
  return <main className="sales">
    <nav><a href="/admin/sales">← Продажи</a><a href="/admin/receipts">Чеки</a></nav>
    <header><div><h1>Генерация книг</h1><p>Последние 50 готовых разборов, включая бесплатные тесты владелицы.</p></div></header>
    <section className="sales-panel">
      {query.test === "unavailable" && <p role="alert">Не удалось запустить тест. Повторите позже: доступны только собственные готовые бесплатные книги.</p>}
      <div className="sales-four">
        <div><span>Глав с диагностикой</span><strong>{tracked.length}</strong></div>
        <div><span>Принято ИИ</span><strong>{ai} / {tracked.length}</strong></div>
        <div><span>Резервных</span><strong>{tracked.length - ai}</strong></div>
        <div><span>Отклонённых попыток</span><strong>{rejected.length}</strong></div>
      </div>
      <h2>Причины отказов</h2>
      {counts.size ? [...counts].sort((a,b) => b[1]-a[1]).map(([reason, count]) => <div className="sales-line" key={reason}>{reasonLabel(reason)} <b>{count}</b></div>) : <p>Нет сохранённых отказов.</p>}
      <p>Старые книги без диагностики не учитываются. В новых попытках подробность показывает только расчётные обозначения или номера элементов, без текста ответа модели.</p>
    </section>
    {books.map(book => <section className="sales-panel" key={book.purchase}>
      <h2>{book.product === "matrix_report" ? "Матрица судьбы" : "Натальная карта"}</h2>
      <p>{book.created.toLocaleString("ru-RU", { timeZone: "Europe/Moscow" })} · {book.chapters.filter(c => c.source === "ai").length} из {book.chapters.length} глав ИИ</p>
      <p style={{overflowWrap: "anywhere"}}>Заказ: {book.purchase}{book.inputKey?.startsWith("owner-test:") ? " · повторный тест" : ""}</p>
      {book.userId === owner.id && book.amount === 0 && <form action={repeatTest}>
        <input type="hidden" name="purchaseId" value={book.purchase} />
        <button type="submit">Повторить тест на тех же данных (0 ₽)</button>
        <p>Создаст новую книгу, не изменит текущую книгу и профиль.</p>
      </form>}
      {book.chapters.map(chapter => <details key={chapter.id}>
        <summary>{(book.product === "matrix_report" ? CHAPTER_TITLES as Record<string,string> : NATAL_CHAPTER_TITLES as Record<string,string>)[chapter.id] ?? chapter.id} · {chapter.source === "ai" ? "ИИ" : "резерв"}</summary>
        {chapter.generation?.length ? chapter.generation.map((attempt, i) => <p key={i} style={{overflowWrap: "anywhere"}}>
          {attempt.attempt ? "Попытка " + attempt.attempt : "Без вызова"} · {attempt.model ?? "—"} · {attempt.outcome === "accepted" ? "Принято" : attempt.reason ? reasonLabel(attempt.reason) : "Отклонено"} · {(attempt.elapsedMs / 1000).toFixed(1)} с
          {attempt.detail && <> · {attempt.detail}</>}
          {attempt.chars !== undefined && <> · {attempt.chars} знаков ответа</>}
          {attempt.paragraphs !== undefined && <> · {attempt.paragraphs} абз.</>}
          {attempt.textChars !== undefined && <> · {attempt.textChars} знаков текста</>}
        </p>) : <p>Диагностика отсутствует.</p>}
      </details>)}
    </section>)}
  </main>;
}
