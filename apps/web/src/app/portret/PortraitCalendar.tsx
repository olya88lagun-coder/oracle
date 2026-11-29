"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { calendarDays, shiftDiaryMonth, weekPracticeDays, type DiaryEntries } from "./portrait-day";

const MONTH = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric", timeZone: "Europe/Moscow" });
export const diaryDateLabel = (day: string) => new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" }).format(new Date(`${day}T12:00:00Z`));

type Props = { today: string; selected: string; entries: DiaryEntries; onSelect: (day: string) => void };

export function PortraitCalendar({ today, selected, entries, onSelect }: Props) {
  const [browsedMonth, setBrowsedMonth] = useState<string | null>(null);
  const currentMonth = today.slice(0, 7);
  const month = browsedMonth ?? currentMonth;
  const firstMonth = Object.keys(entries).filter((day) => day <= today).sort()[0]?.slice(0, 7) ?? currentMonth;
  const count = weekPracticeDays(entries, today);

  return (
    <section className="day-calendar" aria-labelledby="day-calendar-title">
      <h3 id="day-calendar-title">Ваши дни практики</h3>
      <p className="day-calendar__intro">Возвращайтесь в своём ритме. Записанное остаётся с вами.</p>
      <div className="day-calendar__month">
        <button type="button" aria-label="Предыдущий месяц" disabled={month <= firstMonth} onClick={() => setBrowsedMonth(shiftDiaryMonth(month, -1))}><Icon name="arrow-right" /></button>
        <p aria-live="polite">{MONTH.format(new Date(`${month}-01T12:00:00Z`))}</p>
        <button type="button" aria-label="Следующий месяц" disabled={month >= currentMonth} onClick={() => setBrowsedMonth(shiftDiaryMonth(month, 1))}><Icon name="arrow-right" /></button>
      </div>
      <div className="day-calendar__weekdays" aria-hidden="true">{["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day) => <span key={day}>{day}</span>)}</div>
      <div className="day-calendar__grid" role="group" aria-label="Календарь практики">
        {calendarDays(month).map((day, index) => day ? (
          <button type="button" key={day} disabled={day > today} aria-pressed={selected === day} aria-current={day === today ? "date" : undefined}
            aria-label={`${diaryDateLabel(day)}${entries[day] ? entries[day].note ? ", есть запись" : ", карта открыта" : ""}${day > today ? ", ещё не наступил" : ""}`}
            data-practiced={Boolean(entries[day])} onClick={() => onSelect(day)}>
            {Number(day.slice(-2))}<span className="day-calendar__dot" aria-hidden="true" />
          </button>
        ) : <span key={`blank-${index}`} />)}
      </div>
      <div className="day-calendar__legend"><span className="day-calendar__dot" />День с картой или записью</div>
      <div className="day-calendar__week"><Icon name="check" /><span>Дней практики на этой неделе: <strong>{count}</strong></span></div>
      {(selected !== today || month !== currentMonth) && <button className="day-calendar__today" type="button" onClick={() => { setBrowsedMonth(null); onSelect(today); }}>Вернуться к сегодняшнему дню<Icon name="arrow-right" /></button>}
    </section>
  );
}
