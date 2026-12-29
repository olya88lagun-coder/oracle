"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { reachGoal } from "@/lib/analytics";
import { isAnalyticsReady, whenAnalyticsReady } from "@/lib/analytics-runtime";
import { MATRIX_PATH } from "@/lib/arcana-paths";
import { sessionStore } from "@/lib/matrix-save";
import { CLOCK_PATH, PERSONAL_YEAR_PATH, reachNumerologyGoal } from "@/lib/numerology";
import { PYTHAGORAS_PATH } from "@/lib/pythagoras";
import { prepareMatrixHandoff } from "@/lib/year-arcana";
import { writeHomeHandoff } from "../observatory-handoff";

type Props = { iso?: string; pairHref?: string; threadHref?: string; threadExample?: boolean };

function practices({ pairHref, threadHref, threadExample }: Props) {
  return [
    { id: "personalYear", href: PERSONAL_YEAR_PATH, title: "Личный год 2027", question: "Какая тема выйдет на первый план в 2027 году?", action: "Узнать свой год" },
    { id: "square", href: PYTHAGORAS_PATH, title: "Квадрат Пифагора", question: "Какие качества у вас выражены сильнее всего?", action: "Построить квадрат" },
    { id: "squarePair", href: pairHref, title: "Квадрат пары", question: "В чём вы похожи, а где у каждого свой подход?", action: "Сравнить" },
    { id: "thread", href: threadHref, title: "Нить судьбы", question: threadExample ? "Где вы сейчас на графике личных лет? Отдельно — платная персональная книга «Нить»." : "Где вы сейчас на графике личных лет?", action: "Построить график" },
    { id: "clock", href: CLOCK_PATH, title: "Зеркальное время", question: "Что означает сочетание цифр, которое вы заметили на часах?", action: "Выбрать время" },
    { id: "matrix", href: MATRIX_PATH, title: "Матрица судьбы", question: "Что расскажут о вас три ключевых аркана? Отдельно — платная персональная книга.", action: "Открыть Матрицу" },
  ] as const;
}

type Card = ReturnType<typeof practices>[number];

function PracticeCard({ card, iso }: { card: Card; iso?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const [manual, setManual] = useState(false);
  const { id, href } = card;
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    return observe(element, id);
  }, [id, href]);

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
    if (iso && id !== "clock") {
      const ready = id === "matrix" ? prepareMatrixHandoff(sessionStore(), iso) : writeHomeHandoff(id, { a: iso });
      if (!ready && !manual) {
        event.preventDefault();
        setManual(true);
        return;
      }
    }
    if (isAnalyticsReady()) reachGoal("numerology_card_click", { practice: id });
    if (id === "matrix") reachNumerologyGoal("numerology_to_matrix");
  }

  if (!href) return null;
  return <Link ref={ref} href={href} prefetch={false} className="practice-tile" onClick={follow}>
    <Image src={`/images/numerology/practices/${id}.webp`} alt="" width={508} height={508} unoptimized />
    <span className="practice-tile__badge">Бесплатно</span>
    <h3>{card.title}</h3>
    <p>{card.question}</p>
    <span className="practice-tile__action">{manual ? "Ввести дату вручную" : card.action} <span aria-hidden="true">→</span></span>
    {manual && <small role="status">Перенос заблокирован. Нажмите ещё раз и проверьте дату на следующей странице.</small>}
  </Link>;
}

function observe(element: Element, practice: string) {
  let observer: IntersectionObserver | undefined;
  const cancel = whenAnalyticsReady(() => {
    observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.intersectionRatio >= 0.5) && reachGoal("numerology_card_view", { practice })) {
        observer?.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(element);
  });
  return () => { cancel(); observer?.disconnect(); };
}

export function PracticeGallery(props: Props) {
  return <section className="practice-gallery" aria-labelledby="practice-heading">
    <p className="eyebrow">Бесплатные практики</p>
    <h2 id="practice-heading">{props.iso ? "Что ещё расскажет ваша дата рождения?" : "Что вам интересно узнать о себе?"}</h2>
    <p className="practice-gallery__intro">{props.iso
      ? `Для расчётов возьмём дату ${props.iso.split("-").reverse().join(".")}. Для сравнения добавьте дату партнёра.`
      : "Выберите практику и сразу получите результат. Регистрация не нужна."}</p>
    <div className="practice-gallery__grid">
      {practices(props).map(card => <PracticeCard key={card.id} card={card} iso={props.iso} />)}
    </div>
  </section>;
}
