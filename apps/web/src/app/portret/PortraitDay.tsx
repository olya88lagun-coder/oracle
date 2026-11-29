"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { TaroBack } from "@/components/taro/TaroBack";
import type { DrawCard } from "@/components/taro/TaroDraw";
import { TARO_AUTHOR_CREDIT } from "@/lib/taro-paths";
import { PortraitCalendar, diaryDateLabel } from "./PortraitCalendar";
import { PORTRAIT_NOTE_LIMIT } from "./portrait-day";
import { usePortraitDay } from "./usePortraitDay";
import "./portrait-day.css";

export function PortraitDay({ userId, cards }: { userId: string; cards: readonly DrawCard[] }) {
  const day = usePortraitDay(userId, cards);
  const [chosenDate, setChosenDate] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savedDate, setSavedDate] = useState<string | null>(null);
  const cardHeading = useRef<HTMLHeadingElement>(null);
  const reflection = useRef<HTMLTextAreaElement>(null);

  if (!day.ready) return <section className="day-loading" aria-busy="true" aria-label="Мой день"><h2>Сегодня для себя</h2><p>Открываем ваш день…</p></section>;
  if (day.closed) return <section className="day-history-empty"><h2>Дневник этого аккаунта удалён.</h2><p>Обновите кабинет, чтобы продолжить.</p><a className="button" href="/portret">Обновить кабинет</a></section>;

  const selected = chosenDate ?? day.today;
  const isToday = selected === day.today;
  const entry = day.entries[selected];
  const card = isToday ? day.card : cards.find((item) => item.slug === entry?.card) ?? null;
  const text = drafts[selected] ?? entry?.note ?? "";
  const changed = text.trim() !== (entry?.note ?? "");
  const canWrite = isToday || Boolean(entry) || drafts[selected] !== undefined;

  function selectDate(date: string) {
    setChosenDate(date === day.today ? null : date);
    setSavedDate(null);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (day.saveNote(selected, text)) {
      setDrafts((previous) => { const next = { ...previous }; delete next[selected]; return next; });
      setSavedDate(selected);
    }
  }

  function draw() {
    day.draw();
    requestAnimationFrame(() => cardHeading.current?.focus());
  }

  return (
    <div className="portrait-day">
      <div className="day-heading"><div><h2>{isToday ? "Сегодня для себя" : "Ваш день в дневнике"}</h2><p>{diaryDateLabel(selected)}{isToday ? " · новый день начинается в полночь по Москве" : ""}</p></div><span className="day-heading__duration"><Icon name="sun" />2–3 минуты</span></div>
      <div className="day-layout">
        <div className="day-main">
          {card ? <article className="day-card day-card--open">
            <div className="day-card__image"><Image src={card.image} alt={`Карта Таро ${card.name}`} width={277} height={480} unoptimized /><span>{TARO_AUTHOR_CREDIT}</span></div>
            <div className="day-card__reading"><h3 ref={cardHeading} tabIndex={-1}>{card.name}</h3><p className="day-card__status"><Icon name="check" />{isToday ? "Ваша карта на сегодня" : "Карта этого дня"}</p><p className="day-card__meaning">{card.day}</p><div className="day-card__action"><h4>Маленький шаг</h4><p>{card.action}</p></div><Link className="day-text-link" href={card.path}>Значение карты<Icon name="arrow-right" /></Link></div>
          </article> : isToday ? <article className="day-card day-card--closed">
            <div className="day-card__back" aria-hidden="true"><TaroBack /></div><div className="day-card__invitation"><h3>Что откликается вам сегодня?</h3><p>Одна карта, небольшой шаг и вопрос к себе. Возьмите из практики то, что сейчас полезно.</p><button type="button" className="button" onClick={draw}>Открыть мою карту дня<Icon name="arrow-right" /></button><span>Карта останется с вами до конца дня.</span></div>
          </article> : <article className="day-history-empty"><Icon name="moon" size={32} /><h3>{entry ? "В этот день вы сохранили мысль" : "В этот день нет записи"}</h3><p>{entry ? "Карту можно не открывать — ваша запись уже часть дневника." : "Пропускать дни можно. Возвращайтесь к практике, когда захотите."}</p><button type="button" className="button" onClick={() => selectDate(day.today)}>К сегодняшнему дню<Icon name="arrow-right" /></button></article>}

          {day.error && <p className="day-error" role="alert">{day.error}</p>}

          {canWrite && <form className="day-reflection" onSubmit={save}>
            <h3>Ваша мысль</h3><label htmlFor="portrait-day-note">{card?.question ?? "Что сегодня хочется прояснить?"}</label>
            <textarea key={selected} ref={reflection} id="portrait-day-note" className="input" rows={3} maxLength={PORTRAIT_NOTE_LIMIT} value={text} placeholder="Одна строка о том, что вы заметили…" aria-describedby="portrait-note-storage" onChange={(event) => { setDrafts((previous) => ({ ...previous, [selected]: event.target.value })); setSavedDate(null); }} />
            <div className="day-reflection__controls"><button type="submit" className="button" disabled={!changed}><Icon name="save" />Сохранить мысль</button><p role="status">{savedDate === selected ? "Мысль сохранена в дневнике." : changed ? "Есть несохранённые изменения" : entry?.note ? "Запись сохранена" : ""}</p><span aria-hidden="true">{text.length} / {PORTRAIT_NOTE_LIMIT}</span></div>
            <p id="portrait-note-storage" className="day-storage-note">Записи сохраняются только в этом браузере для вашего аккаунта. На другое устройство они не переносятся.</p>
          </form>}

          {isToday && <div className="day-return-note"><Icon name="moon" /><p>{card || entry?.note ? "Завтра здесь будет новая карта и новый вопрос. Сегодня можно вернуться к своей мысли." : "Начните с карты или с одной строки. Даже короткая практика — время для себя."}</p></div>}
        </div>
        <aside className="day-sidebar"><PortraitCalendar today={day.today} selected={selected} entries={day.entries} onSelect={selectDate} /><div className="day-sidebar__note"><h3>Ваше пространство</h3><p>Карта — повод прислушаться к себе. Здесь нет обязательных заданий: выбирайте то, что подходит вам сегодня.</p><button className="day-text-link" type="button" onClick={() => { selectDate(day.today); requestAnimationFrame(() => reflection.current?.focus()); }}>Записать свою мысль<Icon name="arrow-right" /></button></div></aside>
      </div>
    </div>
  );
}
