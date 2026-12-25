"use client";

import { useRef, useState, type ReactNode } from "react";

export function BookPages({ labels, children }: { labels: string[]; children: ReactNode[] }) {
  const [page, setPage] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const last = labels.length - 1;

  function go(next: number) {
    if (next < 0 || next > last || next === page) return;
    setPage(next);
    const reader = top.current;
    if (reader && reader.getBoundingClientRect().top < 0) {
      reader.scrollIntoView({ block: "start" });
      reader.focus({ preventScroll: true });
    }
  }

  return (
    <div ref={top} tabIndex={-1} className="lv-reader" role="region" aria-label="Книга Лилы"
      onKeyDown={(e) => {
        if (e.altKey || e.metaKey || e.ctrlKey) return;
        if (e.key === "ArrowRight") go(page + 1);
        if (e.key === "ArrowLeft") go(page - 1);
      }}>
      <nav aria-label="Оглавление">
        {labels.map((label, i) => (
          <button type="button" key={label} aria-label={label} aria-current={page === i ? "page" : undefined} onClick={() => go(i)}>
            {i ? <><span>0{i}</span><span className="lv-label"> {label}</span></> : "Обложка"}
          </button>
        ))}
      </nav>
      <div className="lv-paper" key={page}
        onTouchStart={(e) => {
          const finger = e.touches[0];
          touch.current = finger && e.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          const end = e.changedTouches[0];
          if (!end || !start) return;
          const dx = end.clientX - start.x;
          if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(end.clientY - start.y)) go(page + (dx < 0 ? 1 : -1));
        }}>
        {children[page]}
        {page === 0 && <button className="lv-open" type="button" aria-label="Открыть первую главу" onClick={() => go(1)} />}
      </div>
      <div className="lv-controls">
        <button type="button" disabled={!page} onClick={() => go(page - 1)}>← Назад</button>
        <span aria-live="polite">{page ? `Глава ${page} / ${last}` : "Обложка"}</span>
        <button type="button" onClick={() => go(page === last ? 0 : page + 1)}>{page === last ? "В начало" : page ? "Дальше →" : "Читать →"}</button>
      </div>
    </div>
  );
}
