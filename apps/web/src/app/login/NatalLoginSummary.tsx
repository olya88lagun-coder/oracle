"use client";

import { useEffect, useState } from "react";
import { NATAL_REPORT_PRICE_KOPECKS } from "@oracle/core";
import { NATAL_CHAPTER_TITLES } from "@oracle/core/natal-report";
import { bookPreview, type BookPreview } from "@/components/natal/bookReturn";
import { BookCoverFace } from "@/components/natal/NatalBookCover";
import { BookCheckoutSteps } from "@/components/natal/BookCheckoutSteps";
import styles from "@/components/natal/BookCheckoutSteps.module.css";
import { sessionStore } from "@/lib/matrix-save";

export function NatalLoginSummary() {
  const [preview, setPreview] = useState<BookPreview | null>(null);
  useEffect(() => {
    setPreview(bookPreview(sessionStore()));
  }, []);

  return (
    <>
      <BookCheckoutSteps current={1} />
      <div className={styles.summary}>
        <BookCoverFace sign={preview?.sign} />
        <div>
          <strong>{NATAL_REPORT_PRICE_KOPECKS / 100} ₽ · без подписки</strong>
          <p>9 глав, дневник на неделю и PDF</p>
          {preview?.chapter && <p>Ваша глава — «{NATAL_CHAPTER_TITLES[preview.chapter]}»</p>}
        </div>
      </div>
      <p className="lead">При входе через VK деньги не списываются. Перед оплатой вы сможете проверить данные рождения. Готовая книга сохранится в «Моём портрете».</p>
    </>
  );
}
