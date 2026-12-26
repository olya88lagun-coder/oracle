import type { Metadata } from "next";
import { purchases } from "@oracle/db";
import { and, gte, gt, lt, or, notLike, isNull, isNotNull } from "drizzle-orm";
import { requireOwner } from "@/server/owner";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { salesEnabled } from "@/server/payments-deps";
import { dashboard, period, products } from "./model";
import { loadMetrics } from "./metrics";
import { journeyFor } from "./journeys";
import { Sales } from "./Sales";
import "./sales.css";

export const metadata: Metadata = { title: "Продажи", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ days?: string; end?: string; route?: string }> }) {
  await requireOwner();
  const { days, end, route } = await searchParams;
  const selected = journeyFor(route).key;
  const p = period(Date.now(), days, end);
  const from = new Date(p.previous), to = new Date(p.stop);
  const t = purchases;
  const [orders, metrics] = await Promise.all([
    getDb().select({
      product: t.product, amount: t.amountKopecks, created: t.createdAt, status: t.status,
      paid: t.paidAt, issued: isNotNull(t.yookassaPaymentId).mapWith(Boolean),
    }).from(t).where(and(
      gt(t.amountKopecks, 0), or(isNull(t.yookassaPaymentId), notLike(t.yookassaPaymentId, "fake-%")),
      or(and(gte(t.createdAt, from), lt(t.createdAt, to)), and(gte(t.paidAt, from), lt(t.paidAt, to))),
    )),
    loadMetrics(p, selected),
  ]);
  const env = getEnv();
  const enabled = products.map(({ key }) => env.payments?.kind === "yookassa" && salesEnabled(key));
  return <Sales selected={selected} p={p} data={dashboard(orders, p)} enabled={enabled} metrics={metrics} />;
}
