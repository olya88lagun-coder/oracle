import { BookSpread } from "@/components/natal/BookSpread";
import { noteStep, useStepView } from "@/components/natal/bookSteps";
import bookStyles from "@/components/natal/BookSpread.module.css";
import { bookAction } from "@/lib/natal-funnel";
import { useState, type ReactNode } from "react";
import { NATAL_CHAPTER_IDS } from "@oracle/core/natal-report";
import type { City } from "@oracle/geo";
import { NatalBookCover } from "@/components/natal/NatalBookCover";
import { NatalReportOffer } from "@/components/natal/NatalReportOffer";
import { natalPrice } from "@/components/natal/NatalSales";
import { BODY_NAMES, NOTICE_EARLY, SIGN_NAMES, sunMoonAscSummary } from "@/lib/natal-copy";
import type { NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import type { BookTopicId } from "@/components/natal/bookTopics";
import type { calculateSolarReturn } from "./solar-return";
import { theme } from "./content";
import { SolarWheel } from "./SolarWheel";
import s from "./solar.module.css";

export type Reading = {
  input: NatalInput;
  year: number;
  choice?: ZoneChoice;
  place: City;
  demo: boolean;
  topic?: BookTopicId | null;
  result: Extract<ReturnType<typeof calculateSolarReturn>, { kind: "ok" }>;
};

type Props = {
  reading: Reading;
  selector: ReactNode;
  signedIn: boolean;
  enabled: boolean;
  free: boolean;
  excerpts: string[];
  book: boolean;
  open: (book: boolean) => void;
  back: (edit: boolean) => void;
};

function SunPosition({ reading }: { reading: Reading }) {
  const [birth, setBirth] = useState(false);
  const { input, place, result } = reading;
  const chart = birth ? result.natal : result.solar;
  const house = birth ? result.natalHouse : result.solarHouse;
  const sensitive = birth ? result.sensitive.natalHouse : result.sensitive.solarHouse;
  const label = birth ? "Карта рождения" : "Соляр " + reading.year;
  const sun = chart.points.find(p => p.id === "sun")!;
  const degree = Math.floor(sun.degree * 60);
  return <div className={s.dial}>
    <div className={s.toggle} role="group" aria-label="Показать карту">
      <button aria-pressed={!birth} onClick={() => setBirth(false)}>Соляр {reading.year}</button>
      <button aria-pressed={birth} onClick={() => setBirth(true)}>При рождении</button>
    </div>
    <SolarWheel chart={chart} house={house} label={label} />
    <div aria-live="polite">
      <p>{birth ? input.city.name : place.name} · {house}-й дом{sensitive && " · на границе"}</p>
      <p className={s.caption}>Солнце · {SIGN_NAMES[sun.sign]} {Math.floor(degree / 60)}° {String(degree % 60).padStart(2, "0")}′</p>
    </div>
  </div>;
}

function ChapterPreview({ reading }: { reading: Reading }) {
  const { natal, bookChapter, natalHouse, solarHouse } = reading.result;
  if (!bookChapter) return null;
  const detail = bookChapter.houseDetails.find(item => item.house === solarHouse);
  const summary = sunMoonAscSummary(natal);
  return <div className={s.chapter}>
    {detail ? <>
      <p>В карте рождения {detail.house}-й дом начинается в знаке «{SIGN_NAMES[detail.cuspSign]}». Его управитель — {BODY_NAMES[detail.ruler]}.{detail.rulerHouse && " В вашей карте это " + detail.rulerHouse + "-й дом."}</p>
      <p>{bookChapter.id === "love"
        ? "В книге можно сопоставить этот дом с Венерой и подумать, что для вас особенно ценно в близких отношениях."
        : "В книге разберём, как связаны три темы вашей карты рождения — доход, повседневная работа и профессиональные цели."}</p>
    </> : <>
      <p>{summary.sun} · {summary.moon} · {summary.ascendant}</p>
      <p>{natalHouse === solarHouse
        ? "В соляре и при рождении Солнце занимает один и тот же дом. В главе «Ядро» можно посмотреть, как его положение сочетается с Луной и асцендентом."
        : "В соляре Солнце занимает " + solarHouse + "-й дом, а при рождении — " + natalHouse + "-й. В главе «Ядро» можно разобрать тему «" + theme(natalHouse).title + "» в вашей карте рождения."}</p>
    </>}
  </div>;
}

function Compare({ reading }: { reading: Reading }) {
  const { place, result: { previous, year, solarHouse, sensitive } } = reading;
  if (!previous) return null;
  const uncertain = previous.sensitive || sensitive.solarHouse;
  const same = previous.solarHouse === solarHouse;
  return <section className={s.compare}>
    <div>
      <p className={s.brow}>Два соляра · {place.name}</p>
      <h2>{uncertain ? "Сравнение лет" : same ? "Что повторяется" : "Что изменилось"}</h2>
      {uncertain ? <p>При небольшом сдвиге времени рождения дом может измениться. Уточните время, прежде чем сравнивать эти годы.</p>
        : same ? <p>В обеих картах Солнце занимает один и тот же дом. Вспомните, что в этой сфере за год стало для вас проще, а что вы хотите попробовать иначе.</p>
        : <p>В соляре на {previous.year} год в центре внимания — {theme(previous.solarHouse).focus}. В {year} году — {theme(solarHouse).focus}. Что из прошлого опыта пригодится вам сейчас?</p>}
      <p className={s.caption}>Для сравнения оба соляра рассчитаны для одного города.</p>
    </div>
    <ol>{[previous, { year, solarHouse, sensitive: sensitive.solarHouse }].map(cycle =>
      <li key={cycle.year}><span>{cycle.year}</span><div><b>{cycle.solarHouse}-й дом</b><p>{cycle.sensitive ? "Граница домов" : theme(cycle.solarHouse).title}</p></div></li>)}</ol>
  </section>;
}

export function SolarResult({ reading, selector, signedIn, enabled, free, book, excerpts, open, back }: Props) {
  const { input, place, demo, year, choice, result } = reading;
  const { local, natal, solar, natalHouse, solarHouse, sensitive, bookChapter } = result;
  const selection = useState<BookTopicId | null>(reading.topic ?? null);
  const invitation = useStepView<HTMLElement>("solar_invitation", demo || free || book || !enabled || !bookChapter);
  const t = theme(solarHouse);
  const moon = solar.points.find(p => p.id === "moon")!;
  const date = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(local.date + "T12:00:00Z"));
  const person = input.date.split("-").reverse().join(".") + " · " + input.time + " · " + input.city.name;
  const price = free ? "Бесплатно для вас" : natalPrice;
  const chapter = bookChapter ? NATAL_CHAPTER_IDS.indexOf(bookChapter.id) + 1 : 0;
  const edit = <button className={s.link} onClick={() => back(true)}>{demo ? "Ввести свои данные" : "Изменить данные"}</button>;

  if (enabled && book && bookChapter) return <div className={s.wrap}>
    <div className={s.nav}><button className={s.link} onClick={() => open(false)}>← К соляру</button>{edit}</div>
    <section className={bookStyles.reader}>
      <p className={s.brow}>{demo ? "Пример книги" : "Соляр " + year + " · " + t.title}</p>
      <h1>Натальная книга</h1>
      <p>9 глав о вашей карте рождения, дневник на неделю и PDF. Прогноз на год в книгу не входит.</p>
      <BookSpread chapter={bookChapter} house={bookChapter.id === "core" ? natalHouse : solarHouse}
        source="solar" free={free} demo={demo} chart={natal} selection={selection} excerpts={excerpts}>
        <details><summary>Как связаны соляр и эта глава?</summary><ChapterPreview reading={reading} /></details>
      </BookSpread>
      <div className={bookStyles.controls}>
        <div className={s.actions}>
          {demo ? <button className={s.gold} onClick={() => back(true)}>Рассчитать для себя →</button>
            : <a className={s.gold} href="#solar-order" onClick={() => bookAction("solar", "to_order", demo, free)}>К оформлению · {price}</a>}
          <a href="/natalnaya-karta/primer" onClick={() => noteStep("solar_example", demo || free)} className={s.link} target="_blank" rel="noopener noreferrer">Весь пример ↗</a>
        </div>
        <p className={s.caption}>{!free && "Разовая покупка · " + price + ". "}{demo && "Сейчас вы смотрите пример. Для заказа введите свои данные."}</p>
      </div>
    </section>
    {!demo && <NatalReportOffer anchor="solar-order" chart={natal} input={input} choice={choice ?? null}
      selection={selection} solar={{ year, place, chapter }} free={free}
      state={signedIn ? { kind: "buy" } : { kind: "guest" }} />}
  </div>;

  return <div className={s.wrap}>
    <div className={s.nav}><button className={s.link} onClick={() => back(false)}>← К расчёту</button>{edit}</div>
    <header className={s.resultHero}>
      <p className={s.brow}>{demo ? "Пример · Соляр" : "Ваш соляр"}</p>
      {selector}
      <h1>{date} · {local.time}</h1>
      <p>{place.name} · местное время</p>
    </header>
    <section className={s.interpret}>
      <SunPosition key={year} reading={reading} />
      <div>
        <p className={s.brow}>Солнце · {solarHouse}-й дом</p>
        {sensitive.solarHouse || sensitive.natalHouse ? <div className={s.warn}>
          <h2>Солнце у границы домов</h2>
          <p>Если изменить время рождения на пять минут, может измениться дом Солнца {sensitive.solarHouse && sensitive.natalHouse ? "в обеих картах" : sensitive.solarHouse ? "в соляре" : "в карте рождения"}. Сначала проверьте время.</p>
          <button className={s.link} onClick={() => back(true)}>Уточнить время →</button>
        </div> : null}
        {!sensitive.solarHouse && <>
          <h2>{t.title}</h2>
          <p>{t.reading}</p>
          <div className={s.question}><p className={s.brow}>Вопрос для себя</p><p>{t.question}</p></div>
          <details className={s.excerpt}><summary>Что попробовать на этой неделе</summary><p>{t.practice}</p></details>
        </>}
        {demo && <button className={s.gold} onClick={() => back(true)}>Рассчитать для себя →</button>}
      </div>
    </section>
    <Compare reading={reading} />
    {enabled && bookChapter && <aside ref={invitation} id="solar-bridge" tabIndex={-1} className={s.bridge}>
      <div className={s.mini}><NatalBookCover chart={natal} compact /></div>
      <div>
        <p className={s.brow}>Натальная книга · Глава {chapter}</p>
        <h2>{bookChapter.title}</h2>
        <p>{t.bridge}</p>
      </div>
      <div>
        <button className={s.gold} onClick={() => { bookAction("solar", "book_open", demo, free); open(true); }}>Заглянуть в книгу →</button>
        <p className={s.caption}>9 глав · PDF · {price}</p>
      </div>
    </aside>}
    <div className={s.faq}>
      <details><summary>Как связаны соляр и карта рождения?</summary>
        <p>{demo ? "Пример расчёта" : "Данные рождения"} · {person}</p>
        <p>На обеих схемах Солнце занимает одну и ту же точку зодиака. Границы домов зависят от времени и места. При рождении Солнце попало в {natalHouse}-й дом, в соляре на {year} год — в {solarHouse}-й.</p>
        <p>Система домов соляра — {solar.houses?.system === "porphyry" ? "Порфирий. На высоких широтах асцендент особенно чувствителен к минуте рождения" : "Плацидус"}. Расчётное время округлено до минуты.</p>
        {input.date < "1930-01-01" && <p>{NOTICE_EARLY}</p>}
      </details>
      <details><summary>Луна и асцендент соляра</summary>
        <p>Луна · {SIGN_NAMES[moon.sign]} · {moon.house}-й дом. Обратите внимание на то, что даёт вам чувство спокойствия в сфере «{theme(moon.house!).title}».</p>
        {solar.ascendant && <p>Асцендент · {SIGN_NAMES[solar.ascendant.sign]}. Это знак, который восходил на востоке в момент соляра. {sensitive.ascendant && "При сдвиге времени рождения на пять минут знак может измениться."}</p>}
      </details>
    </div>
  </div>;
}
