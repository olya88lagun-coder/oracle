import { LILA_SESSION_PRICE_KOPECKS, MATRIX_REPORT_PRICE_KOPECKS, NATAL_REPORT_PRICE_KOPECKS, THREAD_REPORT_PRICE_KOPECKS } from "@oracle/core";
import type { CheckoutProduct } from "./analytics";

// Цена каталога в рублях. Совместимость продаёт тот же разбор матрицы.
const KOPECKS = {
  matrix: MATRIX_REPORT_PRICE_KOPECKS,
  compat: MATRIX_REPORT_PRICE_KOPECKS,
  lila: LILA_SESSION_PRICE_KOPECKS,
  natal: NATAL_REPORT_PRICE_KOPECKS,
  thread: THREAD_REPORT_PRICE_KOPECKS,
} as const satisfies Record<CheckoutProduct, number>;

export type PaidParams = { product: CheckoutProduct; price: number };

export function paidParams(product: CheckoutProduct): PaidParams {
  return { product, price: KOPECKS[product] / 100 };
}

// Покупка в базе не различает матрицу и совместимость: обе — matrix_report
export const PURCHASE_FUNNEL_PRODUCT = {
  matrix_report: "matrix",
  natal_report: "natal",
  thread_report: "thread",
  lila_session: "lila",
} as const satisfies Record<string, CheckoutProduct>;

export type PurchaseProduct = keyof typeof PURCHASE_FUNNEL_PRODUCT;

export function purchasePaidParams(product: PurchaseProduct, amountKopecks: number): PaidParams {
  return { product: PURCHASE_FUNNEL_PRODUCT[product], price: amountKopecks / 100 };
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// Метка платного входа живёт во вкладке и не переживает её закрытие. Чужой и просроченный текст отбрасывается.
export const PAID_LOGIN_KEY = "oracle-paid-login";
const PAID_LOGIN_TTL_MS = 30 * 60 * 1000;

export function markPaidLogin(storage: Store, product: CheckoutProduct, now = Date.now()): void {
  try {
    storage.setItem(PAID_LOGIN_KEY, JSON.stringify({ ...paidParams(product), at: now }));
  } catch {
    // без хранилища вход отметится без продукта
  }
}

export function takePaidLogin(storage: Store, now = Date.now()): PaidParams | null {
  let raw: string | null = null;
  try {
    raw = storage.getItem(PAID_LOGIN_KEY);
    storage.removeItem(PAID_LOGIN_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { product?: unknown; price?: unknown; at?: unknown };
    if (typeof value.product !== "string" || !Object.hasOwn(KOPECKS, value.product)) return null;
    if (typeof value.price !== "number" || !Number.isFinite(value.price)) return null;
    if (typeof value.at !== "number" || now - value.at > PAID_LOGIN_TTL_MS || value.at > now + 60_000) return null;
    return { product: value.product as CheckoutProduct, price: value.price };
  } catch {
    return null;
  }
}

function browserSession(): Storage | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

// Вызов из кнопки «Войти и купить»: вкладка запоминает продукт до возврата с VK ID
export function rememberPaidLogin(product: CheckoutProduct): void {
  const storage = browserSession();
  if (storage) markPaidLogin(storage, product);
}

// Идентификаторы уже отправленных оплат. Перезагрузка страницы возврата не шлёт цель второй раз.
export const PAID_SENT_KEY = "oracle-paid-sent";
const PAID_SENT_LIMIT = 50;

function readPaidSent(storage: Pick<Storage, "getItem">): string[] {
  try {
    const value = JSON.parse(storage.getItem(PAID_SENT_KEY) ?? "[]") as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === "string" && item.length > 0 && item.length <= 40).slice(-PAID_SENT_LIMIT);
  } catch {
    return [];
  }
}

export function hasPaidSent(storage: Pick<Storage, "getItem">, id: string): boolean {
  return readPaidSent(storage).includes(id);
}

export function rememberPaidSent(storage: Store, id: string): void {
  const ids = readPaidSent(storage).filter((item) => item !== id);
  ids.push(id);
  try {
    storage.setItem(PAID_SENT_KEY, JSON.stringify(ids.slice(-PAID_SENT_LIMIT)));
  } catch {
    // повтор тогда держится только на серверном разрешении одной отправки
  }
}

export function browserPaidSentStore(): Store | null {
  return browserSession();
}
