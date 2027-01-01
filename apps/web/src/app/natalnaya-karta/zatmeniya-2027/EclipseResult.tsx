import { bookAction } from "@/lib/natal-funnel";
import { natalChapterOutline } from "@oracle/core/natal-report";
import { NatalBookCover } from "@/components/natal/NatalBookCover";
import { natalPrice } from "@/components/natal/NatalSales";
import { NatalReportOffer } from "@/components/natal/NatalReportOffer";
import { NATAL_PATH } from "@/lib/natal-paths";
import { NOTICE_EARLY } from "@/lib/natal-copy";
import type { OfferTopicId } from "@/lib/natal-offer-topics";
import { EVENTS, type Eclipse } from "./calendar";
import { recommend, THEMES, type Reading } from "./reading";
import { Wheel } from "./Wheel";
import s from "./eclipse.module.css";

const CHAPTER_QUESTIONS = [
  "Какая часть вашего характера заметна сразу, а что видят только близкие?",
  "Как вы формулируете свои мысли и о чём вам легче написать, чем сказать вслух?",
  "Что для вас значит близость и как при этом сохранить личную свободу?",
  "Что помогает вам решиться на первый шаг и отстаивать свои интересы?",
  "Какая работа даёт вам чувство устойчивости и за что вы хотите получать признание?",
  "Когда вам стоит попробовать новое, а когда помогает привычный порядок?",
  "Какие привычные реакции вы замечаете, когда сталкиваетесь с переменами?",
];

type Props = {
  event: Eclipse;
  reading: Reading;
  signedIn: boolean;
  demo: boolean;
  free: boolean;
  enabled: boolean;
  excerpts: string[];
  book: boolean;
  topic?: OfferTopicId | null;
  select: (event: Eclipse) => void;
  open: (book: boolean) => void;
  back: (edit: boolean) => void;
};

export function EclipseResult({ event, reading, signedIn, demo, free, enabled, excerpts, book, topic, select, open, back }: Props) {
  const { chart, hits, input, choice } = reading;
  const index = EVENTS.findIndex(item => item.id === event.id);
  const { house, lon, label, sensitive } = hits[index]!;
  const turn = (by: number) => select(EVENTS[(index + by + EVENTS.length) % EVENTS.length]!);
  const person = (demo ? "Пример · " : "") + input.date.split("-").reverse().join(".") + ", " + input.time + " · " + input.city.name;
  const switcher = <div className={s.switcher}>
    <button aria-label="Предыдущее затмение" onClick={() => turn(-1)}>‹</button>
    <span aria-live="polite">{event.moon ? "Лунное" : "Солнечное"} затмение · {event.date}</span>
    <button aria-label="Следующее затмение" onClick={() => turn(1)}>›</button>
  </div>;
  const nav = <div className={s.toolbar}>
    <button onClick={() => back(false)}>← Календарь затмений</button>
    <button onClick={() => back(true)}>{demo ? "Ввести свои данные" : "Изменить данные"}</button>
  </div>;
  if (!house || !chart.houses) {
    return <div className={s.wrap}>{nav}
      <div className={s.unknown}>
        {switcher}
        <h1>{event.kind} затмение</h1>
        <p>{event.date} · {event.max.slice(11,16)} мск</p>
        <p>Положение {event.moon ? "Луны в полнолуние" : "Солнца в новолуние"} — {label}.</p>
        <p>За сутки границы домов меняются. Чтобы определить ваш дом, уточните местное время рождения в записи о рождении или у близких.</p>
        <button className="button button--lavender" onClick={() => back(true)}>Уточнить время рождения</button>
      </div>
    </div>;
  }

  const [title, description, question, practice] = THEMES[house - 1]!;
  const hint = recommend(chart, house);
  const price = free ? "Бесплатно для вас" : natalPrice;
  const outline = natalChapterOutline(chart);
  const chapter = hint.number ?? 1;
  if (book && enabled) {
    return <div className={s.wrap}>
      <div className={s.toolbar}>
        <button onClick={() => open(false)}>← К моему результату</button>
        <span>{demo ? "Пример книги" : event.date + " · " + house + "-й дом"}</span>
      </div>
      <section className={s.sales}>
        <div className={s.stage}><NatalBookCover chart={chart} /></div>
        <div>
          <p className={s.kicker}>✦　Персональный разбор</p>
          <h1>Натальная книга</h1>
          <p>9 глав о вашей карте рождения, дневник на 7 дней и PDF, который останется у вас.</p>
          <div className={s.extract}>
            <p className={s.kicker}>Глава {chapter}</p>
            <h2>{outline[chapter - 1]!.title}</h2>
            <p>{hint.number ? CHAPTER_QUESTIONS[chapter - 1] : "Начните с Солнца, Луны и асцендента. Как ваши чувства сочетаются с тем, как вас видят окружающие?"}</p>
            {excerpts[chapter-1] && <details>
              <summary>Прочитать отрывок</summary>
              <p>Пример на вымышленных данных · 7 марта 1990, Москва</p>
              <p>{excerpts[chapter-1]}</p>
              <a href={NATAL_PATH + "/primer"} target="_blank" rel="noopener noreferrer">Весь пример книги ↗</a>
            </details>}
          </div>
          <div className={s.actions}>
            {demo
              ? <button className="button" onClick={() => back(true)}>Рассчитать для себя　→</button>
              : <a className="button" href="#eclipse-order" onClick={() => bookAction("eclipse", "to_order", demo, free)}>К оформлению · {price}</a>}
            <a className={s.text} href={demo ? "#sample-contents" : "#eclipse-order-chapters"}>Все 9 глав</a>
          </div>
          <p className={s.caption}>{demo && "Сейчас вы смотрите пример. "}{!free && "Разовая покупка · " + price + ". "}Книга посвящена карте рождения. Прогноз затмений в неё не входит.</p>
        </div>
      </section>
      {demo ? <div className={s.faq} id="sample-contents">
        <h2>Содержание книги</h2>
        <p>{person}</p>
        <ol>{outline.map(item => <li key={item.id}>{item.title}</li>)}</ol>
        <a href={NATAL_PATH + "/primer"} target="_blank" rel="noopener noreferrer">Посмотреть полный пример ↗</a>
      </div> : <NatalReportOffer
        anchor="eclipse-order" chart={chart} input={input} choice={choice} free={free}
        initialTopic={topic === undefined ? hint.topic : topic}
        eclipse={{ id: event.id, chapter: hint.number }}
        state={signedIn ? { kind: "buy" } : { kind: "guest" }}
      />}
    </div>;
  }
  return <div className={s.wrap}>
    {nav}
    <div className={s.reading}>
      {switcher}
      <div className={s.dial}>
        <Wheel longitude={lon} house={house} houses={chart.houses} />
        <span>{label}</span>
        <p>{person}</p>
      </div>
      <section className={s.words} aria-live="polite">
        <p className={s.kicker}>✦　Затмение {house === 2 ? "во" : "в"} {house}-м доме</p>
        <h1>{title}</h1>
        <p>{description}</p>
        {sensitive && <p className={s.warn}>Разница в пять минут может изменить дом. Проверьте время рождения.</p>}
        {input.date < "1930-01-01" && <p>{NOTICE_EARLY}</p>}
        <div className={s.ponder}><p className={s.kicker}>Вопрос для себя</p><p>{question}</p></div>
      </section>
    </div>
    {enabled && <aside className={s.bridge}>
      <div className={s.mini}><NatalBookCover chart={chart} compact /></div>
      <div className={s.why}>
        <p className={s.kicker}>Натальная книга{hint.number && " · Глава " + hint.number}</p>
        <h2>{hint.title}</h2>
        <p>{hint.reason}</p>
      </div>
      <div className={s.tease}>
        <button type="button" className="button" onClick={() => { bookAction("eclipse", "book_open", demo, free); open(true); }}>Заглянуть в книгу　→</button>
        <p>9 глав · PDF · {price}</p>
      </div>
    </aside>}
    <div className={s.faq}>
      <details><summary>Как получился этот результат?</summary>
        <p>{event.kind} затмение, максимум {event.date} в {event.max.slice(11,16)} мск. Точка {event.moon ? "полнолуния" : "новолуния"} ({label}) попала в {house}-й дом. Система домов — {chart.houses.system === "placidus" ? "Плацидус" : "Порфирий"}. Совпадение по дому само по себе не означает соединения с планетой.</p>
      </details>
      <details><summary>Что можно попробовать сегодня?</summary><p>{practice}</p></details>
    </div>
  </div>;
}
