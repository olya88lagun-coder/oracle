import { journeys, journeyFor, stepsFor, windows, type Segment } from "./journeys";
import { newGoalsSince } from "./goals";
import { rate, type Period } from "./model";

type Props = { p: Period; selected: string; current?: Segment | null; previous?: Segment | null };
export function Journey({ p, selected, current, previous }: Props) {
  const route = journeyFor(selected);
  const [now, before] = windows(p);
  const compare = p.today !== p.last;
  function cell(group: Segment | null | undefined, i: number, first: string, last: string, since?: string) {
    if (since && last < since) return "н/д";
    if (!group) return "—";
    const n = i < 0 ? group.visits : group.counts[i];
    if (n == null) return "—";
    const partial = since && first < since;
    return <>{n}{partial ? " *" : i >= 0 && group.visits > 0 && <span>{rate(n, group.visits)}</span>}</>;
  }
  return <section id="journey">
    <h2>Путь к покупке</h2>
    <p>Выберите, с какого действия считать визиты. В каждой строке показаны визиты, где было и это действие, и указанная цель. Процент считается от первой строки. Порядок событий может отличаться.</p>
    <div className="sales-tabs">{journeys.map(item =>
      <a key={item.key} aria-current={item.key === route.key ? "page" : undefined}
        href={`?days=${p.size}&end=${p.last}&route=${item.key}#journey`}>{item.title}</a>)}</div>
    <div className="sales-panel">
      <h3>{route.title}</h3>
      {!current && <p>{route.base[2] && p.last < route.base[2] ? "На эти даты цель ещё не была настроена." : "Сегмент Метрики недоступен. Общая статистика приведена ниже."}</p>}
      {!compare && <p>Сегодняшний день ещё идёт. Сравнение доступно за полные дни.</p>}
      {compare && <p>Сейчас · {now.title}<br />Ранее · {before.title}</p>}
      {route.key === "pair" && <p>«Перешли к общему аркану» учитывает клик из Квадрата пары. Саму совместимость можно рассчитать и другим способом.</p>}
      {(route.key === "square" || route.key === "pair") && <p>Цели показа переходов и клика пары созданы 26 декабря 2026 года. В день запуска данные неполные.</p>}
      <table className="sales-route">
        <thead><tr><th scope="col">Действие</th><th scope="col">Сейчас</th>{compare && <th scope="col">Ранее</th>}</tr></thead>
        <tbody>{[route.base, ...stepsFor(route)].map(([id,title,since],i) => {
          const start = route.base[2] ?? since;
          return <tr key={id}><th scope="row">{title}</th>
            <td>{cell(current,i-1,p.first,p.last,start)}</td>
            {compare && <td>{cell(previous,i-1,before.first,before.last,start)}</td>}
          </tr>;
        })}</tbody>
      </table>
      {(before.first < newGoalsSince || route.key === "square" || route.key === "pair") && <p>* Часть целей отслеживается только с конца декабря 2026 года. За неполный период долю не считаем. «н/д» означает, что цель ещё не отслеживалась.</p>}
      {current && current.sources.length > 0 && <details>
        <summary>Откуда пришли в выбранном периоде</summary>
        {current.sources.map(({name, visits, paid}) => <div className="sales-line" key={name}>{name}<b>Визиты {visits} · Цель оплаты {paid}</b></div>)}
      </details>}
      <p>Источник определяется по последнему переходу. Вход, почта и оформление общие для всех продуктов. В одном визите могут открыть несколько разборов. Цель оплаты не подтверждает поступление денег. Реальные заказы и выручка показаны выше без привязки к источнику.</p>
    </div>
  </section>;
}
