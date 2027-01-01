import { selectYearEdition } from "@/server/year-book";
import { calculateMatrix, parseBirthDate } from "@oracle/core";
import { arcanumByNumber } from "@oracle/content";
import { getNatalReport, getPurchase, getReport, getThreadReport, getYearBook } from "@oracle/db";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { NatalReportView } from "@/components/report/NatalReportView";
import { YearBookView } from "@/components/report/YearBookView";
import { ReportView } from "@/components/report/ReportView";
import { ThreadReportView } from "@/components/report/ThreadReportView";
import { arcanumImage } from "@/lib/arcana-paths";
import { reportPageMetadata } from "@/lib/portrait-report-title";
import { reportPath } from "@/lib/report-offer";
import { getDb } from "@/server/db";
import { natalReportChart } from "@/server/natal-report-chart";
import { purchaseViewDeps } from "@/server/payments-deps";
import { getPurchaseView, type PurchaseView } from "@/server/payments-service";
import { currentUser, requireUser } from "@/server/viewer";
import { ReportGoals } from "./ReportGoals";
import { ReportWaiting } from "./ReportWaiting";

// Вкладка называется по купленному продукту; гостю и чужой покупке — общее название, страница всё равно уйдёт на вход или 404
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const user = await currentUser();
  if (!user) return reportPageMetadata(undefined);
  const { id } = await params;
  const view = await getPurchaseView(purchaseViewDeps(), { purchaseId: id, userId: user.id });
  return reportPageMetadata(view?.product);
}

export default async function ReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ edition?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const view = await getPurchaseView(purchaseViewDeps(), { purchaseId: id, userId: user.id });
  if (!view) notFound();
  if (view.duplicateOf) redirect(reportPath(view.duplicateOf));
  if (view.product === "year_book_2027") {
    const pages = view.status === "ready" ? await getYearBook(getDb(), view.id) : null;
    if (!pages) return <main className="page stack"><ReportWaiting purchaseId={view.id} initial={view.status === "ready" ? "generating" : view.status} product={view.product} /></main>;
    const book = selectYearEdition(pages, view.birthDate, (await searchParams)?.edition);
    return <main className="page">
      <ReportGoals purchaseId={view.id} paid opened product={view.product} />
      <YearBookView {...book} birth={view.birthDate} purchaseId={view.id} />
    </main>;
  }
  if (view.product === "natal_report") return NatalReport({ view });
  if (view.product === "thread_report") return ThreadReport({ view });
  const birthDate = parseBirthDate(view.birthDate, new Date());
  if (!birthDate) notFound();
  const matrix = calculateMatrix(birthDate);

  const report = view.status === "ready" ? await getReport(getDb(), view.id) : null;
  if (!report) {
    const center = arcanumByNumber(matrix.E);
    const initial = view.status === "ready" ? "generating" : view.status;
    return (
      <main className="page stack">
        <ReportWaiting purchaseId={view.id} initial={initial} center={{ number: center.number, image: arcanumImage(center, "card") }} />
      </main>
    );
  }
  return (
    <main className="page page--wide">
      <ReportGoals purchaseId={view.id} paid opened />
      <ReportView matrix={matrix} birthDate={view.birthDate} chapters={report.chapters} purchaseId={view.id} />
    </main>
  );
}

// Натальный разбор: ожидание без картинки аркана, готовый разбор — девять глав. Дата и место берутся из снимка в покупке
async function NatalReport({ view }: { view: PurchaseView }) {
  const report = view.status === "ready" ? await getNatalReport(getDb(), view.id) : null;
  if (!report) {
    const initial = view.status === "ready" ? "generating" : view.status;
    return (
      <main className="page stack">
        <ReportWaiting purchaseId={view.id} initial={initial} product="natal_report" />
      </main>
    );
  }
  const purchase = await getPurchase(getDb(), view.id);
  return (
    <main className="page page--wide">
      <ReportGoals purchaseId={view.id} paid opened product="natal_report" />
      <NatalReportView purchaseId={view.id} chapters={report.chapters} date={view.birthDate} placeName={purchase?.natalInput?.placeName ?? null} chartData={natalReportChart(purchase?.natalInput)} />
    </main>
  );
}

// Разбор нити: ожидание без картинки, готовый разбор — шесть глав. Дата берётся из покупки
async function ThreadReport({ view }: { view: PurchaseView }) {
  const report = view.status === "ready" ? await getThreadReport(getDb(), view.id) : null;
  if (!report) {
    const initial = view.status === "ready" ? "generating" : view.status;
    return (
      <main className="page stack">
        <ReportWaiting purchaseId={view.id} initial={initial} product="thread_report" />
      </main>
    );
  }
  return (
    <main className="page page--wide">
      <ReportGoals purchaseId={view.id} paid opened product="thread_report" />
      <ThreadReportView purchaseId={view.id} chapters={report.chapters} birthDate={view.birthDate} today={report.createdAt} />
    </main>
  );
}
