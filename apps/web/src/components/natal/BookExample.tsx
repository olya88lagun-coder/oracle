"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { NatalSource } from "@oracle/core";
import { NATAL_CHAPTER_IDS, type NatalChapterId } from "@oracle/core/natal-report";
import { NATAL_PATH } from "@/lib/natal-paths";
import { ReportBook, type BookPage } from "@/components/report/ReportBook";
import { noteStep } from "./bookSteps";
import { BOOK_TOPICS, type BookTopicId } from "./bookTopics";
import styles from "./BookExample.module.css";

const ShowExample = createContext<((chapter: NatalChapterId) => void) | null>(null);

type LinkProps = {
  source: NatalSource;
  skip: boolean;
  topic?: BookTopicId | null;
  chapter?: NatalChapterId;
  className?: string;
  children: ReactNode;
};

export function exampleChapter(topic: BookTopicId | null | undefined, suggested?: NatalChapterId) {
  return BOOK_TOPICS.find(item => item.id === topic)?.chapter ?? suggested ?? NATAL_CHAPTER_IDS[0]!;
}

export function BookExampleLink({ source, skip, topic, chapter, className, children }: LinkProps) {
  const show = useContext(ShowExample);
  return (
    <a href={NATAL_PATH + "/primer"} target="_blank" rel="noopener" className={className}
      aria-haspopup={show ? "dialog" : undefined}
      onClick={event => {
        noteStep(`${source}_example`, skip);
        if (!show || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return;
        event.preventDefault();
        show(exampleChapter(topic, chapter));
      }}>
      {children}
    </a>
  );
}

// Keep the calculator and the checkout form mounted. No history entry, storage or birth data in the link.
export function BookExampleProvider({ pages, children }: { pages: BookPage[]; children: ReactNode }) {
  const [chapter, setChapter] = useState<NatalChapterId | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (chapter && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [chapter]);

  return (
    <ShowExample.Provider value={setChapter}>
      {children}
      {chapter && (
        <dialog ref={dialog} aria-label="Пример Натальной книги" className={styles.dialog}
          onClose={() => setChapter(null)}>
          <div className={styles.bar}>
            <button type="button" onClick={() => dialog.current?.close()}>← Вернуться к моей книге</button>
            <a href={NATAL_PATH + "/primer/pdf"} download aria-label="Скачать пример PDF">PDF ↓</a>
          </div>
          <p className={styles.caption}>Пример на вымышленных данных</p>
          <ReportBook
            cover={{ title: "Натальная карта", subtitle: "Москва · 07.03.1990 · 12:25", image: "/natal/solntse-v-rybah.webp" }}
            pages={pages}
            initialPage={pages.findIndex(page => page.id === chapter) + 1}
          />
        </dialog>
      )}
    </ShowExample.Provider>
  );
}
