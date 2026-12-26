"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function StudyMatrixViewport({ children }: { children: ReactNode }) {
  const id = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const [zoomed, setZoomed] = useState(false);

  useLayoutEffect(() => {
    const box = viewport.current;
    if (box) box.scrollLeft = zoomed ? (box.scrollWidth - box.clientWidth) / 2 : 0;
  }, [zoomed]);

  return (
    <div className="study-matrix__drawing">
      <div className="study-matrix__controls">
        <button type="button" className="button button--ghost" aria-controls={id} onClick={() => setZoomed(!zoomed)}>
          {zoomed ? "Показать схему целиком" : "Увеличить схему"}
        </button>
        {zoomed && <span>Листайте схему влево и вправо</span>}
      </div>
      <div id={id} ref={viewport} className="study-matrix__viewport" data-zoomed={zoomed}
        role="region" aria-label="Схема точек матрицы" tabIndex={zoomed ? 0 : undefined}>
        {children}
      </div>
    </div>
  );
}
