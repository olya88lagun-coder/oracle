"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import type { City } from "@oracle/geo";
import { LILA_INTENTION_MAX_CHARS, parseBirthDate } from "@oracle/core";
import { EclipseLink } from "@/components/natal/EclipseLink";
import { CityField } from "@/components/natal/CityField";
import { parseHomeBirthInput } from "@/components/HomeDateStart";
import { reachGoal } from "@/lib/analytics";
import { writeLilaDraft } from "@/lib/lila-draft";
import { sessionStore } from "@/lib/matrix-save";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { addSeenCard, pickCardIndex, readDayCard, writeDayCard } from "@/lib/taro-day";
import { writeHomeHandoff } from "./observatory-handoff";
import "@/app/home-observatory.css";

const practices = {
  matrix: { label: "Матрица", title: "Матрица судьбы", heading: "Откройте свою матрицу", desc: "Три ключевые позиции по дате рождения.", symbol: "◇", image: "/practices/matrix.webp", color: "#e8b778" },
  compat: { label: "Для двоих", title: "Совместимость", heading: "Исследуйте отношения", desc: "Две даты рождения — один общий символ пары.", symbol: "♡", image: "/practices/compat.webp", color: "#e6a8b8" },
  natal: { label: "Натальная карта", title: "Натальная карта", heading: "Ваша карта рождения", desc: "Планеты, дома и аспекты в момент рождения.", symbol: "✳", image: "/practices/natal.webp", color: "#a9bcf0" },
  lila: { label: "Лила", title: "Лила", heading: "Начните путешествие", desc: "Сформулируйте вопрос или намерение, с которым хотите войти в игру.", symbol: "✦", image: "/practices/lila.webp", color: "#e7a76b" },
  taro: { label: "Таро", title: "Таро", heading: "Что подскажет образ?", desc: "Выберите карту или подходящий расклад.", symbol: "◊", image: "/practices/tarot.webp", color: "#d5a7e6" },
  moon: { label: "Луна", title: "Луна", heading: "Откройте ритм Луны", desc: "Лунные сутки, фазы и коллекционные гравюры.", symbol: "☽", image: "/images/moon/moon-surface.webp", color: "#c7d1ea" },
} as const;
type Key = keyof typeof practices;
const routes: readonly [Key, number, number][] = [["matrix",50,8],["taro",86,28],["lila",86,69],["natal",50,88],["moon",14,69],["compat",14,28]];
type Card = { slug: string; name: string; thumb: string; question: string; path: string };
type Mode = "day" | "spread" | "library";
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const css = (values: Record<string, string | number>) => values as CSSProperties;
const getStorage = () => { try { return window.localStorage; } catch { return null; } };

export function HomeObservatory({ cards }: { cards: readonly Card[] }) {
  const router = useRouter();
  const [key, setKey] = useState<Key>("matrix");
  const [paused, setPaused] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [beam, setBeam] = useState<Key>("matrix");
  const [matrixDate, setMatrixDate] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [unknown, setUnknown] = useState(false);
  const [cityText, setCityText] = useState("");
  const [city, setCity] = useState<City | null>(null);
  const [intention, setIntention] = useState("");
  const [question, setQuestion] = useState("");
  const [mode, setMode] = useState<Mode>("day");
  const [picked, setPicked] = useState<{ index: number; card: Card } | null>(null);
  const [error, setError] = useState("");
  const [maxDate, setMaxDate] = useState<string>();
  const [portal, setPortal] = useState<{ x: number; y: number } | null>(null);
  const [ready, setReady] = useState(false);
  const work = useRef<HTMLElement>(null);
  const orbit = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const navigating = useRef(false);
  const p = practices[key];
  const beamRoute = routes.find(([id]) => id === beam)!;

  useEffect(() => {
    const now = new Date();
    setMaxDate(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`);
    const saved = readDayCard(getStorage(), now);
    const card = cards.find(c => c.slug === saved);
    if (card) setPicked({ index: 1, card });
    setReady(true);
    return () => clearTimeout(timer.current);
  }, [cards]);

  function scrollToWork(focus = false) {
    if (window.matchMedia("(max-width:730px)").matches) work.current?.scrollIntoView({ behavior: reduced() || paused ? "instant" : "smooth", block: "start" });
    if (focus) work.current?.focus({ preventScroll: true });
  }

  function signal(next: Key) { setBeam(next); setPulse(n => n + 1); }
  function choose(next: Key) {
    setKey(next); setError(""); signal(next);
    clearTimeout(timer.current);
    if (window.matchMedia("(max-width:730px)").matches) timer.current = setTimeout(() => scrollToWork(true), reduced() || paused ? 0 : 320);
  }
  function go(path: string, target?: HTMLElement) {
    if (navigating.current) return;
    navigating.current = true; clearTimeout(timer.current);
    if (key !== "matrix") reachGoal("home_practice_click", { practice: key === "taro" ? "tarot" : key, area: "observatory" });
    function navigate() {
      router.push(path);
      // Если навигация не состоялась (например, сеть недоступна), не оставляем экран закрытым.
      timer.current = setTimeout(() => { navigating.current = false; setPortal(null); }, 4500);
    }
    if (paused || reduced()) { navigate(); return; }
    const rect = target?.getBoundingClientRect();
    setPortal({ x: rect ? rect.left + rect.width/2 : window.innerWidth/2, y: rect ? rect.top + rect.height/2 : window.innerHeight/2 });
    timer.current = setTimeout(navigate, 300);
  }
  function matrixStart(target?: HTMLElement) {
    setError("");
    const iso = parseHomeBirthInput(matrixDate, new Date());
    if (matrixDate.trim() && !iso) {
      setError("Проверьте дату рождения: не раньше 1900 года и не в будущем.");
      document.getElementById("home-birth-date")?.focus();
      return;
    }
    if (iso && !prepareMatrixHandoff(sessionStore(), iso)) {
      setError("Не удалось передать дату. Откройте калькулятор из списка практик.");
      return;
    }
    reachGoal("home_matrix_start", { mode: iso ? "handoff" : "calculator" });
    go("/matrica-sudby", target);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const button = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | undefined;
    const valid = (value: string) => Boolean(parseBirthDate(value, new Date()));
    let ok = true, path = "";
    if (key === "matrix") { matrixStart(button); return; }
    if (key === "compat") {
      if (!valid(a) || !valid(b)) { setError("Проверьте обе даты рождения."); return; }
      ok = writeHomeHandoff("compat", { a, b }); path = "/sovmestimost";
    } else if (key === "natal") {
      if (!valid(date) || !city || (!unknown && !time)) { setError("Укажите дату, время и выберите город из списка."); return; }
      ok = writeHomeHandoff("natal", { date, time, unknownTime: unknown, city }); path = "/natalnaya-karta";
    } else if (key === "lila") {
      if (!intention.trim()) { setError("Сформулируйте своё намерение."); return; }
      ok = writeLilaDraft({ text: intention.trim(), theme: "" }); path = "/lila/igra";
    } else if (key === "taro") {
      ok = !question.trim() || writeHomeHandoff("spread", { question: question.trim() }); path = "/taro/rasklady/tri-karty";
    }
    if (!ok) { setError("Не удалось передать данные в этой вкладке. Откройте практику из списка ниже."); return; }
    if (path) go(path, button);
  }
  function draw(index: number) {
    if (!ready || picked || !cards.length) return;
    const storage = getStorage(), now = new Date(), saved = readDayCard(storage, now);
    const existing = cards.find(c => c.slug === saved);
    const card = existing ?? cards[pickCardIndex(cards.length)]!;
    writeDayCard(storage, now, card.slug); addSeenCard(storage, card.slug);
    if (!existing) reachGoal("taro_draw");
    setPicked({ index, card });
  }

  function dateField(id: string, label: string, value: string, update: (v: string) => void) {
    return <div className="work-field"><label htmlFor={id}>{label}</label><input id={id} type="date" min="1900-01-01" max={maxDate} value={value} onChange={e => { update(e.target.value); setError(""); }} required /></div>;
  }
  return (
    <section className={`oracle-observatory${paused ? " paused" : ""}`} aria-label="Обсерватория практик">
      <div className="hero-inner wrap">
        <div className="hero-intro">
          <p className="eyebrow">Пространство самопознания</p>
          <h1>Иногда нужен<br />другой <em>взгляд.</em></h1>
          <p className="lead">Откройте символы, которые помогают увидеть себя, отношения и жизненные вопросы с новой стороны.</p>
          {key==="matrix" && <a href="/matrica-sudby" className="primary obs-short-start" onClick={e=>{e.preventDefault();matrixStart(e.currentTarget);}}>Рассчитать матрицу бесплатно</a>}
        </div>
        <div className="observatory" ref={orbit} data-key={key} style={css({"--accent":p.color})}>
          <div className="stars" aria-hidden="true">{Array.from({length:56},(_,i)=><i key={i} className="star" style={css({left:`${(i*37.17)%100}%`,top:`${(i*23.91)%100}%`,width:i%6===0?2:1,height:i%6===0?2:1,"--d":`${3+i%6}s`,"--delay":`${-i%7}s`})}/>)}</div>
          <div className="observatory-heading"><strong>Выберите свою практику</strong><span>Нажмите на медальон и начните практику</span></div>
          <button type="button" className="motion" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?"▶ Продолжить":"Ⅱ Пауза"}</button>
          <div className="astro">
            <div className="ring" aria-hidden="true"/><div className="ticks" aria-hidden="true"/><div className="wave-ring" aria-hidden="true"/><div className="ring r2" aria-hidden="true"/><div className="ring r3" aria-hidden="true"/><div className="orbit" aria-hidden="true"/><div className="orbit two" aria-hidden="true"/><div className="core" aria-hidden="true"/><div className="sphere" aria-hidden="true"/>
            <div className="matrix-geometry" aria-hidden="true"><div className="diamond"/><div className="square"/><span className="matrix-center">✧</span>{[[49,3],[49,95],[3,49],[95,49]].map(([x,y])=><i key={`${x}-${y}`} style={css({"--x":`${x}%`,"--y":`${y}%`})}/>)}</div>
            <div className="secondary-sphere" aria-hidden="true"/>
            <div className="tarot-symbol" aria-hidden="true">{[0,1,2].map(i=><Image key={i} src="/taro/rubashka.webp" width={70} height={120} alt="" unoptimized/>)}</div>
            <div className="natal-wheel" aria-hidden="true"/><div className="lila-piece" aria-hidden="true"/><div className="rotator" aria-hidden="true"/><div className="rotator second" aria-hidden="true"/>
            <div key={pulse} className={`beam${pulse?" impulse":""}`} style={css({"--beam-angle":Math.atan2(beamRoute[2]-50,beamRoute[1]-50)*180/Math.PI+"deg","--beam-length":Math.hypot(beamRoute[1]-50,beamRoute[2]-50)+"%"})} aria-hidden="true"/>
            {routes.map(([id,x,y],i)=><button key={id} type="button" className="node" data-node={id} style={css({left:`${x}%`,top:`${y}%`,"--wave-delay":`${i*1.98}s`})} aria-pressed={key===id} aria-controls="observatory-workbench" aria-label={`Выбрать ${practices[id].title}`} onClick={()=>choose(id)} onPointerEnter={e=>{if(e.pointerType==="mouse")signal(id);}}><span className="gem" aria-hidden="true">{practices[id].symbol}</span><span className="label">{practices[id].label}</span></button>)}
          </div>
          <div key={key} className={`selection${pulse?" arrive":""}`} aria-live="polite">
            <Image src={p.image} alt="" width={68} height={53} unoptimized/><div><strong>{p.title}</strong><small>{p.desc}</small></div><button type="button" onClick={()=>scrollToWork(true)} aria-label={`Начать: ${p.title}`}>Начать →</button>
          </div>
        </div>
        <section className="workbench" id="observatory-workbench" ref={work} aria-labelledby="work-title" tabIndex={-1}>
          <button className="work-switch" type="button" onClick={()=>orbit.current?.scrollIntoView({behavior:reduced()?"instant":"smooth",block:"center"})}>↑ Выбрать другую практику</button>
          <div className="work-head"><p className="eyebrow">{p.title}</p><span className="price">Бесплатно</span></div>
          <div className="work-content" key={key}>
          <h2 id="work-title">{p.heading}</h2><p className="description">{p.desc}</p>
          {key === "natal" && <EclipseLink placement="observatory" />}
          {key==="matrix" && <form className="work-form" onSubmit={submit}><div className="inline-form"><div className="work-field"><label htmlFor="home-birth-date">Дата рождения</label><input id="home-birth-date" type="text" inputMode="numeric" autoComplete="bday" maxLength={10} placeholder="дд.мм.гггг" value={matrixDate} aria-invalid={!!error} onChange={e=>{setMatrixDate(e.target.value);setError("");}}/></div><a href="/matrica-sudby" className="primary obs-matrix-link" onClick={e=>{e.preventDefault();matrixStart(e.currentTarget);}}>Рассчитать матрицу бесплатно</a><button type="submit" className="primary obs-short-matrix">Рассчитать матрицу →</button></div><p className="fine">Бесплатно · без регистрации</p></form>}
          {key==="compat" && <form className="work-form" onSubmit={submit}><div className="form-fields">{dateField("observatory-a","Ваша дата рождения",a,setA)}{dateField("observatory-b","Дата рождения партнёра",b,setB)}</div><button className="primary" type="submit">Рассчитать совместимость →</button><p className="fine">Бесплатно · без регистрации</p></form>}
          {key==="natal" && <form className="work-form" onSubmit={submit}><div className="form-fields">{dateField("observatory-natal-date","Дата рождения",date,setDate)}<div className="work-field"><label htmlFor="observatory-time">Время рождения</label><input id="observatory-time" type="time" value={time} disabled={unknown} required={!unknown} onChange={e=>setTime(e.target.value)}/></div><div className="full"><CityField value={cityText} selected={city} error={null} onTextChange={v=>{setCityText(v);setCity(null);}} onSelect={v=>{setCity(v);setCityText(v.name);}}/></div></div><label className="unknown"><input type="checkbox" checked={unknown} onChange={e=>setUnknown(e.target.checked)}/> Не знаю точное время рождения</label><button className="primary" type="submit">Построить натальную карту →</button><p className="fine">Бесплатно · уточните данные перед расчётом</p></form>}
          {key==="lila" && <form className="work-form" onSubmit={submit}><div className="work-field"><label htmlFor="observatory-intent">Моё намерение</label><textarea id="observatory-intent" rows={2} required maxLength={LILA_INTENTION_MAX_CHARS} placeholder="Например, хочу лучше понять, куда двигаться дальше…" value={intention} onChange={e=>setIntention(e.target.value)}/></div><button className="primary" type="submit">Начать игру Лила →</button><p className="fine">Можно начать бесплатно · без регистрации</p></form>}
          {key==="taro" && <><div className="modebar" role="group" aria-label="Практики Таро">{([["day","Карта дня"],["spread","Расклад"],["library","Значения"]] as const).map(([id,name])=><button type="button" key={id} aria-pressed={mode===id} onClick={()=>{setMode(id);setError("");}}>{name}</button>)}</div>{mode==="day"?<><div className="draw-row"><div className="draw-cards">{[0,1,2].map(i=><button type="button" key={i} className={`draw-card${picked?.index===i?" revealed":""}`} aria-label={picked?.index===i?`Карта: ${picked.card.name}`:`Выбрать карту ${i+1}`} disabled={!!picked || !ready} onClick={()=>draw(i)}><span className="draw-inner"><Image src="/taro/rubashka.webp" alt="" width={57} height={83} unoptimized/>{picked?.index===i&&<Image className="face" src={picked.card.thumb} alt={picked.card.name} width={57} height={83} unoptimized/>}</span></button>)}</div><div className="draw-result" aria-live="polite">{picked?<><strong>{picked.card.name}</strong>{picked.card.question}</>:"Нажмите на одну из трёх карт, чтобы открыть её образ."}</div></div><button className="primary" disabled={!picked} onClick={e=>{if(picked)go(readDayCard(getStorage(),new Date())===picked.card.slug?"/taro/karta-dnya":picked.card.path,e.currentTarget);}}>Рассмотреть карту →</button></>:mode==="spread"?<form className="work-form" onSubmit={submit}><div className="work-field"><label htmlFor="observatory-question">Ваш вопрос (необязательно)</label><textarea id="observatory-question" rows={2} maxLength={200} placeholder="Что мне важно понять в этой ситуации?" value={question} onChange={e=>setQuestion(e.target.value)}/></div><button className="primary" type="submit">Начать расклад →</button></form>:<><p className="description">Исследуйте символы и значения 78 карт в справочнике.</p><button className="primary" onClick={e=>go("/taro#znacheniya",e.currentTarget)}>Открыть энциклопедию →</button></>}</>}
          {key==="moon" && <div className="moon-actions"><button type="button" onClick={e=>go("/luna-segodnya",e.currentTarget)}><i aria-hidden="true">☽</i>Луна сегодня<small>Фаза и символ дня →</small></button><button type="button" onClick={e=>go("/lunnyy-kalendar",e.currentTarget)}><i aria-hidden="true">☷</i>Лунный календарь<small>Посмотреть месяц →</small></button></div>}
          {error&&<p className="work-error" id={key==="matrix"?"home-date-error":undefined} role="alert">{error}</p>}
          </div>
        </section>
      </div>
      {portal&&<div className="obs-portal" style={css({"--px":portal.x+"px","--py":portal.y+"px"})} aria-hidden="true"/>}
    </section>
  );
}

