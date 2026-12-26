import { personalMonthsOf, type LifeThread, type ThreadChapterId } from "@oracle/core";
import { formatIsoDate } from "@/lib/report-offer";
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
    years: next ? `С ${formatIsoDate(next.start)} тема «${theme}» сменится темой «${YEAR_NAMES[next.value]}».${previous ? " В конце каждого описания есть вопрос о том же этапе девятью годами раньше." : ""}` : "",
    past: "Выберите одну фотографию из прошлого. Что в тот день казалось важным? Посмотрите, изменился ли ваш ответ, когда вы увидели, как всё сложилось.",
    periods: period ? `С ${period.fromYear} года идёт ваш ${period.index}-й период. Что с тех пор стало для вас проще, хотя раньше требовало усилий?${period.toYear ? ` Следующий период начнётся в день рождения в ${period.toYear} году.` : ""}` : "",
    rhythm: previous ? `Тема «${theme}» уже встречалась в ${previous.year} году. Если мысленно поставить рядом ${previous.year} и ${year.year} годы, какой выбор вы сделали бы иначе?` : "Отметьте на линии ближайший день рождения. Что вам хотелось бы попробовать к этой дате?",
    rules: "Выберите одно правило на ближайшую неделю. В конце недели вспомните момент, когда оно пригодилось или, наоборот, помешало.",
  };
  return { year, theme, months, notes, years: thread.years, cover: `thread-book/covers/year-${year.value}.jpg` };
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
  if (id === "periods") {
    let explained = false;
    return blocks.map((block) => ({
      ...block,
      paragraphs: block.paragraphs.map((p) => p.replace(/Период считается по дате рождения\./g, (sentence) => {
        if (explained) return "";
        explained = true;
        return sentence;
      }).replace(/ {2,}/g, " ").trim()).filter(Boolean),
    }));
  }
  if (id === "rhythm" && book) {
    const peak = book.years.find((item) => item.year >= book.year.year && item.value === 8);
    if (peak) return blocks.map((block) => ({
      ...block,
      paragraphs: block.paragraphs.map((p) => p.startsWith("Годы от ") && p.includes("«урожай»")
        ? `Выберите одно дело, которое важно для вас сегодня. Представьте, что на календаре ${formatIsoDate(peak.end)}, последний день года «урожая». Что вы сможете показать другому человеку? Готовую работу, первую запись в портфолио, ключ от своего дома? Запишите свой вариант и один шаг, который можно сделать на этой неделе.`
        : p),
    }));
  }
  if (id === "years" && book) return blocks.map((block) => yearReading(block, book));
  if (!book || id !== "now" || !calendarMatches(book, blocks)) return blocks;
  return blocks.map((block, i) => {
    if (i === 1 && block.paragraphs[0]?.includes("бесплатный расчёт")) {
      return { ...block, paragraphs: [practice[book.year.value] ?? questions[book.year.value] ?? "", "Посмотрите на даты в календаре. Какое дело вы уже наметили на ближайший месяц? Примерьте к нему тему этого отрезка."] };
    }
    const month = book.months[i - 2];
    if (!month) return block;
    const earlier = book.months.find((item) => item.value === month.value && item.index < month.index);
    const detail = earlier && revisit[month.value];
    const paragraphs = detail && block.paragraphs[0]?.startsWith("Число месяца снова")
      ? [`Сравните этот месяц с периодом ${earlier.dates}. ${detail}`]
      : block.paragraphs;
    return { heading: `${block.heading} · ${month.label}`, paragraphs };
  });
}

const practice: Record<number, string> = {
  1: "Представьте, что вы решили открыть своё дело и уже неделю выбираете название. Отложите список вариантов. Покажите одному человеку, что именно вы хотите для него сделать, и послушайте первый вопрос.",
  2: "Бывает, что двое ждут инициативы друг от друга. Если встреча всё время откладывается, предложите два удобных вечера. Так человеку будет проще сказать, что ему подходит.",
  3: "У вас в телефоне может лежать целая выставка, которую никто не видел. Выберите три снимка об одном дне и отправьте их тому, с кем хотелось бы этим днём поделиться.",
  4: "Если по понедельникам вы восстанавливаете в памяти ход работы, оставьте себе в пятницу короткую записку. На чём остановились? Какой файл открыть первым? Через неделю проверьте, легче ли стало начинать.",
  5: "Иногда за желанием сменить работу стоит тоска по живому общению. Попробуйте провести один рабочий день в компании коллег. Вечером отметьте, что изменилось в вашем отношении к тем же задачам.",
  6: "Когда дома звучит «давай помогу», планирование часто всё равно остаётся на одном человеке. Выберите одно общее дело и договоритесь, кто возьмёт его целиком, от списка покупок до ужина.",
  7: "Если вы в третий раз открываете отзывы об одном курсе, закройте вкладки на вечер. Запишите, какой навык вы хотите освоить, и попробуйте вводное задание. Что вам понравилось в самой работе?",
  8: "Перед разговором об оплате вспомните конкретную задачу, которую теперь решаете быстрее. Сколько времени это экономит команде? С такой историей легче объяснить, в чём выросла ценность вашей работы.",
  9: "Вспомните дело, которое давно почти готово. Что ещё нужно тому, кто ждёт результат? Сверьте с ним этот короткий список и договоритесь, когда передадите готовую работу.",
};

const revisit: Record<number, string> = {
  1: "Какой первый шаг оказался слишком большим? Попробуйте уложить новую попытку в двадцать минут.",
  2: "Кто тогда пошёл навстречу? Подумайте, что теперь можете предложить вы.",
  3: "Чей отклик особенно запомнился? Покажите этому человеку продолжение.",
  4: "Что из придуманного тогда порядка прижилось даже в загруженные дни?",
  5: "Какой эксперимент захотелось повторить? Оставьте в нём только то, что доставило удовольствие.",
  6: "Как изменилась ваша нагрузка после прошлой договорённости? Что пора обсудить заново?",
  7: "Какой вопрос за это время прояснился сам собой? Запишите, что ещё хочется узнать.",
  8: "Сравните два результата в одинаковых условиях. Что теперь даётся легче?",
  9: "К чему вы с тех пор не возвращались и по чему совсем не скучаете?",
};

const reflections: Record<number, string> = {
  1: "Что вы тогда впервые решились сделать самостоятельно? Какой опыт пригодится на новом старте?",
  2: "Вспомните человека, с которым было легко договориться. Что каждый из вас делал для этого?",
  3: "Какую свою идею вы тогда оставили при себе? Кому сегодня вы могли бы о ней рассказать?",
  4: "Какая привычка тех лет до сих пор экономит вам время?",
  5: "Вспомните одну перемену того времени. Что оказалось проще, чем вы представляли?",
  6: "Кто тогда заботился о вас? Вспомните конкретную мелочь, которую хотелось бы перенять.",
  7: "Когда вам было особенно хорошо наедине с собой? Найдётся ли для этого место сейчас?",
  8: "Каким своим достижением вы гордились? По каким признакам вы оценили бы его сегодня?",
  9: "С чем вы тогда попрощались? Чем постепенно заполнилось освободившееся время?",
};

function yearReading(block: Block, book: Book): Block {
  const match = /^(\d{4}) · год ([1-9])(?: ·|$)/.exec(block.heading ?? "");
  if (!match) return block;
  const year = book.years.find((item) => item.year === Number(match[1]) && item.value === Number(match[2]));
  if (!year || year.year <= book.year.year) return block;
  const past = book.years.find((item) => item.year === year.year - 9 && item.value === year.value);
  const action = practice[year.value];
  if (!action) return block;
  const paragraphs = block.paragraphs.map((p) =>
    p.replace(/Личный год считается от дня рождения (?:и идёт )?до следующего\./g, "").trim()
  ).filter(Boolean);
  const prompt = reflections[year.value];
  if (past && prompt) paragraphs.push(`${formatIsoDate(past.start)} — ${formatIsoDate(past.end)} · ${prompt}`);
  return { ...block, paragraphs: [action, ...paragraphs] };
}
