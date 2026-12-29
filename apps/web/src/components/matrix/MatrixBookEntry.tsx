import Image from "next/image";
import { MATRIX_REPORT_PRICE_KOPECKS } from "@oracle/core";
import type { OfferState } from "@/lib/report-offer";
import { MATRIX_REPORT_TITLE_ID } from "./matrix-ids";
import "./MatrixBookEntry.css";

export function MatrixBookEntry({ kind, free = false }: { kind: OfferState["kind"]; free?: boolean }) {
  if (kind === "hidden" || kind === "open") return null;
  return (
    <aside className="matrix-book-entry" aria-labelledby="matrix-book-entry-title">
      <Image className="matrix-book-entry__art" src="/images/matrix/book-cover.webp" width={840} height={840} alt="" unoptimized />
      <div className="matrix-book-entry__copy">
        <h3 id="matrix-book-entry-title">От трёх точек — к целой книге</h3>
        <p>Как связаны ваши арканы в отношениях, работе и семье — семь глав и личный шаг на неделю.</p>
        <p className="matrix-book-entry__price">PDF и книга в портрете · {free ? "Бесплатно для вас" : `${MATRIX_REPORT_PRICE_KOPECKS / 100} ₽ разово`}</p>
      </div>
      <a className="button button--lavender matrix-book-entry__link" href={`#${MATRIX_REPORT_TITLE_ID}`}>Посмотреть, что входит <span aria-hidden="true">↓</span></a>
    </aside>
  );
}
