import Image from "next/image";
import { BODY_KEYWORDS } from "@/lib/natal-wheel-card";
import { BODY_NAMES } from "@/lib/natal-copy";
import { FOCUS_ASPECT_LINES } from "@/lib/natal-focus";
import { natalCoverPath } from "@/lib/natal-covers";
import { keyTextFor } from "@/lib/natal-texts";
import type { NatalChart } from "@oracle/core/natal";
import { ASPECTS_TITLE, NOTE_NO_MOON_ASPECTS, aspectLine } from "@/lib/natal-copy";
import { groupAspects } from "@/lib/natal-spheres";

// Аспекты по группам — опоры, напряжения, слияния; внутри группы порядок расчёта (от самых точных). Пустой список — только заголовок.
// Без времени Луну в аспекты не берут: об этом строка под списками
function Pair({ chart, aspect }: { chart: NatalChart; aspect: NatalChart["aspects"][number] }) {
  const { a, b } = aspect;
  return <div className="sky-pair">
    <div className="sky-bodies" aria-hidden="true">
      {[a, b].map(body => {
        const point = chart.points.find(p => p.id === body);
        const art = point && !chart.uncertainSigns.some(id => id === body) && natalCoverPath(keyTextFor(body, point.sign)?.href.split("/").pop() ?? "");
        return art ? <Image key={body} src={art} width={84} height={84} unoptimized alt="" /> : <span key={body}>{BODY_NAMES[body][0]}</span>;
      })}
    </div>
    <div>
      <strong>{BODY_NAMES[a]} и {BODY_NAMES[b]}</strong>
      <p>{BODY_KEYWORDS[a]} · {BODY_KEYWORDS[b]}</p>
      <p>{FOCUS_ASPECT_LINES[aspect.aspect]}</p>
    </div>
  </div>;
}

export function NatalAspects({ chart, illustrated = false }: { illustrated?: boolean; chart: NatalChart }) {
  return (
    <div className="natal-aspects-section">
      <h3>{ASPECTS_TITLE}</h3>
      {chart.aspects.length > 0 && (
        <>
          {groupAspects(chart.aspects).map(({ group, aspects }) => (
            <div key={group.id} className="natal-aspects-group" data-group={group.id}>
              <h4>{group.title}</h4>
              {!illustrated && <p className="natal-aspects-group__lead">{group.lead}</p>}
              {illustrated && aspects[0] && <Pair chart={chart} aspect={aspects[0]} />}
              {illustrated ? <details className="sky-aspect-list">
                <summary>Все связи группы · {aspects.length}</summary>
                <p>{group.lead}</p>
                {aspects.map(item => <div key={`${item.a}-${item.b}-${item.aspect}`}>
                  <strong>{aspectLine(item)}</strong>
                  <p>{BODY_KEYWORDS[item.a]} · {BODY_KEYWORDS[item.b]}. {FOCUS_ASPECT_LINES[item.aspect]}</p>
                </div>)}
              </details> : <ul className="natal-aspects">
                {aspects.map((aspect) => (
                  <li key={`${aspect.a}-${aspect.b}-${aspect.aspect}`} className="natal-aspects__item" data-aspect={aspect.aspect}>
                    <span className="natal-aspects__mark" aria-hidden="true" />
                    <span>{aspectLine(aspect)}</span>
                  </li>
                ))}
              </ul>}
            </div>
          ))}
          {!chart.timeKnown && <p className="natal-aspects__note">{NOTE_NO_MOON_ASPECTS}</p>}
        </>
      )}
    </div>
  );
}
