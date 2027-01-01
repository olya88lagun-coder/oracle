import type { Product } from "@oracle/core";
import type { Metadata } from "next";
import { PORTRAIT_REPORT_TITLE } from "./natal-copy";
import { THREAD_REPORT_TITLE } from "./thread-copy";

// Название разбора в списке «Моего портрета»: у каждого платного продукта своё, иначе покупатель ищет «не то»
export function portraitReportTitle(product: Product): string {
  if (product === "year_book_2027") return "Мой 2027";
  if (product === "natal_report") return PORTRAIT_REPORT_TITLE;
  if (product === "thread_report") return THREAD_REPORT_TITLE;
  return "Разбор матрицы судьбы";
}

// Заголовок вкладки страницы разбора: по купленному продукту; страница личная, поэтому вне поиска
export const reportPageMetadata = (product: Product | undefined): Metadata => ({
  title: product ? portraitReportTitle(product) : "Разбор матрицы судьбы",
  robots: { index: false, follow: false },
});
