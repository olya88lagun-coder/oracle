"use client";

import { sphereReading } from "@/lib/natal-insights";
import { Fragment, useId, useState } from "react";
import type { NatalChart } from "@oracle/core/natal";
import { SPHERES_INTRO, SPHERES_TITLE, SPHERE_EMPTY, SPHERE_PLANETS_LABEL, SPHERE_SIGN_LABEL, sphereCards, type SphereCard } from "@/lib/natal-spheres";

function SphereText({ card, illustrated = false }: { card: SphereCard; illustrated?: boolean }) {
  const reading = illustrated ? sphereReading(card) : undefined;
  return <>
    <p className="natal-spheres__text">{reading?.question ?? card.text}</p>
    {reading && <p className="sky-sphere-reading">{reading.insight}</p>}
    <p className="natal-spheres__meta">{SPHERE_SIGN_LABEL}: {card.signName}</p>
    <p className="natal-spheres__meta">{card.planets.length > 0 ? `${SPHERE_PLANETS_LABEL}: ${card.planets.join(", ")}` : SPHERE_EMPTY}</p>
  </>;
}

function SphereGrid({ cards }: { cards: SphereCard[] }) {
  const [active, setActive] = useState("");
  const prefix = useId();
  return <div className="sky-spheres">
    {cards.map(card => {
      const expanded = active === card.id;
      const id = prefix + card.id;
      return <Fragment key={card.id}>
        <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setActive(expanded ? "" : card.id)}>
          <span aria-hidden="true" className="sky-emblem" data-symbol={card.id} />
          <strong>{card.title}</strong>
          <span>{card.house} дом · {card.signName}</span>
        </button>
        <div id={id} hidden={!expanded} className="sky-sphere-text">
          <h4>{card.title}</h4>
          <SphereText card={card} illustrated />
        </div>
      </Fragment>;
    })}
  </div>;
}

// «Сферы жизни в вашей карте»: дома простым языком — знак на границе дома и планеты в нём (lib/natal-spheres.ts).
// Без времени рождения домов нет, и блока тоже
export function NatalSpheres({ chart, illustrated = false }: { illustrated?: boolean; chart: NatalChart }) {
  const cards = sphereCards(chart);
  if (cards.length === 0) return null;
  return (
    <section className="natal-spheres">
      <h3>{SPHERES_TITLE}</h3>
      <p className="natal-spheres__intro">{illustrated ? "Выберите тему и вспомните, когда вы были в похожей ситуации." : SPHERES_INTRO}</p>
      {illustrated ? <SphereGrid cards={cards} /> : <div className="natal-spheres__items">
        {cards.map((card) => (
          <article key={card.id} className="natal-spheres__item" data-house={card.house}>
            <p className="natal-spheres__eyebrow">{card.house} дом</p>
            <h4 className="natal-spheres__title">{card.title}</h4>
            <SphereText card={card} />
          </article>
        ))}
      </div>}
    </section>
  );
}
