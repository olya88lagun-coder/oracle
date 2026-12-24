import { arcanumByNumber } from "@oracle/content";
import { KEY_POINTS, type Compatibility, type KeyPoint } from "@oracle/core";
import { POINT_LABELS } from "@/lib/compat";

function Point({ number, person, point }: { number: number; person: "you" | "partner"; point: KeyPoint }) {
  const arcana = arcanumByNumber(number);
  return (
    <div className={`compat-map__point compat-map__point--${person}`} data-person={person} data-point={point}>
      <span className="visually-hidden">{person === "you" ? "Вы: " : "Партнёр: "}</span>
      <span className="compat-map__node" data-arcanum={number}>{number}</span>
      <span className="compat-map__name">{arcana.name}</span>
    </div>
  );
}

// Карта показывает только уже рассчитанные точки, без дополнительной формулы.
export function CompatPairMap({ compat }: { compat: Compatibility }) {
  const pair = arcanumByNumber(compat.pair);
  return (
    <section className="compat-map card" aria-labelledby="compat-map-title">
      <h3 id="compat-map-title">Карта вашей пары</h3>
      <div className="compat-map__canvas">
        <div className="compat-map__columns" aria-hidden="true">
          <span>Вы</span>
          <span />
          <span>Партнёр</span>
        </div>
        {KEY_POINTS.map((point) => (
          <div key={point} role="group" aria-label={POINT_LABELS[point]} className={`compat-map__row compat-map__row--${point}`}>
            <Point number={compat.people[0][point]} person="you" point={point} />
            {point === "center" ? (
              <div className="compat-map__union">
                <span className="compat-map__label">Центры пары</span>
                <span className="compat-map__pair-node" data-arcanum={pair.number}>{pair.number}</span>
                <span className="compat-map__pair-label">Общий аркан</span>
                <span className="compat-map__pair-name">{pair.name}</span>
              </div>
            ) : (
              <div className="compat-map__middle">
                <span className="compat-map__label">{POINT_LABELS[point]}</span>
                {compat.sameAtPoint.includes(point) && <span className="compat-map__match">Совпадает</span>}
              </div>
            )}
            <Point number={compat.people[1][point]} person="partner" point={point} />
          </div>
        ))}
      </div>
      <p className="compat-map__caption">Общий аркан — сумма ваших центров, приведённая к числу от 1 до 22.</p>
    </section>
  );
}
