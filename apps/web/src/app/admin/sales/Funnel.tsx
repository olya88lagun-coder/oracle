"use client";

import { useState } from "react";
import { label, products, type Period } from "./model";
import { newGoalsSince, parseSnapshot, visibleCount } from "./goals";

const steps = ["Открыли пример","Нажали «Войти»","Перешли в VK","Вернулись после входа","Начали ввод почты","Ошибка в почте","Отправили форму","Ошибка сохранения данных","Переход к оплате","Ошибка оформления"];
export function Funnel({ p, state, visits }: { p: Period; state: string; visits?: number[] }) {
  const [snapshot, setSnapshot] = useState<number[] | null>(null);
  const [invalid, setInvalid] = useState(false);
  const counts = visits ?? snapshot;
  const count = (i: number) => visibleCount(i, p.last, counts ?? undefined);
  return <section>
    <h2>Все цели по продуктам</h2>
    <p>Целевые визиты Яндекс Метрики за период. У одного визита может быть несколько целей. Расчёты Матрицы вручную и открытия из Аркана учитываются отдельно. Визиты на разных шагах могут принадлежать разным людям, поэтому их разность не показывает число ушедших.</p>
    <div className="sales-panel">
      {!visits && <details open={!snapshot}>
        <summary>{state === "error" ? "Метрика не ответила" : "Автозагрузка Метрики не подключена"} · вставить сводку</summary>
        <p>Для автозагрузки нужен серверный доступ ORACLE_METRIKA_TOKEN. Можно вставить строку OR1 за {label(p.first)} — {label(p.last)}. Она останется только на этой странице до перезагрузки. Токены сюда не вводите.</p>
        <form onSubmit={e => {
          e.preventDefault();
          const result = parseSnapshot(String(new FormData(e.currentTarget).get("summary")), p);
          setInvalid(!result);
          if (result) setSnapshot(result);
        }}>
          <input aria-label="Сводка OR1" name="summary" placeholder="OR1 …" autoComplete="off" maxLength={480} required />
          <button>Применить</button>
        </form>
        {invalid && <p role="alert">Проверьте даты и формат строки. Сводка не применена.</p>}
      </details>}
      <p>{visits ? "Источник · API Метрики" : snapshot ? "Источник · введённая сводка" : "Прочерк означает отсутствие данных."} <a target="_blank" rel="noreferrer" href={"https://metrika.yandex.ru/stat/conversion_rate?id=113068094&period="+p.first+"%3A"+p.last}>Открыть цели ↗</a></p>
      {p.first <= newGoalsSince && <p>С 25 декабря 2026 года доступны цели Нити и новые шаги оформления. До этой даты указано «н/д», при пересечении даты охват неполный.</p>}
      <div className="sales-goals">
        {products.filter(p => p.key !== "year_book_2027").map(({key,name}, i) => <div key={key}><h3>{name}</h3>
          {[i === 2 ? "Начали игру" : "Рассчитали","Увидели предложение",i === 2 ? "Нажали оплату" : "Выбрали разбор","Цель оплаты"].map((s,j) =>
            <div key={s} className="sales-line">{s}<b>{count(4*i+j)}</b></div>)}
        </div>)}
      </div>
      <p>«Мой 2027» · оплаты и выдача книги учитываются в продажах. При подключённой Метрике шаги покупки видны в разделе «Мой 2027».</p>
      <p>Совместимость · расчёт {count(16)} · показ {count(17)} · клик {count(18)}. Платёж за этот разбор учитывается в Матрице. Для Матрицы, натальной карты и Нити выбор разбора включает переход гостя ко входу. Для Лилы вход считается отдельно.</p>
      <h3>Оформление · все продукты</h3>
      <div className="sales-steps">{steps.map((s,i)=><div className="sales-line" key={s}>{s}<b>{count(19+i)}</b></div>)}</div>
      <p>Пример и вход в VK необязательны. Общие цели оформления не распределены между продуктами. Оплаты сверяйте с заказами в верхней части страницы.</p>
    </div>
  </section>;
}
