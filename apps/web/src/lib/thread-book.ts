import { personalMonthsOf, type LifeThread, type ThreadChapterId } from "@oracle/core";
import { YEAR_NAMES } from "./life-thread-curve";

const questions: Record<number, string> = {
  1: "Какую идею вы давно носите с собой? Попробуйте сделать её черновик за один вечер.",
  2: "С кем вы ждёте важного разговора? Запишите одну просьбу, которую хочется произнести вслух.",
  3: "Вспомните, о чём вы увлечённо рассказывали другу. Что из этого хочется показать ещё кому-то?",
  4: "Какое дело приходится каждый раз начинать с поисков? Соберите всё для него в одном месте.",
  5: "Что хочется изменить? Прежде чем менять работу или привычный уклад, попробуйте один день прожить по-новому.",
  6: "Какую заботу вы взяли на себя по привычке? Обсудите дома, как её можно разделить.",
  7: "О каком решении вы уже спросили всех вокруг? Запишите свой ответ до следующего разговора.",
  8: "Какой результат вы перестали замечать? Сравните то, что получается сегодня, с первой попыткой.",
  9: "Какое незавершённое дело всплывает каждый понедельник? Решите, что будет для вас достаточной точкой.",
};

export function threadBook(thread: LifeThread) {
  const year = thread.years.find((item) => item.year === thread.currentYear);
  if (!year) return null;
  const months = personalMonthsOf(thread.birth, year).map((month) => ({
    ...month,
    label: YEAR_NAMES[month.value],
    dates: [month.start, month.end].map((date) => date.slice(5).split("-").reverse().join(".")).join(" — "),
  }));
  const next = thread.years.find((item) => item.year === year.year + 1);
  const previous = thread.years.find((item) => item.year === year.year - 9);
  const period = thread.periods.find((item) => year.year >= item.fromYear && (item.toYear === null || year.year < item.toYear));
  const theme = YEAR_NAMES[year.value];
  const notes: Record<ThreadChapterId, string> = {
    now: questions[year.value] ?? "",
    years: next ? `В ${year.year} году ваша тема — «${theme}», в ${next.year} году — «${YEAR_NAMES[next.value]}». Возьмите один план и посмотрите, что в нём хочется сохранить при такой смене акцента.` : "",
    past: "Откройте фотографии за один из этих годов. Какой обычный день вам было приятно вспомнить? Начните с него.",
    periods: period ? `Ваша точка на длинной линии — период № ${period.index}. Он начался в ${period.fromYear} году. Что с тех пор стало для вас проще, хотя раньше требовало усилий?` : "",
    rhythm: previous ? `Тема «${theme}» уже встречалась в ${previous.year} году. Если мысленно поставить рядом ${previous.year} и ${year.year} годы, какой выбор вы сделали бы иначе?` : "Отметьте на линии ближайший день рождения. Что вам хотелось бы попробовать к этой дате?",
    rules: "Выберите одно правило на ближайшую неделю. В конце недели вспомните момент, когда оно пригодилось или, наоборот, помешало.",
  };
  return { year, theme, months, notes };
}

export type Book = NonNullable<ReturnType<typeof threadBook>>;

// One set of engraved motifs for the browser and PDF. Coordinates in a 320 × 100 sky.
export const emblems: Record<ThreadChapterId, string> = {
  now: "M160 18 L165 43 L186 50 L165 56 L160 82 L155 56 L134 50 L155 43 Z M145 35 L175 65 M145 65 L175 35",
  years: "M133 72 L145 52 L157 59 L174 35 L185 39 M174 35 L171 46 M174 35 L163 36 M133 78 H187 M145 72 V61 M157 72 V65 M174 72 V51",
  past: "M174 24 C129 24 128 78 169 76 C191 74 194 51 181 42 C179 68 143 54 174 24 Z M135 80 H184 M141 85 H166",
  periods: "M160 20 L190 50 L160 80 L130 50 Z M160 29 L181 50 L160 71 L139 50 Z M160 20 V80 M130 50 H190",
  rhythm: "M130 48 Q145 18 160 48 T190 48 M130 57 Q145 27 160 57 T190 57 M130 66 Q145 36 160 66 T190 66",
  rules: "M138 73 V42 Q138 22 160 22 Q182 22 182 42 V73 Z M146 73 V43 Q146 30 160 30 Q174 30 174 43 V73 M160 40 L163 50 L171 52 L163 54 L160 64 L157 54 L149 52 L157 50 Z M133 78 H187 M128 83 H192",
};

export const horizon = [
  "M0 39 L27 51 L50 43 L79 64 L92 57 L122 77 M198 77 L222 55 L238 62 L272 35 L300 49 L320 39",
  "M0 60 Q30 45 72 72 T144 83 M176 83 Q204 91 241 68 T320 59",
  "M0 74 Q31 57 80 80 T162 90 Q200 96 260 76 T320 70",
  "M0 78 Q31 61 80 84 T162 94 Q200 100 260 80 T320 74",
];
export const stars = Array.from({ length: 42 }, (_, i) => ({
  x: 4 + (i * 79) % 312, y: 5 + (i * i * 13 + i * 3) % 68, r: i % 5 ? 0.45 : 1,
})).filter(({ x }) => Math.abs(x - 160) > 40);

type Block = { heading?: string; paragraphs: readonly string[] };

// The stored year can differ from today's year. Never attach links to an unrelated set of months.
export function calendarMatches(book: Book, blocks: readonly Block[]) {
  return blocks.length === 14 && blocks[1]?.heading?.startsWith(`${book.year.year} ·`) &&
    blocks.slice(2).every((block) => Boolean(block.heading));
}

export function readingBlocks(id: ThreadChapterId, blocks: readonly Block[], book: Book | null) {
  if (!book || id !== "now" || !calendarMatches(book, blocks)) return blocks;
  return blocks.map((block, i) => {
    if (i === 1 && block.paragraphs[0]?.includes("бесплатный расчёт")) {
      return { ...block, paragraphs: ["Личный месяц начинается в день с тем же числом, что и ваш день рождения, с поправкой на короткие месяцы. Выберите в календаре отрезок, на который у вас уже есть планы."] };
    }
    const month = book.months[i - 2];
    if (!month) return block;
    const earlier = book.months.find((item) => item.value === month.value && item.index < month.index);
    const prompt = earlier
      ? `Вернитесь к датам ${earlier.dates}. Что из того, что вы тогда пробовали, хочется повторить по-своему?`
      : undefined;
    return { heading: `${block.heading} · ${month.label}`, paragraphs: prompt ? [...block.paragraphs, prompt] : block.paragraphs };
  });
}
