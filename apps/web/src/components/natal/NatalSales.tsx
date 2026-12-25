import { NATAL_REPORT_PRICE_KOPECKS } from "@oracle/core";
import type { NatalChart } from "@oracle/core/natal";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { sunMoonAscSummary } from "@/lib/natal-copy";
import { NATAL_KEY_SUMMARIES } from "@oracle/content/natal-keys";
import { natalCoverPath } from "@/lib/natal-covers";
import { natalKeyId } from "@/lib/natal-texts";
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

export function NatalInvitation({ chart, anchor, free }: { chart: NatalChart; anchor: string; free: boolean }) {
  const invite = useRef<HTMLElement>(null);
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    const card = invite.current;
    const offer = document.getElementById(anchor);
    if (!card || !offer) return;
    const mobile = window.matchMedia("(max-width: 760px)");
    function update() {
      setFloating(mobile.matches && card!.getBoundingClientRect().bottom < 0 &&
        offer!.getBoundingClientRect().top > window.innerHeight);
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [anchor, chart]);
  if (!chart.timeKnown) {
    return <p className={styles.hint}>Карта без времени рождения доступна бесплатно. Чтобы получить книгу с разбором домов и асцендента, укажите время рождения.</p>;
  }
  const solar = chart.points.find(({ id }) => id === "sun");
  const house = solar?.house;
  const slug = solar && NATAL_KEY_SUMMARIES[natalKeyId("sun", solar.sign)]?.slug;
  const image = slug ? natalCoverPath(slug) : null;
  const { sun } = sunMoonAscSummary(chart);
  return (
    <aside ref={invite} className={styles.invite} aria-label="Персональный разбор">
      <a className={styles.edition} href={`#${anchor}`} aria-label={`Открыть описание книги. ${sun}`}>
        <span className={styles.cover} aria-hidden="true">
          <span className={styles.art} style={image ? { backgroundImage: `url("${image}")` } : undefined}>
            {!image && "☉"}
          </span>
          <span className={styles.bookTitle}>Натальная<br />карта</span>
          <span className={styles.signature}>{sun}</span>
        </span>
      </a>
      <p className={styles.label}>{sun}{house ? ` · ${house} дом` : ""}</p>
      <p className={styles.question}>{questions[(house ?? 0) - 1] ?? "Как вас видят другие и как вы ощущаете себя рядом с ними?"}</p>
      <p>В главе «Ядро» вы прочтёте, как в вашей карте связаны Солнце, Луна и асцендент. Внутри — 9 глав и дневник на неделю. Книгу можно скачать в PDF.</p>
      <a className="button" href={`#${anchor}`}>К полному разбору{free ? "" : ` · ${natalPrice}`}</a>
      {floating && <a className={`button ${styles.floating}`} href={`#${anchor}`}>Полный разбор{free ? "" : ` · ${natalPrice}`}</a>}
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
        <a className="button" href={NATAL_PATH + "/primer"} target="_blank" rel="noopener">Посмотреть пример книги ↗</a>
        <p className={styles.note}>Карту можно рассчитать бесплатно. Книгу вы сможете заказать отдельно после расчёта с точным временем рождения.</p>
      </div>
      <div className={styles.preview}>{children}</div>
    </section>
  );
}
