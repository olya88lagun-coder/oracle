"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import styles from "./Edition.module.css";

type Progress = { bookmark: string; days: number };
const empty: Progress = { bookmark: "", days: 0 };
const Reading = createContext({ progress: empty, update: (_patch: Partial<Progress>) => {}, temporary: false });

export function ReadingProvider({ storageKey, children }: { storageKey: string; children: ReactNode }) {
  const [progress, setProgress] = useState(empty);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (data) setProgress({
        bookmark: typeof data.bookmark === "string" ? data.bookmark : "",
        days: Number.isInteger(data.days) ? data.days & 127 : 0,
      });
    } catch { setTemporary(true); }
  }, [storageKey]);

  function update(patch: Partial<Progress>) {
    const next = { ...progress, ...patch };
    setProgress(next);
    try {
      if (next.bookmark || next.days) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      setTemporary(false);
    } catch { setTemporary(true); }
  }
  return <Reading.Provider value={{ progress, update, temporary }}>{children}</Reading.Provider>;
}

export function Resume({ links }: { links: { anchor: string; title: string }[] }) {
  const { progress } = useContext(Reading);
  const saved = links.find(item => item.anchor === progress.bookmark);
  const target = saved ?? links[0];
  if (!target) return null;
  return <a className={styles.resume} href={`#${target.anchor}`}>
    {saved ? `Продолжить с главы «${target.title}»` : "Начать чтение"} →
  </a>;
}

export function Bookmark({ anchor, title }: { anchor: string; title: string }) {
  const { progress, update, temporary } = useContext(Reading);
  const active = progress.bookmark === anchor;
  return (
    <div>
      <button className={styles.mark} type="button" aria-pressed={active} aria-label={`Закладка · ${title}`}
        onClick={() => update({ bookmark: active ? "" : anchor })}>
        {active ? "★ Убрать закладку" : progress.bookmark ? "☆ Перенести закладку сюда" : "☆ Поставить закладку"}
      </button>
      {active && <small role="status">{temporary ? "Только до закрытия страницы" : "Сохранено в этом браузере"}</small>}
    </div>
  );
}

export function Week() {
  const { progress: { days }, update, temporary } = useContext(Reading);
  const week = Array.from({ length: 7 }, (_, i) => i);
  const count = week.filter(i => days & (1 << i)).length;
  return (
    <div className={styles.week} role="group" aria-label="Мои семь дней">
      <p className="eyebrow">Мои семь дней</p>
      <p>Отмечайте дни, когда удалось попробовать упражнение.</p>
      <div className={styles.days}>
        {week.map(i => (
          <button key={i} type="button" aria-label={`День ${i + 1}`} aria-pressed={!!(days & (1 << i))}
            onClick={() => update({ days: days ^ (1 << i) })}>
            {days & (1 << i) ? "✓" : i + 1}
          </button>
        ))}
      </div>
      <p aria-live="polite">{count === 7 ? "Что вы заметили за неделю? Какой один шаг хочется сохранить?" : `Отмечено дней — ${count} из 7`}</p>
      <small>{temporary ? "Отметки доступны до закрытия страницы." : "Отметки сохраняются только в этом браузере."}</small>
    </div>
  );
}
