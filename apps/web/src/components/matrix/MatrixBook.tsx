"use client";

import { useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { arcanumByNumber } from "@oracle/content";
import { reportChapters, type ChapterId, type Matrix, type ReportChapter } from "@oracle/core";
import { arcanumImage, ARCANUM_IMAGE_SIZE } from "@/lib/arcana-paths";
import { chapterArcanaLabel } from "@/lib/report-offer";
import { chapterTeaser } from "./chapter-teaser";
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

function preview(matrix: Matrix, chapter: ReportChapter) {
  const { id } = chapter;
  const symbols = chapter.arcana.map(n => arcanumByNumber(n));
  const art = symbols[0] ?? arcanumByNumber(matrix.E);
  const labels = id === "scenario" ? "Центр · " + art.name : chapterArcanaLabel(chapter);
  const question = questions[id];
  if (id === "family" || id === "purpose" || id === "scenario") {
    const themes = [...new Set(symbols.map(a => a.keywords[0]))].map(s => "«" + s + "»").join(", ");
    const descriptions: Record<"family" | "purpose" | "scenario", [string, string]> = {
      family: ["Вспомните, как в вашей семье принимали важные решения. Кто говорил первым? Чьё мнение обычно становилось решающим?",
        "В родовом квадрате вашей Матрицы встречаются темы " + themes + ". Какую из них вы узнаёте в семейных привычках?"],
      purpose: ["Представьте, что у вас есть свободный вечер для давней задумки. С чего вы начнёте, если результат никому не придётся показывать?",
        "Личное, социальное и духовное предназначения в вашей Матрице связаны с темами " + themes + ". Где в ваших планах есть место для каждой из них?"],
      scenario: ["Иногда мы соглашаемся помочь раньше, чем успеваем свериться со своими планами. Вспомните, когда так было в последний раз.",
        "Тема центра вашей Матрицы — " + themes + ". Попробуйте заметить, как она проявляется в момент выбора. В конце полного разбора вас ждёт эксперимент на семь дней."],
    };
    const [intro, body] = descriptions[id];
    return { art, labels, question, intro, body };
  }
  const teaser = chapterTeaser(matrix, id);
  const intro = {
    core: "В новой компании нас часто запоминают по первому поступку. А что стоит за ним, видно только со временем.",
    task: "Вспомните недавнюю просьбу, на которую вы почти сразу ответили «да». Успели ли вы подумать, чего хочется вам?",
    love: "Вы шутите, напряжение спадает. Вы снова смеётесь вдвоём. А важный разговор откладываете до завтра. Знакомо?",
    money: "За чем к вам снова и снова обращаются знакомые? Иногда то, что кажется вам простым, для других оказывается ценной работой.",
  }[id];
  return { art, labels, question, intro, body: teaser.text };
}

export function MatrixBook({matrix, children}: {matrix: Matrix; children: ReactNode}) {
  const chapters = reportChapters(matrix);
  const [index, setIndex] = useState(2);
  const [backward, setBackward] = useState(false);
  const [saved, setSaved] = useState<ChapterId[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const start = useRef<{x:number; y:number} | null>(null);
  const chapter = chapters[index]!;
  const page = preview(matrix, chapter);
  const marked = saved.includes(chapter.id);
  function open(i: number) {
    setIndex(i);
    setBackward(false);
    dialog.current?.showModal();
    viewport.current?.scrollTo(0, 0);
  }
  function turn(step: number) {
    viewport.current?.scrollTo(0, 0);
    setBackward(step < 0);
    setIndex(i => (i + step + chapters.length) % chapters.length);
  }
  return (
    <>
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
      <ol className={styles.chapters}>
        {chapters.map((item,i) => (
          <li key={item.id}>
            <button type="button" onClick={() => open(i)} aria-haspopup="dialog">
              <Image src={arcanumImage(arcanumByNumber(item.arcana[0] ?? matrix.E), "thumb")} width={52} height={52} unoptimized alt="" />
              <span>{i+1}. {item.title}<small>{chapterArcanaLabel(item)}</small></span>
              <span aria-hidden="true">{saved.includes(item.id) ? "★" : "›"}</span>
            </button>
          </li>
        ))}
      </ol>
      <dialog className={styles.reader} ref={dialog} aria-label="Фрагменты глав Матрицы"
        onKeyDown={e => {
          if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); turn(e.key === "ArrowRight" ? 1 : -1); }
        }}>
        <div className={styles.tools}>
          <button type="button" onClick={() => dialog.current?.close()}>Все главы</button>
          <button type="button" aria-pressed={marked} onClick={() => setSaved(list => marked ? list.filter(id => id !== chapter.id) : [...list, chapter.id])}>{marked ? "★ В закладках" : "☆ В закладки"}</button>
          <button type="button" aria-label="Закрыть книгу" onClick={() => dialog.current?.close()}>✕</button>
        </div>
        <div ref={viewport} className={styles.viewport}
          onTouchStart={e => { const t = e.touches[0]; start.current = t ? {x:t.clientX, y:t.clientY} : null; }}
          onTouchEnd={e => {
            const t = e.changedTouches[0], from = start.current;
            start.current = null;
            if (t && from && Math.abs(t.clientX-from.x)>60 && Math.abs(t.clientY-from.y)<40) turn(t.clientX < from.x ? 1 : -1);
          }}>
          <div key={chapter.id} className={styles.spread} data-back={backward}>
            <button type="button" className={styles.art} aria-label="Перелистнуть на следующую главу" onClick={() => turn(1)}>
              <Image src={arcanumImage(page.art, "page")} width={ARCANUM_IMAGE_SIZE} height={ARCANUM_IMAGE_SIZE} alt={page.art.name} unoptimized loading="eager" />
              <span>{page.art.name}</span>
            </button>
            <div className={styles.sheet} onClick={() => { if (!window.getSelection()?.toString()) turn(1); }}>
              <p className="eyebrow">{chapter.title} · Фрагмент</p>
              <h3>{page.question}</h3>
              <p className={styles.labels}>{page.labels}</p>
              <p>{page.intro}</p>
              <p>{page.body}</p>
              <small>Нажмите на страницу, чтобы перелистнуть</small>
            </div>
          </div>
        </div>
        <div className={styles.tools}>
          <button type="button" onClick={() => turn(-1)}>‹ Назад</button>
          <span aria-live="polite">Глава {index+1} из {chapters.length}</span>
          <button type="button" onClick={() => turn(1)}>Дальше ›</button>
        </div>
        <a className={styles.returnLink} href="#report-offer-action" onClick={() => dialog.current?.close()}>К полному разбору</a>
      </dialog>
    </>
  );
}
