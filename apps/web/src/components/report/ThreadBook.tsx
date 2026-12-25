import type { ThreadChapterId } from "@oracle/core";
import { emblems, horizon, stars, type Book } from "@/lib/thread-book";

export function NightScene({ id }: { id: ThreadChapterId }) {
  return (
    <svg className="thread-scene" viewBox="0 0 320 100" fill="none" stroke="currentColor" aria-hidden="true">
      {stars.map(({ x, y, r }) => <circle key={x} cx={x} cy={y} r={r} fill="currentColor" stroke="none" />)}
      {horizon.map((d, i) => <path key={d} d={d} strokeWidth=".6" opacity={i ? ".8" : ".4"} />)}
      <circle cx="160" cy="50" r="42" opacity=".65" strokeDasharray=".6 2.4" />
      <circle cx="160" cy="50" r="37" opacity=".6" strokeWidth=".5" />
      <path d={emblems[id]} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function MonthIndex({ book }: { book: Book }) {
  return (
    <nav id="thread-calendar" className="thread-months" aria-label="Личные месяцы">
      <p>Выберите даты, чтобы прочитать о своём личном месяце.</p>
      {book.months.map((month) => (
        <a key={month.start} href={`#thread-month-${month.index}`}>
          <span>{month.dates}</span>
          <strong>{month.value} · {month.label}</strong>
        </a>
      ))}
    </nav>
  );
}
