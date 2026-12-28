import { pendingPaymentPage } from "@oracle/db";
import { syncPayment, type PaymentsDeps } from "./payments-service";
import { paymentsDeps } from "./payments-deps";

const MINUTE = 60_000;
const PAGE = 20;
const holder = globalThis as typeof globalThis & { __oraclePaymentWatch?: boolean };

// Уведомления ЮKassa приходят в сервис чеков. Сверка на сайте независима от него и от возврата из банка.
export function createPaymentWatch() {
  let after = "";
  const nextCheck = new Map<string, number>();
  return async (deps: PaymentsDeps) => {
    const now = deps.now().getTime();
    for (const [id, due] of nextCheck) if (due <= now) nextCheck.delete(id);
    const rows = await pendingPaymentPage(deps.db, new Date(now - 24 * 60 * MINUTE), after, PAGE);
    for (const { paymentId, createdAt } of rows) {
      if (!paymentId || nextCheck.has(paymentId)) continue;
      try {
        const purchase = await syncPayment(deps, paymentId);
        if (purchase?.status === "pending" && now - createdAt.getTime() > 15 * MINUTE) {
          nextCheck.set(paymentId, now + 5 * MINUTE);
        }
      } catch {
        console.error("payment reconciliation failed for one purchase");
      }
    }
    after = rows.length === PAGE ? rows[PAGE - 1]!.paymentId ?? "" : "";
  };
}

export function startPaymentWatch() {
  if (holder.__oraclePaymentWatch) return;
  holder.__oraclePaymentWatch = true;
  const reconcile = createPaymentWatch();
  async function tick() {
    try {
      const deps = paymentsDeps();
      if (deps) await reconcile(deps);
    } catch {
      console.error("payment reconciliation unavailable");
    } finally {
      setTimeout(tick, 30_000).unref();
    }
  }
  console.info("payment reconciliation started");
  setTimeout(tick, 5_000).unref();
}
