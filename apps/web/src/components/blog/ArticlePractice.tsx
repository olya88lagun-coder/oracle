import { calculateCompatibility, calculateMatrix, personalYearOf } from "@oracle/core";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { COMPAT_PATH } from "@/lib/compat";
import { THREAD_PATH } from "@/lib/life-thread";
import { LILA_PATH } from "@/lib/lila-paths";
import { NATAL_PATH } from "@/lib/natal-paths";
import { DEMO_LILA_AI_CHAPTERS } from "@/server/lila-demo-ai";
import styles from "./ArticlePractice.module.css";

export function CycleExample() {
  const birth = { day: 13, month: 3, year: 1990 };
  const dots = [2025, 2026, 2027, 2028, 2029].map((year, index) => {
    const value = personalYearOf(birth, year);
    return { year, value, x: 22 + index * 64, y: 108 - value * 9 };
  });
  return (
    <figure className={styles.cycle}>
      <figcaption>Если день рождения 13 марта</figcaption>
      <svg viewBox="0 0 300 144" role="img" aria-label={dots.map(d => `${d.year} — личный год ${d.value}`).join(", ")}>
        <polyline points={dots.map(d => `${d.x},${d.y}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth="2" />
        {dots.map(({ year, value, x, y }) => (
          <g key={year} textAnchor="middle" fill="var(--ink)" fontSize="16">
            <circle cx={x} cy={y} r="14" stroke="var(--accent)" fill="var(--bg)" />
            <text x={x} y={y + 5}>{value}</text>
            <text x={x} y="136">{year}</text>
          </g>
        ))}
      </svg>
      <p>Высота точки показывает номер года. В «Нити» девятка для этой даты длится с 13 марта 2027 года по 12 марта 2028 года. Новый цикл начинается в день рождения, 13 марта 2028 года.</p>
    </figure>
  );
}

function PairExample() {
  const { people: [first, second], pair } = calculateCompatibility(
    { day: 15, month: 3, year: 1990 }, { day: 7, month: 11, year: 1985 },
  );
  return (
    <p>Для дат 15.03.1990 и 07.11.1985 центры дают {first.center} + {second.center} = {pair}.
      Попробуйте по очереди закончить фразу «Я чувствую, что мы команда, когда…».</p>
  );
}

function GuideExample() {
  // The path chapter begins with deterministic route facts. The article illustrates
  // how a player note becomes a reflection, so use the corresponding observation.
  const note = "Сравниваю свой темп с чужим.";
  const observations = DEMO_LILA_AI_CHAPTERS.find(chapter => chapter.id === "noticed")?.paragraphs ?? [];
  const paragraph = observations.find(text => text.includes(note)) ?? observations[0];
  return (
    <div className={styles.dialog}>
      <p><strong>Запись игрока, ход 2</strong>{note}</p>
      <p><strong>Из книги партии</strong>{paragraph}</p>
    </div>
  );
}

export function articlePractice(slug: string) {
  switch (slug) {
    case "liniya-deneg-v-matritse-sudby": {
      const m = calculateMatrix({ day: 29, month: 3, year: 1988 });
      return {
        title: "Как вы договариваетесь о цене?",
        example: <p>На схеме для 29.03.1988 в центре и у знака ₽ стоит одно число — {m.money}. Найдите эти две точки у себя.</p>,
        text: "Вспомните последнюю просьбу взять дополнительную работу. Что вы обсудили сразу, а о чём было трудно заговорить?",
        href: MATRIX_PATH, label: "Найти свою денежную линию",
      };
    }
    case "prednaznachenie-v-matritse-sudby": {
      const m = calculateMatrix({ day: 15, month: 6, year: 1990 });
      return {
        title: "Одно дело, три вопроса",
        example: <p>На дате 15.06.1990 получились три числа. Личное предназначение — {m.personal}, социальное — {m.social}, духовное — {m.spiritual}.</p>,
        text: "Выберите занятие, к которому возвращаетесь. Что вам в нём нравится? Кому пригодится результат? Ради чего вы продолжили бы через год?",
        href: MATRIX_PATH, label: "Рассчитать три предназначения",
      };
    }
    case "rasshifrovka-matritsy-sudby":
      return {
        title: "Прочитайте три точки своей схемы",
        example: <p>Начните слева с личности (A), перейдите в центр (E), затем посмотрите вниз на задачу (D).</p>,
        text: "Откройте описание одного аркана. Вспомните, когда вы узнали себя в описании, а когда поступили совсем иначе.",
        href: MATRIX_PATH, label: "Построить свою матрицу",
      };
    case "doma-v-natalnoy-karte":
      return {
        title: "В каком доме ваше Солнце?",
        example: <p>В примере выше Солнце в Рыбах, в десятом доме. Попробуйте найти те же две подписи на своей карте.</p>,
        text: "Введите дату, время и город рождения. В строке «Солнце» найдите номер дома и сверьте его с сектором на круге. Без точного времени можно посмотреть знак.",
        href: NATAL_PATH, label: "Рассчитать натальную карту",
      };
    case "devyatiletniy-tsikl-v-numerologii":
      return {
        title: "Когда начинается ваш новый цикл?",
        example: null,
        text: "Постройте «Нить» по дате рождения и найдите ближайший переход от 9 к 1. Какое дело вы хотели бы завершить к этому дню? С чего начнёте следующий год?",
        href: THREAD_PATH, label: "Построить свой график бесплатно",
      };
    case "lila-s-ii-provodnikom":
      return {
        title: "Как запись попадает в книгу Лилы",
        example: <GuideExample />,
        text: "Это фрагмент разбора вымышленной партии с ИИ. В примере можно проследить, как менялся вопрос игрока от хода к ходу.",
        href: `${LILA_PATH}/primer`, label: "Прочитать пример книги",
      };
    case "matritsa-sovmestimosti-rasshifrovka":
      return {
        title: "Как обсудить аркан пары «Мир»",
        example: <PairExample />,
        text: "Сравните ответы. Возможно, один вспомнит совместное решение, а другой — обычный вечер, когда вы вместе готовили ужин.",
        href: COMPAT_PATH, label: "Рассчитать совместимость по двум датам",
      };
    default:
      return null;
  }
}
