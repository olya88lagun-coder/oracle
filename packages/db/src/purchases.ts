import { natalSnapshotKey, natalSource, type NatalSource, type NatalSnapshot, type Product } from "@oracle/core";
import { and, asc, count, desc, eq, gt, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { purchases, reports, type PurchaseStatus } from "./schema";
import type { Database } from "./types";
import { isUuid } from "./uuid";

export type { PurchaseStatus } from "./schema";
export type PurchaseRecord = {
  id: string;
  userId: string;
  product: Product;
  birthDate: string | null;
  natalInput: NatalSnapshot | null;
  natalSource?: NatalSource | null;
  inputKey: string | null;
  receiptEmail: string | null;
  amountKopecks: number;
  status: PurchaseStatus;
  yookassaPaymentId: string | null;
  confirmationUrl: string | null;
  createdAt: Date;
  paidAt: Date | null;
};
export type PaidPurchase = { id: string; product: Product; birthDate: string; ready: boolean; paidAt: Date };

type PurchaseRow = typeof purchases.$inferSelect;
// inputKey — ключ «те же данные» натального разбора; у матрицы его нет, и ищется покупка без ключа
type DateOfProduct = { userId: string; product: Product; birthDate: string; inputKey?: string | null };
// receiptEmail пустой только у бесплатной покупки владелицы: чек за 0 ₽ не нужен
// natal — снимок данных рождения натального разбора: из него берутся и дата, и ключ
type NewPurchase = { userId: string; product: Product; birthDate?: string | null; natal?: NatalSnapshot | null; receiptEmail?: string | null; amountKopecks: number; testRunId?: string; natalSource?: unknown };

const toRecord = (row: PurchaseRow): PurchaseRecord => ({ ...row, product: row.product as Product });

const sameDate = (p: DateOfProduct) =>
  and(eq(purchases.userId, p.userId), eq(purchases.product, p.product), eq(purchases.birthDate, p.birthDate), p.inputKey ? eq(purchases.inputKey, p.inputKey) : isNull(purchases.inputKey));

// Дата уже проверена parseBirthDate, e-mail — сервисом покупок: сюда приходят готовые значения
export async function createPurchase(
  db: Database,
  p: NewPurchase,
): Promise<PurchaseRecord> {
  if (p.testRunId && (p.amountKopecks !== 0 || !['matrix_report', 'natal_report'].includes(p.product))) throw new Error('test runs must be free books');
  const [row] = await db
    .insert(purchases)
    .values({
      userId: p.userId,
      product: p.product,
      birthDate: p.natal?.date ?? p.birthDate ?? null,
      natalInput: p.natal ?? null,
      natalSource: p.amountKopecks > 0 ? natalSource(p.product, p.natalSource) ?? null : null,
      inputKey: p.testRunId ? `owner-test:${p.testRunId}` : p.natal ? natalSnapshotKey(p.natal) : null,
      receiptEmail: p.receiptEmail ?? null,
      amountKopecks: p.amountKopecks,
    })
    .returning();
  return toRecord(row!);
}

export async function attachPayment(db: Database, purchaseId: string, p: { paymentId: string; confirmationUrl: string }): Promise<void> {
  await db.update(purchases).set({ yookassaPaymentId: p.paymentId, confirmationUrl: p.confirmationUrl }).where(eq(purchases.id, purchaseId));
}

export async function getPurchase(db: Database, purchaseId: string): Promise<PurchaseRecord | null> {
  if (!isUuid(purchaseId)) return null;
  const [row] = await db.select().from(purchases).where(eq(purchases.id, purchaseId)).limit(1);
  return row ? toRecord(row) : null;
}

export async function getPurchaseByPaymentId(db: Database, paymentId: string): Promise<PurchaseRecord | null> {
  const [row] = await db.select().from(purchases).where(eq(purchases.yookassaPaymentId, paymentId)).limit(1);
  return row ? toRecord(row) : null;
}

// Неоплаченная покупка той же даты со ссылкой на оплату — повторное нажатие «Купить» ведёт в тот же платёж
export async function findOpenPurchase(db: Database, p: DateOfProduct & { since: Date }): Promise<PurchaseRecord | null> {
  const [row] = await db
    .select()
    .from(purchases)
    .where(and(sameDate(p), eq(purchases.status, "pending"), isNotNull(purchases.confirmationUrl), gte(purchases.createdAt, p.since)))
    .orderBy(desc(purchases.createdAt))
    .limit(1);
  return row ? toRecord(row) : null;
}

// Самая ранняя оплата даты — «настоящая»; вторая оплата той же даты считается дублем и возвращается вручную
export async function findPaidPurchase(db: Database, p: DateOfProduct): Promise<PurchaseRecord | null> {
  const [row] = await db
    .select()
    .from(purchases)
    .where(and(sameDate(p), eq(purchases.status, "succeeded")))
    .orderBy(asc(purchases.paidAt), asc(purchases.createdAt))
    .limit(1);
  return row ? toRecord(row) : null;
}

// Условный UPDATE: из двух одновременных уведомлений переход сделает только одно — и только оно поставит генерацию
export async function markPurchaseSucceeded(db: Database, purchaseId: string, paidAt: Date): Promise<boolean> {
  const updated = await db
    .update(purchases)
    .set({ status: "succeeded", paidAt })
    .where(and(eq(purchases.id, purchaseId), eq(purchases.status, "pending")))
    .returning({ id: purchases.id });
  return updated.length > 0;
}

export async function markPurchaseCanceled(db: Database, purchaseId: string): Promise<void> {
  await db
    .update(purchases)
    .set({ status: "canceled" })
    .where(and(eq(purchases.id, purchaseId), eq(purchases.status, "pending")));
}

export async function listPaidPurchases(db: Database, userId: string): Promise<PaidPurchase[]> {
  if (!isUuid(userId)) return [];
  const rows = await db
    .select({ id: purchases.id, product: purchases.product, birthDate: purchases.birthDate, paidAt: purchases.paidAt, reportId: reports.id })
    .from(purchases)
    .leftJoin(reports, eq(reports.purchaseId, purchases.id))
    .where(and(eq(purchases.userId, userId), eq(purchases.status, "succeeded"), isNotNull(purchases.birthDate)))
    .orderBy(desc(purchases.paidAt), desc(purchases.createdAt));
  return rows.map((row) => ({ id: row.id, product: row.product as Product, birthDate: row.birthDate!, ready: row.reportId !== null, paidAt: row.paidAt! }));
}

export type ReceiptToSend = { id: string; product: Product; amountKopecks: number; paidAt: Date | null; paymentId: string | null; email: string | null };

// Оплаченные покупки, по которым чек «Мой налог» ещё не отправлен, — для страницы чеков владелицы. Старые — первыми.
// Бесплатные покупки владелицы (0 ₽) в список не попадают
export async function listReceiptsToSend(db: Database): Promise<ReceiptToSend[]> {
  const rows = await db
    .select({
      id: purchases.id,
      product: purchases.product,
      amountKopecks: purchases.amountKopecks,
      paidAt: purchases.paidAt,
      paymentId: purchases.yookassaPaymentId,
      email: purchases.receiptEmail,
    })
    .from(purchases)
    .where(and(eq(purchases.status, "succeeded"), gt(purchases.amountKopecks, 0), isNull(purchases.receiptSentAt)))
    .orderBy(asc(purchases.paidAt));
  return rows.map((row) => ({ ...row, product: row.product as Product }));
}

// Сколько чеков ждёт и на какую сумму — для напоминания владелице: без почт покупателей
export async function summarizeReceiptsToSend(db: Database): Promise<{ count: number; totalKopecks: number }> {
  const [row] = await db
    .select({ count: count(), totalKopecks: sql<number>`coalesce(sum(${purchases.amountKopecks}), 0)::int` })
    .from(purchases)
    .where(and(eq(purchases.status, "succeeded"), gt(purchases.amountKopecks, 0), isNull(purchases.receiptSentAt)));
  return { count: row?.count ?? 0, totalKopecks: row?.totalKopecks ?? 0 };
}

// Чек отправлен: почта больше не нужна и стирается. Повторная отметка и неоплаченная покупка ничего не меняют
export async function markReceiptSent(db: Database, purchaseId: string, sentAt: Date): Promise<boolean> {
  if (!isUuid(purchaseId)) return false;
  const updated = await db
    .update(purchases)
    .set({ receiptSentAt: sentAt, receiptEmail: null })
    .where(and(eq(purchases.id, purchaseId), eq(purchases.status, "succeeded"), isNull(purchases.receiptSentAt)))
    .returning({ id: purchases.id });
  return updated.length > 0;
}

// Курсор по уникальному id платежа, чтобы зависшие заказы не блокировали следующие страницы.
export async function pendingPaymentPage(db: Database, since: Date, after: string, limit: number) {
  return db.select({ paymentId: purchases.yookassaPaymentId, createdAt: purchases.createdAt })
    .from(purchases)
    .where(and(
      eq(purchases.status, "pending"), isNull(purchases.paidAt), gt(purchases.amountKopecks, 0),
      gte(purchases.createdAt, since), gt(purchases.yookassaPaymentId, after),
      sql`${purchases.yookassaPaymentId} NOT LIKE 'fake-%'`,
    ))
    .orderBy(asc(purchases.yookassaPaymentId))
    .limit(limit);
}
