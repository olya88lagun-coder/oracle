"use client";

import type { PaidPurchase, LilaGameRecord } from "@oracle/db";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { LILA_GAME_PATH, lilaHistoryPath } from "@/lib/lila-paths";
import { movesLabel } from "@/lib/lila-turn";
import { portraitReportTitle } from "@/lib/portrait-report-title";
import { formatIsoDate, reportPath } from "@/lib/report-offer";
import { activeGamesFirst, filterReports, HISTORY_PAGE_SIZE, historyWindow } from "./portrait-history";

export type PortraitReport = Omit<PaidPurchase, "paidAt"> & { paidAt: string };
export type PortraitGame = Pick<LilaGameRecord, "id" | "intention" | "status" | "mode" | "movesCount">;

const receivedDate = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

function ShowMore({ visible, total, onClick }: { visible: number; total: number; onClick: () => void }) {
  return (
    <div className="portrait-more">
      <p role="status">Показано {Math.min(visible, total)} из {total}</p>
      {visible < total && <button type="button" className="button" onClick={onClick}>Показать ещё<Icon name="chevron-down" /></button>}
    </div>
  );
}

export function PortraitReports({ reports }: { reports: PortraitReport[] }) {
  const [filter, setFilter] = useState("all");
  const [visible, setVisible] = useState(HISTORY_PAGE_SIZE);
  const filtered = filterReports(reports, filter);
  const products = [...new Set(reports.map((report) => report.product))];
  return (
    <section className="portrait-library" aria-labelledby="reports-heading">
      <div className="portrait-section-heading"><div><h2 id="reports-heading">Мои разборы</h2><p>Ваши сохранённые разборы, к которым можно вернуться.</p></div></div>
      {reports.length > 0 ? (
        <>
          <div className="portrait-filters" role="group" aria-label="Вид разбора">
            {[{ value: "all", label: "Все" }, ...products.map((product) => ({ value: product, label: portraitReportTitle(product) }))].map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => { setFilter(value); setVisible(HISTORY_PAGE_SIZE); }}>{label}</button>
            ))}
          </div>
          {filtered.length > 0 ? (
            <ul className="portrait-records">
              {historyWindow(filtered, visible).map((report) => (
                <li key={report.id} className="portrait-record">
                  <span className="portrait-record__icon"><Icon name={report.product === "year_book_2027" ? "sun" : report.product === "natal_report" ? "sun" : report.product === "thread_report" ? "list" : "grid-3x3"} size={24} /></span>
                  <div className="portrait-record__body">
                    <h3>{portraitReportTitle(report.product)}</h3>
                    <p>Дата рождения: {formatIsoDate(report.birthDate)}</p>
                    <p className="portrait-record__date">Покупка от {receivedDate.format(new Date(report.paidAt))}</p>
                  </div>
                  <span className="portrait-status"><Icon name={report.ready ? "check" : "circle-play"} />{report.ready ? "Готов" : "Готовится"}</span>
                  <Link className="portrait-record__link" href={reportPath(report.id)}>Открыть разбор<Icon name="arrow-right" /></Link>
                </li>
              ))}
            </ul>
          ) : <div className="portrait-empty"><p>Разборов этого вида пока нет.</p><button className="button" type="button" onClick={() => { setFilter("all"); setVisible(HISTORY_PAGE_SIZE); }}>Показать все разборы</button></div>}
          <ShowMore visible={visible} total={filtered.length} onClick={() => setVisible(visible + HISTORY_PAGE_SIZE)} />
        </>
      ) : (
        <div className="portrait-empty"><Icon name="list" size={32} /><h3>Ваши разборы будут здесь</h3><p>После покупки разбор появится в этом разделе. Его можно открыть в любое время.</p><Link className="button" href="/matrica-sudby">Перейти к матрице<Icon name="arrow-right" /></Link></div>
      )}
    </section>
  );
}

export function PortraitGames({ games }: { games: PortraitGame[] }) {
  const [visible, setVisible] = useState(HISTORY_PAGE_SIZE);
  const sorted = activeGamesFirst(games);
  return (
    <section className="portrait-library" aria-labelledby="games-heading">
      <div className="portrait-section-heading"><div><h2 id="games-heading">Моя Лила</h2><p>Ваши намерения, пройденные ходы и записи.</p></div><Link className="button" href={LILA_GAME_PATH}><Icon name="plus" />Новая партия</Link></div>
      {games.length > 0 ? <>
        <ul className="portrait-records portrait-records--games">
          {historyWindow(sorted, visible).map((game) => (
            <li key={game.id} className="portrait-record">
              <span className="portrait-record__icon"><Icon name="dice-5" size={24} /></span>
              <div className="portrait-record__body"><h3>«{game.intention}»</h3><p>{movesLabel(game.movesCount)} · {game.mode === "guided" ? "С проводником" : "Без проводника"}</p></div>
              <span className="portrait-status"><Icon name={game.status === "active" ? "circle-play" : "check"} />{game.status === "active" ? "Идёт" : "Завершена"}</span>
              <Link className="portrait-record__link" href={game.status === "active" ? LILA_GAME_PATH : lilaHistoryPath(game.id)}>{game.status === "active" ? "Продолжить партию" : "Открыть партию"}<Icon name="arrow-right" /></Link>
            </li>
          ))}
        </ul>
        <ShowMore visible={visible} total={games.length} onClick={() => setVisible(visible + HISTORY_PAGE_SIZE)} />
      </> : <div className="portrait-empty"><Icon name="dice-5" size={32} /><h3>Начните с одного вопроса</h3><p>Сыграйте в Лилу, чтобы исследовать своё намерение. Сохранённые партии и записи появятся здесь.</p><Link className="button" href={LILA_GAME_PATH}>Играть в Лилу<Icon name="arrow-right" /></Link></div>}
    </section>
  );
}
