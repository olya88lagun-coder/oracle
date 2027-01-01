export const products = [
  { key: "matrix_report", name: "Матрица судьбы", icon: "✧" },
  { key: "natal_report", name: "Натальная карта", icon: "☉" },
  { key: "lila_session", name: "Лила", icon: "☽" },
  { key: "year_book_2027", name: "Мой 2027", icon: "✦" },
  { key: "thread_report", name: "Нить", icon: "∞" },
] as const;
type Product = typeof products[number]["key"];
export type Order = {
  product: Product;
  amount: number;
  status: "pending" | "succeeded" | "canceled";
  created: Date;
  paid: Date | null;
  issued: boolean;
};

const day = 86400000;
const msk = 3 * 3600000;
const iso = (time: number) => new Date(time + msk).toISOString().slice(0, 10);
export const label = (date: string) => date.split("-").reverse().join(".");
export const rub = (k: number) => (k / 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
export const rate = (n: number, total: number) => total ? (n * 100 / total).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + "%" : "—";

export function period(now: number, days?: string, end?: string) {
  const today = iso(now);
  const size = days === "7" ? 7 : days === "90" ? 90 : days === "1" ? 1 : 30;
  const valid = end && /^20\d\d-\d\d-\d\d$/.test(end) && end <= today && Number.isFinite(Date.parse(end)) && iso(Date.parse(end)) === end;
  const last = valid ? end : size === 1 ? today : iso(now - day);
  const midnight = Date.parse(last) - msk;
  const start = midnight - (size - 1) * day;
  const stop = Math.min(midnight + day, now);
  const span = size * day;
  return { size, start, stop, previous: start - span, previousStop: stop - span, first: iso(start), last, today };
}
export type Period = ReturnType<typeof period>;

// Выручка учитывается в день оплаты. Конверсия — по дню создания заказа,
// с одинаковой отсечкой по времени для обоих сравниваемых периодов.
export function summarize(orders: Order[], start: number, stop: number) {
  let revenue = 0, sales = 0, attempts = 0, converted = 0, issued = 0, canceled = 0;
  const daily: Record<string, number> = {};
  for (let t = start; t < stop; t += day) daily[iso(t)] = 0;
  for (const o of orders) {
    if (o.amount <= 0) continue;
    const paid = o.status === "succeeded" && o.paid && +o.paid < stop ? +o.paid : null;
    if (paid !== null && paid >= start) {
      sales++;
      revenue += o.amount;
      daily[iso(paid)] = (daily[iso(paid)] ?? 0) + o.amount;
    }
    if (+o.created < start || +o.created >= stop) continue;
    attempts++;
    if (o.issued) issued++;
    if (paid !== null) converted++;
    if (o.status === "canceled") canceled++;
  }
  return { revenue, sales, attempts, converted, issued, canceled, daily, average: sales ? Math.round(revenue / sales) : 0 };
}

export function dashboard(orders: Order[], p: Period) {
  const pair = (rows: Order[]) => ({
    current: summarize(rows, p.start, p.stop),
    previous: summarize(rows, p.previous, p.previousStop),
  });
  return { ...pair(orders), rows: products.map(product => ({ ...product, ...pair(orders.filter(o => o.product === product.key)) })) };
}
