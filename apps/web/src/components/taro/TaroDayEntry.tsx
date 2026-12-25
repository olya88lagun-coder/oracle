"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readDayCard, TARO_DAY_KEY } from "@/lib/taro-day";
import { TARO_DAY_PATH } from "@/lib/taro-paths";
import type { CatalogCard } from "@/lib/taro-catalog";

// Только чтение существующей карты дня. Выбор и записи остаются на отдельной странице.
export function TaroDayEntry({ cards }: { cards: readonly CatalogCard[] }) {
  const [slug, setSlug] = useState<string | null>(null);
  useEffect(() => {
    const refresh = () => {
      try { setSlug(readDayCard(window.localStorage, new Date())); }
      catch { setSlug(null); }
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === TARO_DAY_KEY) refresh();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const saved = cards.find((card) => card.slug === slug);

  return (
    <section className="matrix-wrap taro-home-day" aria-labelledby="taro-home-day-title">
      <Link href={TARO_DAY_PATH} className="taro-home-day__art" aria-label={saved ? "Открыть свою карту дня" : "Перейти к выбору карты дня"}>
        {saved ? (
          <Image src={saved.image} alt="" width={277} height={480} unoptimized />
        ) : (
          <div className="taro-home-day__fan" aria-hidden="true">
            {[0, 1, 2].map((index) => <Image key={index} src="/taro/rubashka.webp" alt="" width={277} height={415} unoptimized />)}
          </div>
        )}
      </Link>
      <div className="taro-home-day__copy">
        <h2 id="taro-home-day-title">{saved ? "Ваша карта дня" : "Ваш ежедневный ритуал"}</h2>
        {saved ? (
          <><p className="taro-home-day__name">{saved.name}</p><p>Карта уже вытянута. Вернитесь к её образу, действию и вопросу для себя до полуночи по Москве.</p></>
        ) : (
          <p>Выберите одну из трёх закрытых карт. Получите образ дня, небольшое действие и вопрос для размышления. Карта сохранится в этом браузере до полуночи по Москве.</p>
        )}
        <Link className="button button--lavender" href={TARO_DAY_PATH}>{saved ? "Вернуться к карте дня" : "Выбрать карту дня"}</Link>
      </div>
    </section>
  );
}
