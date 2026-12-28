"use client";

import { reachGoal } from "@/lib/analytics";
import { reportPdfParams, type PurchaseProduct } from "@/lib/paid-funnel";

export function ReportPdfLink({ purchaseId, product = "matrix_report" }: { purchaseId: string; product?: Exclude<PurchaseProduct, "lila_session"> }) {
  return (
    <a className="button button--ghost report-pdf" href={`/api/reports/${purchaseId}/pdf`} download onClick={() => reachGoal("report_pdf_download", reportPdfParams(product))}>
      Скачать PDF
    </a>
  );
}
