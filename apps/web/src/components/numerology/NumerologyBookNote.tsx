import Link from "next/link";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { THREAD_PRIMER_PATH } from "@/lib/life-thread";
import "./numerology-conversion.css";

export function NumerologyBookNote({ product }: { product: "matrix" | "compat" | "thread" }) {
  const detail = product === "matrix"
    ? { text: "После бесплатного расчёта можно отдельно выбрать платную персональную книгу: семь глав, практические вопросы, эксперимент на неделю и PDF.", href: `${MATRIX_PATH}/primer`, label: "Посмотреть пример книги" }
    : product === "thread"
      ? { text: "У «Нити» есть отдельный платный формат: шесть глав о личном годе, месяцах и ритме жизни, онлайн и в PDF.", href: THREAD_PRIMER_PATH, label: "Посмотреть пример книги «Нить»" }
      : { text: "После бесплатного расчёта можно отдельно выбрать платный полный разбор совместимости: общие ресурсы, различия и темы для разговора.", href: null, label: null };
  // Analytics records paid_example_open when the destination is actually opened.
  return <div className="numerology-book-note">
    <p>{detail.text}</p>
    {detail.href && <Link className="numerology-book-note__link" href={detail.href}>{detail.label} <span aria-hidden="true">→</span></Link>}
  </div>;
}
