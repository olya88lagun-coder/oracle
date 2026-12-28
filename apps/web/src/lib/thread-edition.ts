import { buildThreadReport } from "@oracle/content/thread-report";
import { numerologyText } from "@oracle/content/numerology";
import { foldToNine, type LifeThread, type ThreadYear } from "@oracle/core";
import type { StoredThreadChapter } from "@oracle/db";
import { formatIsoDate as date } from "@/lib/report-offer";
import { threadBook, readingBlocks, type Book } from "./thread-book";
import { themes } from "./thread-themes";
import { pluralRu } from "./plural";

const theme = (value: number) => themes[value]!;
const range = (y: Pick<ThreadYear, "start" | "end">) => `${date(y.start)} — ${date(y.end)}`;
const block = (heading: string, ...paragraphs: string[]) => ({ heading, paragraphs });

const memories = [
  "Какое решение вы тогда впервые приняли сами? Что из того, чему пришлось учиться с нуля, пригодилось позже?",
  "С кем было легко договориться? Вспомните, на что тогда согласились вы и в чём вам пошли навстречу.",
  "Кому вы впервые показали свою работу или рассказали о мечте? Как на вас повлияла реакция этого человека?",
  "Что из привычного порядка тех лет до сих пор экономит вам время? От какого правила вы с облегчением отказались?",
  "Вспомните одну перемену. Что казалось самым трудным до неё и что на самом деле потребовало больше всего сил?",
  "Кто тогда заботился о вас? Вспомните конкретную мелочь, которую вам хотелось бы перенять.",
  "Какой вопрос занимал вас в то время? Что в ответе стало понятно только спустя несколько лет?",
  "Каким достижением вы гордились? Попробуйте оценить его по сегодняшним меркам. Что бы вы теперь учли дополнительно?",
  "Что тогда закончилось? Иногда вместе с утомительной обязанностью исчезает приятная часть жизни, например общение с коллегами. По чему вы скучаете больше всего?",
];

const longView = [
  "Вспомните, когда вы впервые настояли на своём, хотя окружающие ожидали другого выбора. Какую помощь вы тогда охотно приняли бы? Когда вместе с помощью за вас пытаются решить, чего вам хотеть, даже хорошее предложение бывает трудно принять.",
  "Со временем в паре или команде меняются роли. Если раньше один учился у другого, спустя годы оба могут претендовать на решающий голос. В каком вопросе вы до сих пор ждёте разрешения того, чьё мнение когда-то было главным?",
  "Между желанием что-то сказать и готовностью показать свою работу могут пройти годы. Вспомните, с кем вам легко говорить о том, что вы создаёте. Возможно, именно с этого круга людей вам захочется начать.",
  "Некоторые решения служат годами. Когда-то вы выбрали определённый график, потому что он давал стабильность. Как понять, что он по-прежнему вам подходит? Вспомните, как прошла неделя, когда вы могли распоряжаться временем самостоятельно.",
  "Переезд и смена работы хорошо видны со стороны. Гораздо труднее заметить, как вы учитесь выбирать, от чего можно отказаться. По чему вы уже умеете отличить интерес к новому от желания поскорее уйти из трудной ситуации?",
  "Забота меняется вместе с теми, кто нам дорог. Когда-то близкому нужна была ежедневная помощь, а теперь ему может быть важнее возможность решать самому. Как вы узнаёте, сколько вашего участия он хочет сегодня?",
  "Сначала мы учимся у тех, кому доверяем. Позже появляются собственные наблюдения, которые расходятся с чужими выводами. Какой вопрос вам теперь особенно интересно исследовать самостоятельно?",
  "Понимание успеха с годами меняется. Когда-то ориентиром могла быть сумма дохода, позднее — возможность самому выбирать проекты. От чего вы готовы отказаться ради того, что цените сейчас?",
  "Иногда трудно понять, закончился ли интерес к делу или просто накопилась усталость. Вспомните, к какой части работы хотелось возвращаться после отдыха. Что вы охотно передали бы другому даже в самый удачный день?",
];

// Вопросы связывают короткий цикл с большим периодом, не обещая событий.
const bridges = [
  "Какой первый шаг можно сделать, не отказываясь от того, что вы уже успели построить?",
  "Какая договорённость помогла бы распределить усилия на этом этапе, сохранив ваше право на собственный выбор?",
  "Какую часть опыта этого большого периода хочется выразить словами или показать через работу?",
  "Какой порядок помог бы поддерживать важное для вас направление, даже когда наступает загруженная неделя?",
  "Какую небольшую перемену можно испытать, не разрушая то, что в большом периоде даёт вам опору?",
  "Что в вашей долгосрочной задаче требует участия других людей, а что остаётся вашей личной ответственностью?",
  "Какой вопрос об этом этапе вашей жизни пока остаётся открытым? Что помогло бы получить более ясный ответ?",
  "По каким двум признакам, кроме денег, можно оценить, что усилия в большом периоде действительно дают результат?",
  "Что из начатого в этом большом периоде уже выполнило свою задачу и может уступить место следующему шагу?",
];

function edition(thread: LifeThread, book: Book) {
  const { year, months, years } = book;
  const item = (y: number) => years.find(v => v.year === y);
  const periodAt = (y: number) => thread.periods.find(p => p.fromYear <= y && (p.toYear === null || y < p.toYear))!;
  const current = periodAt(year.year);
  const now = theme(year.value);
  const last = item(year.year - 9);
  const combined = current.value === year.value
    ? `В этом году число ${year.value} совпадает с числом большого периода. На ближайший год и на более долгий срок можно рассмотреть одну тему — ${now.aim}. Это повод сравнить масштабы решений, а не предсказание событий.`
    : `С ${date(item(current.fromYear)!.start)} идёт большой период с числом ${current.value}. Его тема — ${theme(current.value).aim}.`;
  const connection = current.value === year.value
    ? "Выберите одно небольшое действие из главы ниже, которое можно повторять в течение года. Через месяц посмотрите, стало ли оно помощью для более долгой цели или пока остаётся отдельной задачей."
    : `${bridges[year.value - 1]} Запишите один конкретный пример, учитывая тему большого периода. В конце личного года проверьте, изменилось ли ваше отношение к этому решению.`;
  const yearHeader = (y: ThreadYear) => `${range(y)} · личный год ${y.value}`;
  const calendar = months.map(m => {
    const earlier = months.find(v => v.index < m.index && v.value === m.value);
    const text = earlier ? `Вспомните отрезок ${range(earlier)}. ${theme(m.value).revisit}` : theme(m.value).month;
    const match = earlier ? "" : m.value === year.value && m.value === current.value
      ? "Числа месяца, года и периода совпали. Посмотрите, как большая тема проявляется в одном обычном дне."
      : m.value === year.value ? "Это число совпадает с числом вашего года. Удобный момент свериться с тем, что вы хотели изменить в его начале."
      : m.value === current.value ? `Та же тема у вашего большого периода с ${date(item(current.fromYear)!.start)}. Что вы сейчас сделали бы иначе, чем тогда?`
      : "";
    return block(`${range(m)} · ${m.value} · ${m.label}`, ...[text, match].filter(Boolean));
  });
  const future = years.filter(y => y.year > year.year).slice(0, 7).map(y => {
    const previous = item(y.year - 9);
    const p = periodAt(y.year);
    const paragraphs = [...theme(y.value).future];
    if (p.fromYear === y.year) {
      paragraphs.push(`В этот же день начинается новый большой период с числом ${p.value}. Его тема — ${theme(p.value).aim}.`);
      if (p.value === 1 && y.value === 9) paragraphs.push("Оба решения можно совместить. Например, пока вы передаёте обязанности коллеге, можно попробовать первый самостоятельный заказ. На завершение прежних дел и выбор нового направления понадобится разное время.");
    } else if (p.value === y.value) {
      paragraphs.push(`Число года совпадает с числом периода, начавшегося в ${p.fromYear} году. Вернитесь к вопросу: ${theme(y.value).question}`);
    }
    if (previous) paragraphs.push(`${range(previous)} · ${memories[y.value - 1]}`);
    return block(yearHeader(y), ...paragraphs);
  });
  const past = years.filter(y => y.year < year.year).slice(-4).map(y => {
    const p = periodAt(y.year);
    const detail = p.fromYear === y.year ? `Тогда же начался большой период с числом ${p.value}. ` : "";
    return block(yearHeader(y), `${detail}Тема того года — ${theme(y.value).aim}.`, theme(y.value).question + " Как бы вы ответили тогда? А что вы знаете об этом решении сегодня?");
  });
  if (!past.length) past.push(block("Первый год", "Пока нет завершённых личных лет. Сохраните одно воспоминание об этом времени, к которому захочется вернуться."));
  const periods = thread.periods.map(p => {
    const start = item(p.fromYear)!;
    const dates = p.toYear ? `${date(start.start)} — ${date(item(p.toYear - 1)!.end)}` : `с ${date(start.start)}`;
    const again = thread.periods.filter(v => v.value === p.value && v.index < p.index).at(-1);
    return block(`${["I · Формирование", "II · Зрелость", "III · Плоды", "IV · Мудрость"][p.index - 1]} · число ${p.value}`,
      `${dates}. Тема периода — ${theme(p.value).aim}.`,
      again ? `Эта тема уже встречалась в ${again.index}-м периоде, который начался в ${again.fromYear} году. Сравните его с ${p.index}-м периодом: ${[
        "",
        "какой новый выбор стал возможен после первого опыта?",
        "какие навыки и договорённости из предыдущего этапа стоило бы использовать иначе?",
        "что из накопленного опыта хочется сохранить, а что уже не отвечает вашим задачам?",
      ][p.index - 1]} ${theme(p.value).question}` : longView[p.value - 1]!);
  });
  const { day, month, year: birthYear } = thread.birth;
  const digits = (n: number) => [...String(n)].map(Number);
  const sum = (ns: number[]) => ns.reduce((a,b) => a+b, 0);
  const formula = (ns: number[]) => {
    const parts = [ns.join(" + "), String(sum(ns))];
    let n = sum(ns);
    while (n > 9) { n = sum(digits(n)); parts.push(String(n)); }
    return parts.join(" → ");
  };
  const first = months[0]!;
  const firstPeriodYears = 36 - thread.lifePath;
  const d = foldToNine(day), m = foldToNine(month), y = foldToNine(birthYear);
  const periodTerms = [[m,d], [d,y], thread.periods.slice(0,2).map(p=>p.value), [m,y]];
  const rhythm = [
    block("Как получились ваши числа",
      `Личный год отсчитываем от дня рождения. ${day === 29 && month === 2 ? "В невисокосные годы для 29 февраля берём 1 марта. " : ""}Складываем цифры дня и месяца рождения с цифрами года, в котором начался этот отрезок. Для вас получается ${formula([...digits(day), ...digits(month), ...digits(year.year)])}.`,
      `Для личного месяца берём число года и номер месяца, в котором начался отрезок. Например, с ${date(first.start)} расчёт такой — ${formula([year.value, Number(first.start.slice(5,7))])}.`,
      `Число жизненного пути получаем из полной даты рождения. ${formula([...digits(day), ...digits(month), ...digits(birthYear)])}. Первый период длится 36 − ${thread.lifePath} = ${firstPeriodYears} ${pluralRu(firstPeriodYears, ["год", "года", "лет"])}. Ещё два длятся по девять лет, у четвёртого нет даты окончания.`,
      `Для текущего периода складываем ${["числа месяца и дня рождения","числа дня и года рождения","числа первых двух периодов","числа месяца и года рождения"][current.index-1]}. Получаем ${formula(periodTerms[current.index-1]!)}.`),
  ];
  if (last) {
    const then = periodAt(last.year);
    rhythm.push(block("Одно число с разницей в девять лет",
      `${range(last)} и ${range(year)}. В обоих случаях число года — ${year.value}. Высота точек на графике показывает повторение цикла. По ней нельзя судить об удаче.`,
      then.value === current.value ? "Число большого периода тоже осталось прежним. Вспомните, чьим мнением вы тогда дорожили. Какой выбор теперь можете сделать без чужого одобрения?" :
        `Тогда вам было ${last.year-birthYear}. Тема большого периода в то время — ${theme(then.value).aim}. На момент расчёта вам ${year.year-birthYear}. Тема этого периода — ${theme(current.value).aim}.`,
      "Вспомните важную для вас договорённость тех лет. На какие условия вы согласились бы снова? Что теперь обсудили бы заранее?"));
  }
  const peak = years.find(v => v.year >= year.year && v.value === 8)!;
  rhythm.push(block("Что означает вершина графика", `${range(peak)} · год 8. В этой методике восьмёрку связывают с результатами. Выберите одно дело. По какому признаку в конце этого года вы поймёте, что усилия себя оправдали?`));
  return {
    now: [block(yearHeader(year), `Тема года — ${now.aim}. ${now.intro}`, combined, connection), ...now.areas, ...calendar],
    years: future, past, periods, rhythm,
    rules: [block("Три решения, которые можно попробовать", ...now.steps.map((s,i) => `${i+1}. ${s}`)),
      block(now.question, "Вспомните недавний случай, когда у вас был выбор. Запишите, чего вы хотели, как поступили и что из этого хочется сохранить. Через неделю вернитесь к записи. Какое решение вы бы повторили?")],
  };
}

// Сверяем текст, а не только число блоков. Если в сохранённой книге есть
// другая редакция или личное дополнение, оставляем её без подмены.
export function prepareReading(thread: LifeThread | null, chapters: readonly StoredThreadChapter[]) {
  const book = thread && threadBook(thread);
  const original = thread && book && chapters.length === 6 ? buildThreadReport(thread, numerologyText) : null;
  const matches = original?.every(({ id, blocks }) => {
    const saved = chapters.find(ch => ch.id === id)?.blocks;
    return saved?.length === blocks.length && blocks.every((b, i) => b.heading === saved[i]?.heading &&
      b.paragraphs.length === saved[i]?.paragraphs.length && b.paragraphs.every((p, j) => saved[i]?.paragraphs[j] === p));
  });
  const content = matches && book && thread ? edition(thread, book) : null;
  const monthStart = content && book ? content.now.length - book.months.length : 2;
  return {
    book, monthStart, updated: Boolean(content),
    entries: (chapter: StoredThreadChapter) => content?.[chapter.id] ?? readingBlocks(chapter.id, chapter.blocks, book),
  };
}
