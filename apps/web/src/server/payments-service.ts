import { buildYearBook } from "./year-book";
import { randomUUID } from "node:crypto";
import {
  LILA_SESSION_PRICE_KOPECKS,
  LILA_SESSION_PRODUCT,
  MATRIX_REPORT_PRICE_KOPECKS,
  MATRIX_REPORT_PRODUCT,
  NATAL_REPORT_PRICE_KOPECKS,
  NATAL_REPORT_PRODUCT,
  THREAD_REPORT_PRICE_KOPECKS,
  THREAD_REPORT_PRODUCT,
  YEAR_BOOK_PRODUCT,
  YEAR_BOOK_PRICE_KOPECKS,
  calculateYearArcana,
  calculateLifeThread,
  natalSnapshotKey,
  type GenerateNatalReportJob,
  type GenerateReportJob,
  type GenerateThreadReportJob,
  type NatalSnapshot,
  type Product,
} from "@oracle/core";
import {
  saveReport,
  abandonAwaitingLilaGames,
  activateLilaGameForPurchase,
  attachPayment,
  createLilaGame,
  createPurchase,
  findOpenPurchase,
  findPaidPurchase,
  getActiveLilaGame,
  getAwaitingLilaGame,
  getBirthDate,
  getLilaGameByPurchase,
  getPaidWaitingLilaGame,
  getPurchase,
  getPurchaseByPaymentId,
  getReport,
  markPurchaseCanceled,
  markPurchaseSucceeded,
  rebindLilaGamePurchase,
  type Database,
  type PurchaseRecord,
} from "@oracle/db";
import { z } from "zod";
import { normalizeIntention } from "../lib/lila-view";
import { reportPath } from "../lib/report-offer";
import { parseNatalBirth } from "./natal-snapshot";
import type { PaymentGateway } from "./payments/gateway";

// isOwner — владелица сайта: платное для неё бесплатно, без шлюза, почты и чека
export type PaymentsDeps = {
  db: Database;
  gateway: PaymentGateway;
  appUrl: string;
  now: () => Date;
  enqueueGenerate: (job: GenerateReportJob) => Promise<void>;
  enqueueGenerateNatal: (job: GenerateNatalReportJob) => Promise<void>;
  enqueueGenerateThread: (job: GenerateThreadReportJob) => Promise<void>;
  // Оплата принята, чек владелица формирует вручную: напоминание уходит ей одним сообщением на окно времени
  remindReceipts?: (now: Date) => Promise<void>;
  isOwner?: (userId: string) => Promise<boolean>;
};
export type StartPurchaseError = "matrix_date_changed" | "no_birth_date" | "invalid_birth" | "invalid_email" | "invalid_intention" | "active_game" | "already_paid" | "not_found" | "payment_failed";
export type StartPurchaseOutcome = { ok: true; url: string } | { ok: false; error: StartPurchaseError; purchaseId?: string };
export type PurchaseViewStatus = "pending" | "canceled" | "generating" | "ready";
export type LilaPurchaseView = { id: string; status: "pending" | "canceled" | "ready" | "blocked"; gameId: string | null };
export type PurchaseView = { id: string; product: Product; status: PurchaseViewStatus; birthDate: string; duplicateOf: string | null };

const REUSE_WINDOW_MS = 30 * 60_000;
const DESCRIPTION_MAX = 128;
// Название услуги: то же видно в кабинете ЮKassa и на странице чеков владелицы
export const PRODUCT_DESCRIPTIONS: Readonly<Record<Product, string>> = {
  matrix_report: "Разбор матрицы судьбы — «Твой оракул»",
  natal_report: "Разбор натальной карты — «Твой оракул»",
  year_book_2027: "Персональная книга «Мой 2027» — «Твой оракул»",
  thread_report: "Разбор нити — «Твой оракул»",
  lila_session: "Сессия Лилы с проводником — «Твой оракул»",
};
const emailSchema = z.email().max(254);

export { reportPath };

export const lilaPaymentPath = (purchaseId: string) => `/lila/igra/oplata/${purchaseId}`;
export const purchaseReturnPath = (purchase: { id: string; product: Product }): string =>
  purchase.product === LILA_SESSION_PRODUCT ? lilaPaymentPath(purchase.id) : reportPath(purchase.id);

// Описание видно в кабинете ЮKassa: по нему владелица отправляет чек «Мой налог». Лимит ЮKassa — 128 знаков
export function paymentDescription(email: string, product: Product = MATRIX_REPORT_PRODUCT): string {
  const base = PRODUCT_DESCRIPTIONS[product];
  const full = `${base}, чек: ${email}`;
  return full.length <= DESCRIPTION_MAX ? full : `${base}, чек: см. метаданные`;
}

function readEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const parsed = emailSchema.safeParse(value.trim());
  return parsed.success ? parsed.data : null;
}

const isOwner = async (deps: PaymentsDeps, userId: string): Promise<boolean> => (await deps.isOwner?.(userId)) === true;

// Покупка на 0 ₽ сразу считается оплаченной: разбор готовится, партия запускается, как после настоящей оплаты
async function grantFree(deps: PaymentsDeps, purchase: PurchaseRecord): Promise<StartPurchaseOutcome> {
  if (await markPurchaseSucceeded(deps.db, purchase.id, deps.now())) await onPaid(deps, purchase);
  return { ok: true, url: purchaseReturnPath(purchase) };
}

// Цена разбора по продукту: матрица, натальная карта и нить продаются одним потоком, различаются ценой и данными
const REPORT_PRICES: Partial<Record<Product, number>> = { [YEAR_BOOK_PRODUCT]: YEAR_BOOK_PRICE_KOPECKS, [NATAL_REPORT_PRODUCT]: NATAL_REPORT_PRICE_KOPECKS, [THREAD_REPORT_PRODUCT]: THREAD_REPORT_PRICE_KOPECKS };
const reportPrice = (product: Product): number => REPORT_PRICES[product] ?? MATRIX_REPORT_PRICE_KOPECKS;

// natal — снимок данных рождения натального разбора; у матрицы его нет, а дата берётся из портрета
type ReportPurchase = { userId: string; product: Product; birthDate: string; email: string | null; natal?: NatalSnapshot; natalSource?: unknown };

async function purchaseFor(deps: PaymentsDeps, p: ReportPurchase): Promise<StartPurchaseOutcome> {
  const key = { userId: p.userId, product: p.product, birthDate: p.birthDate, inputKey: p.natal ? natalSnapshotKey(p.natal) : null } as const;
  const paid = await findPaidPurchase(deps.db, key);
  if (paid) return { ok: false, error: "already_paid", purchaseId: paid.id };

  const base = { userId: p.userId, product: p.product, birthDate: p.birthDate, natal: p.natal };
  if (p.email === null) return grantFree(deps, await createPurchase(deps.db, { ...base, amountKopecks: 0 }));

  const open = await findOpenPurchase(deps.db, { ...key, since: new Date(deps.now().getTime() - REUSE_WINDOW_MS) });
  if (open?.confirmationUrl && open.receiptEmail === p.email) return { ok: true, url: open.confirmationUrl };

  const purchase = await createPurchase(deps.db, { ...base, natalSource: p.natalSource, receiptEmail: p.email, amountKopecks: reportPrice(p.product) });
  return createGatewayPayment(deps, purchase, p.email);
}

// Создание платежа в шлюзе для уже созданной покупки: общая часть покупки разбора и сессии
async function createGatewayPayment(deps: PaymentsDeps, purchase: PurchaseRecord, email: string): Promise<StartPurchaseOutcome> {
  try {
    const payment = await deps.gateway.createPayment({
      purchaseId: purchase.id,
      amountKopecks: purchase.amountKopecks,
      description: paymentDescription(email, purchase.product),
      receiptEmail: email,
      returnUrl: new URL(purchaseReturnPath(purchase), deps.appUrl).toString(),
    });
    if (!payment.confirmationUrl) throw new Error("payment has no confirmation url");
    await attachPayment(deps.db, purchase.id, { paymentId: payment.id, confirmationUrl: payment.confirmationUrl });
    return { ok: true, url: payment.confirmationUrl };
  } catch (error) {
    // В лог — только id покупки и причина: e-mail, дата и намерение здесь не нужны
    console.error("payment was not created", { purchaseId: purchase.id, error: String(error) });
    await markPurchaseCanceled(deps.db, purchase.id);
    return { ok: false, error: "payment_failed" };
  }
}

export async function startLilaPurchase(deps: PaymentsDeps, p: { userId: string; email: unknown; intention: unknown }): Promise<StartPurchaseOutcome> {
  const owner = await isOwner(deps, p.userId);
  // Владелице почта не нужна, и платить она не будет, даже если почта пришла
  const email = owner ? null : readEmail(p.email);
  if (!owner && !email) return { ok: false, error: "invalid_email" };
  const intention = normalizeIntention(p.intention);
  if (!intention) return { ok: false, error: "invalid_intention" };
  if (await getActiveLilaGame(deps.db, p.userId)) return { ok: false, error: "active_game" };
  // Уже оплаченная партия ждёт своей очереди: вторую сессию не продаём, страница ожидания её запустит
  const paidWaiting = await getPaidWaitingLilaGame(deps.db, p.userId);
  if (paidWaiting?.purchaseId) return { ok: false, error: "already_paid", purchaseId: paidWaiting.purchaseId };

  const waiting = await getAwaitingLilaGame(deps.db, p.userId);
  if (waiting?.purchaseId) {
    const open = await getPurchase(deps.db, waiting.purchaseId);
    const fresh = open !== null && open.createdAt.getTime() >= deps.now().getTime() - REUSE_WINDOW_MS;
    if (email && open && fresh && open.status === "pending" && open.confirmationUrl && open.receiptEmail === email && waiting.intention === intention) {
      return { ok: true, url: open.confirmationUrl };
    }
  }
  await abandonAwaitingLilaGames(deps.db, p.userId);

  const purchase = await createPurchase(deps.db, {
    userId: p.userId,
    product: LILA_SESSION_PRODUCT,
    receiptEmail: email,
    amountKopecks: email ? LILA_SESSION_PRICE_KOPECKS : 0,
  });
  const game = await createLilaGame(deps.db, { userId: p.userId, intention, mode: "guided", status: "awaiting_payment", purchaseId: purchase.id });
  if (!game.ok) return { ok: false, error: "active_game" };
  return email ? createGatewayPayment(deps, purchase, email) : grantFree(deps, purchase);
}

// «Попробовать снова» после отмены: та же партия получает новую покупку
async function retryLilaPurchase(deps: PaymentsDeps, p: { userId: string; purchase: PurchaseRecord }): Promise<StartPurchaseOutcome> {
  const { purchase } = p;
  const game = await getLilaGameByPurchase(deps.db, purchase.id);
  if (!game || game.status !== "awaiting_payment" || !purchase.receiptEmail) return { ok: false, error: "not_found" };
  if (await getActiveLilaGame(deps.db, p.userId)) return { ok: false, error: "active_game" };
  const next = await createPurchase(deps.db, { userId: p.userId, product: LILA_SESSION_PRODUCT, receiptEmail: purchase.receiptEmail, amountKopecks: LILA_SESSION_PRICE_KOPECKS });
  if (!(await rebindLilaGamePurchase(deps.db, { gameId: game.id, userId: p.userId, purchaseId: next.id }))) {
    await markPurchaseCanceled(deps.db, next.id);
    return { ok: false, error: "not_found" };
  }
  return createGatewayPayment(deps, next, purchase.receiptEmail);
}

// Покупается разбор даты из портрета: страница сохраняет дату в портрет до оплаты, клиенту здесь не верим
export async function startPurchase(deps: PaymentsDeps, p: { userId: string; email: unknown; expectedBirthDate: unknown }): Promise<StartPurchaseOutcome> {
  // Владелица обходится без почты и шлюза; для остальных почта обязательна, как раньше
  const owner = await isOwner(deps, p.userId);
  const email = owner ? null : readEmail(p.email);
  if (!owner && !email) return { ok: false, error: "invalid_email" };
  const birthDate = await getBirthDate(deps.db, p.userId);
  if (!birthDate) return { ok: false, error: "no_birth_date" };
  if (birthDate !== p.expectedBirthDate) return { ok: false, error: "matrix_date_changed" };
  return purchaseFor(deps, { userId: p.userId, product: MATRIX_REPORT_PRODUCT, birthDate, email });
}

// Натальный разбор покупается по данным из запроса (дата, время, место): карта считается в браузере, портрет не трогается.
// Данные проверяются строго; в ответ и в логи они не попадают
export async function startNatalPurchase(deps: PaymentsDeps, p: { userId: string; email: unknown; birth: unknown; source?: unknown }): Promise<StartPurchaseOutcome> {
  const owner = await isOwner(deps, p.userId);
  const email = owner ? null : readEmail(p.email);
  if (!owner && !email) return { ok: false, error: "invalid_email" };
  const parsed = parseNatalBirth(p.birth, deps.now());
  if (!parsed) return { ok: false, error: "invalid_birth" };
  return purchaseFor(deps, { userId: p.userId, product: NATAL_REPORT_PRODUCT, birthDate: parsed.snapshot.date, email, natal: parsed.snapshot, natalSource: p.source });
}

// Отдельный бесплатный заказ для повторного теста: не меняем портрет, старую книгу или платёж.
export async function repeatOwnerBookTest(deps: PaymentsDeps, p: { userId: string; purchaseId: string }): Promise<StartPurchaseOutcome> {
  if (!(await isOwner(deps, p.userId))) return { ok: false, error: "not_found" };
  const source = await getPurchase(deps.db, p.purchaseId);
  if (!source || source.userId !== p.userId || source.amountKopecks !== 0 || source.status !== "succeeded" || !source.birthDate ||
      (source.product !== MATRIX_REPORT_PRODUCT && source.product !== NATAL_REPORT_PRODUCT) ||
      (source.product === NATAL_REPORT_PRODUCT && !source.natalInput) || !(await getReport(deps.db, source.id))) return { ok: false, error: "not_found" };
  const purchase = await createPurchase(deps.db, { userId: p.userId, product: source.product, birthDate: source.birthDate, natal: source.natalInput, amountKopecks: 0, testRunId: randomUUID() });
  return grantFree(deps, purchase);
}

// «Разбор нити» покупается по дате из запроса: график считается в браузере, портрет не трогается.
// Дата — строго ГГГГ-ММ-ДД (без пробелов: в покупку попадает ровно проверенная строка); в ответ и в логи она не попадает
const THREAD_BIRTH = /^\d{4}-\d{2}-\d{2}$/;

export async function startYearPurchase(deps: PaymentsDeps, p: { userId: string; email: unknown; birth: unknown }): Promise<StartPurchaseOutcome> {
  const owner = await isOwner(deps, p.userId);
  const email = owner ? null : readEmail(p.email);
  if (!owner && !email) return { ok: false, error: "invalid_email" };
  if (typeof p.birth !== "string" || !THREAD_BIRTH.test(p.birth) || !calculateYearArcana(p.birth, deps.now())) return { ok: false, error: "invalid_birth" };
  return purchaseFor(deps, { userId: p.userId, product: YEAR_BOOK_PRODUCT, birthDate: p.birth, email });
}

export async function startThreadPurchase(deps: PaymentsDeps, p: { userId: string; email: unknown; birth: unknown }): Promise<StartPurchaseOutcome> {
  const owner = await isOwner(deps, p.userId);
  const email = owner ? null : readEmail(p.email);
  if (!owner && !email) return { ok: false, error: "invalid_email" };
  if (typeof p.birth !== "string" || !THREAD_BIRTH.test(p.birth) || !calculateLifeThread(p.birth, deps.now())) return { ok: false, error: "invalid_birth" };
  return purchaseFor(deps, { userId: p.userId, product: THREAD_REPORT_PRODUCT, birthDate: p.birth, email });
}

// «Попробовать снова» после отмены: та же дата и тот же e-mail, новая покупка
export async function retryPurchase(deps: PaymentsDeps, p: { userId: string; purchaseId: unknown }): Promise<StartPurchaseOutcome> {
  const purchase = typeof p.purchaseId === "string" ? await getPurchase(deps.db, p.purchaseId) : null;
  if (purchase?.product === LILA_SESSION_PRODUCT && purchase.userId === p.userId && purchase.status === "canceled") return retryLilaPurchase(deps, { userId: p.userId, purchase });
  if (!purchase || purchase.userId !== p.userId || purchase.status !== "canceled" || !purchase.birthDate || !purchase.receiptEmail) {
    return { ok: false, error: "not_found" };
  }
  // Натальный разбор повторяется по сохранённому снимку: без него (данные удалены) повторять нечего
  if (purchase.product === NATAL_REPORT_PRODUCT && !purchase.natalInput) return { ok: false, error: "not_found" };
  return purchaseFor(deps, { userId: p.userId, product: purchase.product, birthDate: purchase.birthDate, email: purchase.receiptEmail, natal: purchase.natalInput ?? undefined, natalSource: purchase.natalSource });
}

async function firstPaidOf(deps: PaymentsDeps, purchase: PurchaseRecord): Promise<PurchaseRecord | null> {
  if (!purchase.birthDate) return null;
  return findPaidPurchase(deps.db, { userId: purchase.userId, product: purchase.product, birthDate: purchase.birthDate, inputKey: purchase.inputKey });
}

// Задача генерации — в очередь своего продукта
function enqueueReport(deps: PaymentsDeps, purchase: PurchaseRecord): Promise<void> {
  const job = { purchaseId: purchase.id };
  if (purchase.product === NATAL_REPORT_PRODUCT) return deps.enqueueGenerateNatal(job);
  if (purchase.product === YEAR_BOOK_PRODUCT) {
    if (!purchase.birthDate) throw new Error("Missing year book date");
    const chapters = buildYearBook(purchase.birthDate, deps.now());
    return saveReport(deps.db, { purchaseId: purchase.id, chapters }).then(() => undefined);
  }
  if (purchase.product === THREAD_REPORT_PRODUCT) return deps.enqueueGenerateThread(job);
  return deps.enqueueGenerate(job);
}

async function enqueueIfFirst(deps: PaymentsDeps, purchase: PurchaseRecord): Promise<void> {
  const first = await firstPaidOf(deps, purchase);
  if (!first) return;
  if (first.id === purchase.id) await enqueueReport(deps, purchase);
  else console.warn("duplicate paid purchase — refund manually", { purchaseId: purchase.id });
}

// Напоминание о чеке не должно ломать выдачу оплаченного: при сбое оплата остаётся в списке на странице чеков
async function remindAboutReceipt(deps: PaymentsDeps): Promise<void> {
  try {
    await deps.remindReceipts?.(deps.now());
  } catch (error) {
    console.error("receipts reminder failed", { error: String(error) });
  }
}

async function onPaid(deps: PaymentsDeps, purchase: PurchaseRecord): Promise<void> {
  // За бесплатную покупку владелицы чек не нужен
  if (purchase.amountKopecks > 0) await remindAboutReceipt(deps);
  if (purchase.product !== LILA_SESSION_PRODUCT) return enqueueIfFirst(deps, purchase);
  // Оплата пришла, а в портрете уже идёт другая партия: активация повторится при просмотре страницы ожидания
  if ((await activateLilaGameForPurchase(deps.db, purchase.id)) === "blocked") console.warn("paid Lila session waits for the active game to end", { purchaseId: purchase.id });
}

// Единственное место, где меняется статус покупки: по ответу API шлюза, а не по телу уведомления
export async function syncPayment(deps: PaymentsDeps, paymentId: string): Promise<PurchaseRecord | null> {
  const purchase = await getPurchaseByPaymentId(deps.db, paymentId);
  if (!purchase) return null;
  if (purchase.status !== "pending") return purchase;
  const payment = await deps.gateway.getPayment(paymentId);
  if (!payment) return purchase;
  if (payment.purchaseId !== purchase.id || payment.amountKopecks !== purchase.amountKopecks) {
    console.warn("payment does not match the purchase", { purchaseId: purchase.id, paymentId });
    return purchase;
  }
  if (payment.status === "succeeded" && payment.paid) {
    if (await markPurchaseSucceeded(deps.db, purchase.id, deps.now())) await onPaid(deps, purchase);
  } else if (payment.status === "canceled") {
    await markPurchaseCanceled(deps.db, purchase.id);
  }
  return getPurchase(deps.db, purchase.id);
}

export async function getPurchaseView(deps: PaymentsDeps, p: { purchaseId: string; userId: string }): Promise<PurchaseView | null> {
  let purchase = await getPurchase(deps.db, p.purchaseId);
  // Чужая покупка неотличима от несуществующей; после удаления данных даты нет — разбора тоже
  if (!purchase || purchase.userId !== p.userId || !purchase.birthDate) return null;
  if (purchase.status === "pending" && purchase.yookassaPaymentId) {
    try {
      purchase = (await syncPayment(deps, purchase.yookassaPaymentId)) ?? purchase;
    } catch (error) {
      // ЮKassa недоступна — страница покажет ожидание и спросит ещё раз
      console.error("payment sync failed", { purchaseId: purchase.id, error: String(error) });
    }
  }
  const view = { id: purchase.id, product: purchase.product, birthDate: purchase.birthDate!, duplicateOf: null };
  if (purchase.status === "pending") return { ...view, status: "pending" };
  if (purchase.status === "canceled") return { ...view, status: "canceled" };

  const first = await firstPaidOf(deps, purchase);
  if (first && first.id !== purchase.id) return { ...view, status: "ready", duplicateOf: first.id };
  if (await getReport(deps.db, purchase.id)) return { ...view, status: "ready" };
  // Задача могла не встать в очередь в момент оплаты — ставим ещё раз, id задачи тот же
  await enqueueReport(deps, purchase);
  if (purchase.product === YEAR_BOOK_PRODUCT) return { ...view, status: "ready" };
  return { ...view, status: "generating" };
}

export async function getLilaPurchaseView(deps: PaymentsDeps, p: { purchaseId: string; userId: string }): Promise<LilaPurchaseView | null> {
  let purchase = await getPurchase(deps.db, p.purchaseId);
  if (!purchase || purchase.userId !== p.userId || purchase.product !== LILA_SESSION_PRODUCT) return null;
  if (purchase.status === "pending" && purchase.yookassaPaymentId) {
    try {
      purchase = (await syncPayment(deps, purchase.yookassaPaymentId)) ?? purchase;
    } catch (error) {
      console.error("payment sync failed", { purchaseId: purchase.id, error: String(error) });
    }
  }
  const game = await getLilaGameByPurchase(deps.db, purchase.id);
  // После удаления данных партии нет — страница тоже 404
  if (!game) return null;
  if (purchase.status === "pending") return { id: purchase.id, status: "pending", gameId: game.id };
  if (purchase.status === "canceled") return { id: purchase.id, status: "canceled", gameId: game.id };
  const activation = await activateLilaGameForPurchase(deps.db, purchase.id);
  if (activation === "blocked") return { id: purchase.id, status: "blocked", gameId: game.id };
  return { id: purchase.id, status: activation === "activated" || activation === "already_active" ? "ready" : "pending", gameId: game.id };
}
