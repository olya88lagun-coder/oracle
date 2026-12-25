import { NATAL_REPORT_PRICE_KOPECKS } from "@oracle/core";
import type { NatalChart } from "@oracle/core/natal";
import Link from "next/link";
import type { ReactNode } from "react";
import { sunMoonAscSummary } from "@/lib/natal-copy";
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
  if (!chart.timeKnown) {
    return <p className={styles.hint}>Карта без времени рождения доступна бесплатно. Чтобы получить книгу с разбором домов и асцендента, укажите время рождения.</p>;
  }
  const house = chart.points.find(({ id }) => id === "sun")?.house;
  const { sun } = sunMoonAscSummary(chart);
  return (
    <aside className={styles.invite} aria-label="Персональный разбор">
      <p className={styles.label}>{sun}{house ? ` · ${house} дом` : ""}</p>
      <p className={styles.question}>{questions[(house ?? 0) - 1] ?? "Как вас видят другие и как вы ощущаете себя рядом с ними?"}</p>
      <p>В главе «Ядро» вы прочтёте, как в вашей карте связаны Солнце, Луна и асцендент.</p>
      <a className="button" href={`#${anchor}`}>К полному разбору{free ? "" : ` · ${natalPrice}`}</a>
    </aside>
  );
}

export function NatalShowcase({ free, onStart, children }: { free: boolean; onStart: () => void; children: ReactNode }) {
  return (
    <section className={styles.showcase} aria-label="Книга по вашей натальной карте">
      <div className={styles.copy}>
        <p className={styles.label}>Персональная книга · {free ? "Доступ владельца" : natalPrice}</p>
        <h2>Что ваша карта говорит о вас?</h2>
        <p>Почему на работе легко взять слово, а дома трудно попросить о помощи? В девяти главах вы увидите, как положения планет связаны с привычными решениями в отношениях, работе и деньгах.</p>
        <p>Вместе с разбором вы получите PDF с вашей картой и дневником на семь дней.</p>
        <button type="button" className="button" onClick={onStart}>Рассчитать карту бесплатно</button>
        <p className={styles.note}>Для книги нужно время рождения. {free ? "Для вас разбор бесплатный." : "Разовая покупка после расчёта, без подписки."}</p>
      </div>
      <div className={styles.preview}>
        {children}
        <Link href={NATAL_PATH + "/primer"}>Читать пример целиком →</Link>
      </div>
    </section>
  );
}
