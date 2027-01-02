import { NATAL_REPORT_PRICE_KOPECKS } from "@oracle/core";
import type { NatalChart } from "@oracle/core/natal";
import { bookAction } from "@/lib/natal-funnel";
import { noteStep, useStepView } from "./bookSteps";
import type { BookSelection } from "./bookTopics";
import { BookExampleLink } from "./BookExample";
import { BookSpread } from "./BookSpread";
import { chapterForSun } from "./firstPage";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { sunMoonAscSummary } from "@/lib/natal-copy";
import { NatalBookCover } from "./NatalBookCover";
import { NATAL_PATH } from "@/lib/natal-paths";
import styles from "./NatalSales.module.css";

export const natalPrice = `${NATAL_REPORT_PRICE_KOPECKS / 100} ₽`;

const questions = [
  "Что вы решаете показать при первой встрече, а что оставляете на потом?",
  "За какую работу вам труднее всего назвать свою цену?",
  "Когда вам легче написать о важном, чем сказать вслух?",
  "Какие семейные привычки вы хотите сохранить в своём доме?",
  "Какое занятие вы бы выбрали, даже если никто не увидит результат?",
  "Что вы первым делом вычёркиваете из своего дня, когда дел слишком много?",
  "В каких решениях вы ждёте первого шага от партнёра?",
  "Что вам нужно обсудить, прежде чем доверить кому-то общие деньги?",
  "Когда в последний раз вы меняли мнение после разговора с другим человеком?",
  "За какую часть своей работы вам особенно хочется получить признание?",
  "Какую роль вы берёте на себя, когда друзья собираются что-то сделать вместе?",
  "Какие решения вам легче принять, когда удаётся побыть в тишине?",
];

export function NatalInvitation({ chart, anchor, free, excerpts, selection }: {
  chart: NatalChart;
  anchor: string;
  free: boolean;
  excerpts?: string[];
  selection?: BookSelection;
}) {
  const invite = useRef<HTMLElement>(null);
  const invitation = useStepView<HTMLHeadingElement>("natal_invitation", free || !chart.timeKnown);
  const [expanded, setExpanded] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const open = () => {
    if (!expanded) bookAction("natal", "book_open", false, free);
    setExpanded(!expanded);
    if (expanded) toggle.current?.focus();
  };
  useEffect(() => {
    if (expanded) {
      page.current?.focus({ preventScroll: true });
      page.current?.scrollIntoView({ block: "start" });
    }
  }, [expanded]);
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    const card = invite.current;
    const offer = document.getElementById(anchor);
    if (!card || !offer) return;
    const mobile = window.matchMedia("(max-width: 760px)");
    const wheel = card.closest(".natal-result")?.querySelector(".natal-result__details");
    function update() {
      setFloating(mobile.matches && (wheel ?? card)!.getBoundingClientRect().bottom < 0 && card!.getBoundingClientRect().bottom < 0 &&
        offer!.getBoundingClientRect().top > window.innerHeight);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [anchor, chart, expanded]);
  if (!chart.timeKnown) {
    return <p className={styles.hint}>Карта без времени рождения доступна бесплатно. Чтобы получить книгу с разбором домов и асцендента, укажите время рождения.</p>;
  }
  const house = chart.points.find(({ id }) => id === "sun")?.house;
  const { sun } = sunMoonAscSummary(chart);
  return (
    <aside ref={invite} className={styles.invite} aria-label="Персональный разбор">
      <a className={styles.edition} href={`#${anchor}`} aria-label={`К оформлению Натальной книги. ${sun}`}
        onClick={() => noteStep("natal_order_intent", free)}>
        <NatalBookCover chart={chart} compact />
      </a>
      <div className={styles.inviteCopy}>
        <p className={styles.label}>{sun}{house ? ` · ${house} дом` : ""}</p>
        <h3 ref={invitation}>От карты — к вашей книге</h3>
        <p>{questions[(house ?? 0) - 1] ?? "Как вас видят другие и как вы ощущаете себя рядом с ними?"}</p>
        <p>9 глав о характере, отношениях, работе и других темах вашей карты, дневник на неделю и PDF.</p>
        <p className={styles.invitePrice}>{free ? "Бесплатно для вас" : `${natalPrice} · разовая покупка`}</p>
      </div>
      <div className={styles.inviteActions}>
        <button ref={toggle} className="button" type="button" onClick={open} aria-expanded={expanded}>
          {expanded ? "Свернуть страницу" : "Заглянуть в мою книгу →"}
        </button>
        <BookExampleLink className={styles.inviteExample} source="natal" skip={free}
          topic={selection?.[0]} chapter={chapterForSun(chart).id}>Посмотреть пример книги</BookExampleLink>
      </div>
      {expanded && <div className={styles.inside} ref={page} tabIndex={-1} role="region" aria-label="Первая страница Натальной книги">
        <BookSpread selection={selection} chart={chart} excerpts={excerpts} source="natal" chapter={chapterForSun(chart)} house={house} free={free} />
        <div className={styles.inviteActions}>
          <a className="button" href={`#${anchor}`} onClick={() => bookAction("natal", "to_order", false, free)}>
            К оформлению{free ? "" : ` · ${natalPrice}`}
          </a>
          <button className={styles.close} type="button" onClick={open}>Вернуться к карте</button>
        </div>
      </div>}
      {floating && <a className={`button ${styles.floating}`} href={`#${anchor}`} onClick={() => noteStep("natal_order_intent", free)}>Полный разбор{free ? "" : ` · ${natalPrice}`}</a>}
    </aside>
  );
}

export function NatalShowcase({ free, children }: { free: boolean; children: ReactNode }) {
  return (
    <section className={styles.showcase} aria-label="Книга по вашей натальной карте">
      <div className={styles.copy}>
        <p className={styles.label}>Персональная книга · 9 глав и PDF</p>
        <h2>А что всё это значит именно для вас?</h2>
        <p>Почему на работе легко взять слово, а дома трудно попросить о помощи? Как вы выбираете партнёра и что помогает вам решиться на перемены?</p>
        <p>В книге мы свяжем положения планет в вашей карте с привычными решениями в отношениях, работе и деньгах. В конце — дневник наблюдений на семь дней.</p>
        <p className={styles.price}>{free ? "Для вас разбор бесплатный." : <><strong>{natalPrice}</strong> · Разовая покупка без подписки</>}</p>
        <a className="button" href={NATAL_PATH + "/primer"} onClick={() => noteStep("natal_precalc_example", free)} target="_blank" rel="noopener">Посмотреть пример книги ↗</a>
        <p className={styles.note}>Карту можно рассчитать бесплатно. Книгу вы сможете заказать отдельно после расчёта с точным временем рождения.</p>
      </div>
      <div className={styles.preview}>{children}</div>
    </section>
  );
}
