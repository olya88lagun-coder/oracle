import { Journey } from "./Journey";
import { label, rate, rub, type dashboard, type Period } from "./model";
import type { loadMetrics } from "./metrics";
import { Funnel } from "./Funnel";

type Props = { selected?: string; data: ReturnType<typeof dashboard>; p: Period; enabled: boolean[]; metrics: Awaited<ReturnType<typeof loadMetrics>> };
function delta(a: number, b: number, money = false) {
  if (a === b) return "Без изменений";
  return (a > b ? "+ " : "− ") + (money ? rub(Math.abs(a-b)) : Math.abs(a-b));
}

export function Sales({ selected = "arcana", data, p, enabled, metrics }: Props) {
  const { current: c, previous: b, rows } = data;
  const days = Object.entries(c.daily);
  const max = Math.max(1, ...Object.values(c.daily));
  const peak = days.find(([, k]) => k === max);
  const end = p.last === p.today ? "сегодня" : label(p.last);
  return <main className="sales">
    <nav><a href="/portret">← Мой портрет</a><a href="/admin/generation">Генерация книг</a><a href="/admin/receipts">Чеки к отправке →</a></nav>
    <header><div><small>Твой Оракул · для владелицы</small><h1>Продажи и конверсия</h1></div>
      <div className="sales-tabs">{[1,7,30,90].map(d => <a key={d} href={"?days=" + d + "&route=" + selected} aria-current={p.size === d && (d !== 1 ? p.last !== p.today : p.today === p.last) ? "page" : undefined}>{d === 1 ? "Сегодня" : d + " дн."}</a>)}</div>
    </header>
    <form><strong>{label(p.first)}{p.size > 1 && " — " + end} · МСК</strong>
      <input type="hidden" name="route" value={selected} />
      <input type="hidden" name="days" value={p.size} />
      <label>По дату <input name="end" type="date" required max={p.today} defaultValue={p.last} /></label>
      <button>Показать</button>
    </form>
    <section className="sales-panel">
      <div className="sales-four">
        {[
          ["Выручка", rub(c.revenue), delta(c.revenue,b.revenue,true)],
          ["Оплаты", c.sales, delta(c.sales,b.sales)],
          ["Средний чек", c.sales ? rub(c.average) : "—", c.sales && b.sales ? delta(c.average,b.average,true) : "Нет сравнения"],
          ["Заказы → оплата", rate(c.converted,c.attempts), c.converted + " из " + c.attempts],
        ].map(([name,v,note]) => <div key={name}><span>{name}</span><strong>{v}</strong><span>{note}</span></div>)}
      </div>
      {peak && days.length > 1 && <><div className="sales-plot" aria-hidden="true">
        {days.map(([date,k]) => <i key={date} title={label(date) + " · " + rub(k)} style={{ height: k ? Math.max(4,k/max*100)+"%" : 2, opacity: k ? 1 : 0.18 }} />)}
      </div><div className="sales-axis"><span>{label(p.first)}</span><span>Пик {label(peak[0])} · {rub(max)}</span><span>{end}</span></div></>}
      <details><summary>Выручка по дням и сравнение</summary>
        <p>Предыдущий период с {label(new Date(p.previous + 10800000).toISOString().slice(0,10))} · {rub(b.revenue)} · оплат {b.sales} · оплачено заказов {rate(b.converted,b.attempts)}. Для текущего дня сравниваем до того же времени.</p>
        {days.map(([date,k]) => <div className="sales-line" key={date}>{label(date)}<b>{rub(k)}</b></div>)}
      </details>
    </section>
    <h2>По продуктам</h2>
    <p>Оплаты и выручка по дате платежа. Доля оплат показывает, сколько заказов из созданных за период успели оплатить до его конца. Полоска показывает долю продукта в выручке.</p>
    <div className="sales-products">{rows.map(({ key, name, icon, current: r, previous: prev }, i) =>
      <article key={key}>
        <span className="sales-symbol" aria-hidden="true">{icon}</span>
        <h3>{name}</h3><span>{enabled[i] ? "Продажи включены" : "Продажи выключены"}</span>
        <strong>{rub(r.revenue)}</strong><span>{delta(r.revenue,prev.revenue,true)} к прошлому периоду</span>
        <div className="sales-meter"><i style={{width: (c.revenue ? 100*r.revenue/c.revenue : 0)+"%"}} /></div>
        {([["Оплаты",r.sales],["Создано заказов", r.attempts],["С ID ЮKassa",r.issued],["Из заказов оплачено",r.converted],["Доля оплат от заказов",rate(r.converted,r.attempts)],["Сейчас отменены",r.canceled]] as const).map(([k,v]) => <div className="sales-line" key={k}>{k}<b>{v}</b></div>)}
      </article>)}</div>
    <p>Источник — заказы сайта. Исключены бесплатные выдачи и тестовые платежи с префиксом fake-. Выручка до комиссий и возвратов. Повторные попытки считаются отдельно. ID ЮKassa подтверждает создание платежа, переход на страницу оплаты смотрите ниже.</p>
    {metrics.state === "live" && <Journey p={p} selected={selected} current={metrics.current ?? null} previous={metrics.previous ?? null} />}
    <Funnel key={p.first+p.last} p={p} state={metrics.state} visits={metrics.visits} />
  </main>;
}
