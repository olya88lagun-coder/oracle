"use client";

import Image from "next/image";
import Link from "next/link";
import { SOLAR_PATH } from "@/app/natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import { useRef, useState } from "react";

const links = [
  ["Матрица судьбы", "/matrica-sudby", "расчёт дата рождения"],
  ["Совместимость", "/sovmestimost", "пара отношения"],
  ["Таро", "/taro", "значения расклады"],
  ["Карта дня", "/taro/karta-dnya", "таро сегодня"],
  ["Натальная карта", "/natalnaya-karta", "астрология"],
  ["Соляр на год", SOLAR_PATH, "соляр 2027 рассчитать расчёт расчет бесплатно по дате рождения день рождения ко дню рождения солнечное возвращение солнца натальная карта"],
  ["Затмения 2027", ECLIPSE_PATH, "затмение солнечное лунное солнечные лунные коридор затмений когда календарь даты в году года натальная карта"],
  ["Лила", "/lila", "игра намерение"],
  ["Луна сегодня", "/luna-segodnya", "фаза"],
  ["Лунный календарь", "/lunnyy-kalendar", "луна"],
  ["Нумерология", "/numerologiya", "числа судьбы"],
  ["Блог и статьи", "/blog", "библиотека"],
] as const;

export function findHomeLinks(query: string) {
  const terms = query.trim().toLocaleLowerCase("ru").split(/\s+/);
  return links.filter(([title, , keywords]) => {
    const text = `${title} ${keywords}`.toLocaleLowerCase("ru");
    return terms.every(term => text.includes(term));
  });
}

export function HomeObservatoryNav() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  function open(isSearch: boolean) {
    setSearch(isSearch); setQuery("");
    dialog.current?.showModal();
  }
  const found = findHomeLinks(query);
  return <>
    <header className="obs-home-header">
      <div className="obs-home-nav">
        <Link href="/" className="obs-brand"><Image src="/oracle-mark.svg" width={34} height={34} alt="" unoptimized/><span>Твой <em>Оракул</em></span></Link>
        <nav className="obs-main-links" aria-label="Основная навигация"><a href="#practices">Все практики</a><a href="#today">Сегодня</a><Link href="/sovmestimost">Для двоих</Link><Link href="/blog">Библиотека</Link></nav>
        <div className="obs-nav-actions">
          <button type="button" className="obs-icon-button" aria-label="Поиск практики" onClick={()=>open(true)}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4" strokeLinecap="round"/></svg></button>
          <Link className="obs-account" href="/portret">♙ Мой портрет</Link>
          <button className="obs-icon-button obs-menu" type="button" aria-label="Открыть меню" onClick={()=>open(false)}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round"/></svg></button>
        </div>
      </div>
    </header>
    <nav className="obs-bottomnav" aria-label="Быстрая навигация">
      <a href="#" aria-current="page"><i aria-hidden="true">⌂</i>Главная</a><a href="#today"><i aria-hidden="true">☽</i>Сегодня</a><a href="#practices"><i aria-hidden="true">✧</i>Практики</a><Link href="/blog"><i aria-hidden="true">▤</i>Библиотека</Link><Link href="/portret"><i aria-hidden="true">♙</i>Портрет</Link>
    </nav>
    <dialog ref={dialog} className="obs-nav-dialog" aria-labelledby="obs-nav-title">
      <div className="obs-dialog-head"><h2 id="obs-nav-title">{search?"Поиск по практикам":"Разделы"}</h2><button type="button" className="obs-icon-button" aria-label="Закрыть" onClick={()=>dialog.current?.close()}>×</button></div>
      {search&&<label className="obs-search-label">Название или тема<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Например, отношения"/></label>}
      <ul>{found.map(([title,href])=><li key={href}><Link href={href} prefetch={href === ECLIPSE_PATH || href === SOLAR_PATH ? false : null} onClick={()=>dialog.current?.close()}>{title}<span aria-hidden="true">→</span></Link></li>)}</ul>
      {found.length===0&&<p>Не нашли практику. Попробуйте другой запрос.</p>}
      <Link className="obs-dialog-account" href="/portret" onClick={()=>dialog.current?.close()}>Мой портрет →</Link>
    </dialog>
  </>;
}
