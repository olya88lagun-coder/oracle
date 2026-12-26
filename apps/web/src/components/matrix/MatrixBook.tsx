"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { arcanumByNumber } from "@oracle/content";
import { reportChapters, type ChapterId, type Matrix, type ReportChapter } from "@oracle/core";
import { arcanumImage, ARCANUM_IMAGE_SIZE } from "@/lib/arcana-paths";
import { chapterArcanaLabel } from "@/lib/report-offer";
import { chapterQuestions } from "./chapter-questions";
import styles from "./MatrixBook.module.css";

const questions: Record<ChapterId, string> = {
  core: "Что другие замечают в вас раньше, чем вы сами?",
  task: "Когда вам труднее всего сказать «я хочу иначе»?",
  love: "О чём вы так и не поговорили за ужином?",
  money: "Какой свой навык вы привыкли недооценивать?",
  family: "Какие семейные правила вы выбрали бы снова?",
  purpose: "Что помогает вашей идее обрести форму?",
  scenario: "Что меняется, если взять паузу перед ответом?",
};

// Each phrase completes an infinitive construction in the sample chapters.
const prompts: Record<number, string> = {
  1: "сделать первый шаг", 2: "прислушаться к тому, что осталось невысказанным",
  3: "позаботиться о комфорте", 4: "обозначить границы",
  5: "опереться на собственный опыт", 6: "понять, чего хочется на самом деле",
  7: "выбрать направление", 8: "свериться с договорённостями",
  9: "дать себе время подумать", 10: "заметить новую возможность",
  11: "проявить твёрдость без давления", 12: "посмотреть на ситуацию с другой стороны",
  13: "решить, с чем пора попрощаться", 14: "найти удобный для всех темп",
  15: "честно назвать свою выгоду", 16: "пересмотреть привычный порядок",
  17: "представить желанный результат", 18: "отделить факты от опасений",
  19: "открыто сказать, что радует", 20: "разобраться, почему ситуация повторяется",
  21: "увидеть картину целиком", 22: "попробовать непривычный подход",
};

function preview(matrix: Matrix, chapter: ReportChapter) {
  const { id } = chapter;
  const symbols = chapter.arcana.map(n => arcanumByNumber(n));
  const art = symbols[0] ?? arcanumByNumber(matrix.E);
  const labels = id === "scenario" ? "Центр · " + art.name : chapterArcanaLabel(chapter);
  const question = questions[id];
  const action = prompts[art.number] ?? "прислушаться к себе";
  const center = prompts[matrix.E] ?? "взять время на размышление";
  const [intro, body] = {
    core: [
      "Вспомните первый день на новой работе. За что вы взялись сразу, хотя вас об этом ещё никто не просил?",
      art.number === matrix.E
        ? `В обеих точках у вас один аркан — ${art.name}. Желание ${action} может быть заметно уже при знакомстве. А с близкими вы поступаете так же?`
        : `Со стороны заметнее всего ваше стремление ${action}. А внутри может быть важнее другое — ${center}. Вспомните, когда вам удалось совместить и то и другое.`,
    ],
    task: [
      "Вас просят о небольшой услуге. Вы уже говорите «конечно», хотя мысленно прикидываете, какой из своих планов придётся отменить.",
      `Попробуйте ${action}. Как бы тогда прозвучал ваш ответ? Произнесите его вслух и заметьте, какое слово хочется смягчить или убрать.`,
    ],
    love: [
      "Вы шутите, напряжение спадает. Вы снова смеётесь вдвоём. А важный разговор откладываете до завтра. Знакомо?",
      `Аркан «${art.name}» предлагает ${action}. Представьте, что у вас есть ещё минута за этим столом. С какой фразы вы бы вернулись к разговору?`,
    ],
    money: [
      "«Тебе же это легко, поможешь?» Иногда именно в таких просьбах прячется работа, за которую вам уже готовы платить.",
      `Вспомните последний такой случай. Попробуйте ${action}. Что в итоге изменилось для человека? Попробуйте описать свою услугу его словами.`,
    ],
    family: [
      "Когда дома решали, куда потратить крупную сумму, кто говорил первым? А за кем оставалось последнее слово?",
      `Одно из негласных правил в семье могло звучать так. «Важно ${action}». Кто из близких мог бы это сказать? Как бы вы сформулировали своё правило сегодня?`,
    ],
    purpose: [
      "Представьте, что у вас свободный вечер и можно вернуться к давней задумке. Результат никому показывать не придётся.",
      `Для начала попробуйте ${action}. Какой маленький шаг вы могли бы сделать за полчаса? А ради какой части этой работы захочется освободить ещё один вечер?`,
    ],
    scenario: [
      "Иногда мы соглашаемся помочь раньше, чем успеваем свериться со своими планами. Вспомните, когда так было в последний раз.",
      `В следующий раз дайте себе минуту, чтобы ${center}. Изменится ли ваш ответ? В конце полного разбора вы найдёте эксперимент на семь дней, чтобы проверить это в жизни.`,
    ],
  }[id];
  return { art, labels, question, intro, body };
}

export function MatrixBook({matrix, children, price, coverOnly = false}: {coverOnly?: boolean; matrix: Matrix; children: ReactNode; price?: string | undefined}) {
  const chapters = reportChapters(matrix);
  const [index, setIndex] = useState(coverOnly ? 0 : 2);
  const [contents, setContents] = useState(false);
  const [ending, setEnding] = useState(false);
  const [leaf, setLeaf] = useState<{ index: number; back: boolean; offset: number } | null>(null);
  const tocButton = useRef<HTMLButtonElement>(null);
  const [saved, setSaved] = useState<ChapterId[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const start = useRef<{x:number; y:number} | null>(null);
  const chapter = chapters[index]!;
  const page = preview(matrix, chapter);
  const marked = saved.includes(chapter.id);
  function open(i: number) {
    setEnding(false);
    setIndex(i);
    setLeaf(null);
    setContents(false);
    if (dialog.current?.open) tocButton.current?.focus();
    else dialog.current?.showModal();
    viewport.current?.scrollTo(0, 0);
  }
  function turn(step: number) {
    if (ending) {
      open(step < 0 ? chapters.length - 1 : 0);
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      setLeaf({ index, back: step < 0, offset: viewport.current?.scrollTop ?? 0 });
    }
    viewport.current?.scrollTo(0, 0);
    if (step > 0 && index === chapters.length - 1) {
      setEnding(true);
      return;
    }
    setIndex(i => (i + step + chapters.length) % chapters.length);
  }
  function chapterList(inside: boolean) {
    return (
      <ol className={styles.chapters}>
        {chapters.map((item,i) => (
          <li key={item.id}>
            <button type="button" onClick={() => open(i)} aria-haspopup={inside ? undefined : "dialog"} aria-current={inside && i === index ? "page" : undefined}>
              <Image src={arcanumImage(arcanumByNumber(item.arcana[0] ?? matrix.E), "thumb")} width={52} height={52} unoptimized alt="" />
              <span>{i+1}. {item.title}<small>{chapterArcanaLabel(item)}</small></span>
              <span aria-hidden="true">{saved.includes(item.id) ? "★" : "›"}</span>
            </button>
          </li>
        ))}
      </ol>
    );
  }
  function finalPage() {
    const focus = chapters.find(item => item.id === saved[0]) ?? chapters.find(item => item.id === "love") ?? chapter;
    const illustration = arcanumByNumber(focus.arcana[0] ?? matrix.E);
    return (
      <div className={styles.spread}>
        <div className={styles.art}>
          <Image src={arcanumImage(illustration, "page")} width={ARCANUM_IMAGE_SIZE} height={ARCANUM_IMAGE_SIZE} alt="" unoptimized />
          <span>{illustration.name}</span>
        </div>
        <div className={`${styles.sheet} ${styles.ending}`}>
          <p className="eyebrow">{saved.length ? "Из ваших закладок" : "Один из вопросов книги"} · {focus.title}</p>
          <h3>{chapterQuestions[focus.id]}</h3>
          <p>В семи главах вы увидите, как связаны арканы вашей даты рождения. Можно начать с темы «{focus.title}», а затем проследить, как тот же мотив проявляется в других сферах жизни.</p>
          <p>В конце — эксперимент на семь дней. Вы сможете проверить одну из идей на собственном опыте и скачать весь разбор в PDF.</p>
          <small>{price ? "Разовая оплата · " : ""}Разбор сохранится в «Моём портрете»</small>
        </div>
      </div>
    );
  }
  function spread(chapter: ReportChapter, page = preview(matrix, chapter)) {
    return (
      <div className={styles.spread}>
        <button type="button" className={styles.art} aria-label={chapter.id === "scenario" ? "Что входит в разбор" : "Перелистнуть на следующую главу"} onClick={() => turn(1)}>
          <Image src={arcanumImage(page.art, "page")} width={ARCANUM_IMAGE_SIZE} height={ARCANUM_IMAGE_SIZE} alt={page.art.name} unoptimized loading={coverOnly ? "lazy" : "eager"} />
          <span>{page.art.name}</span>
        </button>
        <div className={styles.sheet} onClick={() => { if (!window.getSelection()?.toString()) turn(1); }}>
          <p className="eyebrow">{chapter.title} · Фрагмент</p>
          <h3>{page.question}</h3>
          <p className={styles.labels}>{page.labels}</p>
          <p>{page.intro}</p>
          <p>{page.body}</p>
          <small>{chapter.id === "scenario" ? "Нажмите, чтобы узнать, что входит в разбор" : "Нажмите на страницу, чтобы перелистнуть"}</small>
        </div>
      </div>
    );
  }
  return (
    <>
      {coverOnly ? (
        <button type="button" className={styles.teaser} aria-haspopup="dialog" onClick={() => open(index)}>
          {children}
        </button>
      ) : <>
      <div className={styles.preview}>
        <div className={styles.copy}>
          <p className="eyebrow">Глава {index+1} · {chapter.title}</p>
          <h3>{page.question}</h3>
          <p className={styles.labels}>{page.labels}</p>
          <p>{page.intro}</p>
          <button type="button" className={styles.read} onClick={() => open(index)}>Читать фрагмент</button>
        </div>
        <button type="button" className={styles.cover} onClick={() => open(index)} aria-label="Раскрыть книгу Матрицы">
          <Image src="/images/matrix/book-cover.webp" width={840} height={840} unoptimized alt="" />
          <span>Аркан центра · {matrix.E}</span>
        </button>
      </div>
      {children}
      <p className="eyebrow">Выберите главу для знакомства</p>
      {chapterList(false)}
      </>}
      <dialog className={styles.reader} ref={dialog} onClose={() => { setContents(false); setEnding(false); setLeaf(null); }} aria-label="Фрагменты глав Матрицы"
        onKeyDown={e => {
          if (contents) return;
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); turn(e.key === "ArrowRight" ? 1 : -1); }
        }}>
        <div className={styles.tools}>
          <button type="button" ref={tocButton} aria-expanded={contents} onClick={() => {
            setLeaf(null);
            setContents(!contents);
          }}>{contents ? (ending ? "К итогу" : "К чтению") : "Все главы"}</button>
          {!contents && !ending && <button type="button" aria-pressed={marked} onClick={() => setSaved(list => marked ? list.filter(id => id !== chapter.id) : [...list, chapter.id])}>{marked ? "★ В закладках" : "☆ В закладки"}</button>}
          <button type="button" aria-label="Закрыть книгу" onClick={() => dialog.current?.close()}>✕</button>
        </div>
        {contents ? (
          <nav className={styles.contents} aria-label="Оглавление">
            <h3>Оглавление</h3>
            {chapterList(true)}
          </nav>
        ) : (
          <div className={styles.stage}>
            <div ref={viewport} className={styles.viewport} key={ending ? "end" : chapter.id}
              onTouchStart={e => { const t = e.touches[0]; start.current = t ? {x:t.clientX, y:t.clientY} : null; }}
              onTouchEnd={e => {
                const t = e.changedTouches[0], from = start.current;
                start.current = null;
                if (t && from && Math.abs(t.clientX-from.x)>60 && Math.abs(t.clientY-from.y)<40) turn(t.clientX < from.x ? 1 : -1);
              }}>
              {ending ? finalPage() : spread(chapter, page)}
            </div>
            {leaf && (
              <div key={leaf.index} inert className={styles.leaf} data-back={leaf.back}
                onAnimationEnd={e => { if (e.target === e.currentTarget) setLeaf(null); }}>
                <div style={{ marginTop: -leaf.offset }}>
                  {spread(chapters[leaf.index]!)}
                </div>
              </div>
            )}
          </div>
        )}
        {!contents && (
        <div className={styles.tools}>
          <button type="button" onClick={() => turn(-1)}>‹ Назад</button>
          <span aria-live="polite">{ending ? "Итог" : `Глава ${index+1} из ${chapters.length}`}</span>
          <button type="button" onClick={() => turn(1)}>{ending ? "С начала ›" : index === chapters.length - 1 ? "Итог ›" : "Дальше ›"}</button>
        </div>
        )}
        {coverOnly ? (
          <button type="button" className={styles.returnLink} onClick={() => {
            dialog.current?.close();
            document.getElementById("year-link-offer")?.focus();
          }}>К описанию книги · {price}</button>
        ) : <a className={styles.returnLink} href="#report-offer-action" onClick={() => dialog.current?.close()}>{price ? `К оформлению разбора · ${price}` : "К полному разбору"}</a>}
      </dialog>
    </>
  );
}
