import { formatBirthDateRu, toIsoDate } from "@oracle/core";
import { listLilaGames, listPaidPurchases } from "@oracle/db";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { drawCards } from "@/components/taro/draw-cards";
import { Icon } from "@/components/Icon";
import { LogoutButton } from "@/components/LogoutButton";
import { LILA_GAME_PATH } from "@/lib/lila-paths";
import { portraitNatalLine } from "@/lib/natal-copy";
import { NATAL_PATH } from "@/lib/natal-paths";
import { getDb } from "@/server/db";
import { loadPortrait } from "@/server/profile-service";
import { isOwnerUser } from "@/server/owner";
import { currentUser } from "@/server/viewer";
import { BirthDateForm } from "./BirthDateForm";
import { PortraitGames, PortraitReports } from "./PortraitHistory";
import { PortraitOverview } from "./PortraitOverview";
import { PortraitTabs } from "./PortraitTabs";
import { PortraitDay } from "./PortraitDay";
import "./portrait.css";

export const metadata: Metadata = { title: "Мой портрет" };

function PortraitBackdrop() {
  return <div className="portrait-backdrop" aria-hidden="true"><Image src="/portrait.webp" alt="" fill priority unoptimized sizes="(min-width: 900px) 70vw, 100vw" /></div>;
}

export default async function PortraitPage() {
  const user = await currentUser();
  if (!user) {
    return (
      <main className="workspace portrait-page">
        <PortraitBackdrop />
        <div className="matrix-wrap"><div className="guest-portrait">
          <h1>Мой портрет</h1>
          <p>После входа в портрете хранятся дата рождения (одна для всех практик, вводить заново не придётся), ваши партии Лилы с записями и купленные разборы. Без входа гостевая партия Лилы остаётся только в этом браузере.</p>
          <Link className="button button--lavender" href="/login"><Icon name="log-in" />Войти через VK ID</Link>
          <Link className="text-link" href={LILA_GAME_PATH}>Играть в Лилу без входа<Icon name="arrow-right" /></Link>
        </div></div>
      </main>
    );
  }

  const db = getDb();
  const [{ birthDate, time, place }, reports, games, owner] = await Promise.all([
    loadPortrait({ db, now: () => new Date() }, user.id),
    listPaidPurchases(db, user.id),
    listLilaGames(db, user.id),
    isOwnerUser(user.id),
  ]);
  const natalLine = birthDate && place ? portraitNatalLine({ date: toIsoDate(birthDate), time, placeName: place.name }) : null;
  const overview = (
    <>
      <section className="portrait-profile" aria-label="Данные рождения">
        <div className="portrait-profile__summary"><Icon name="sun" size={22} /><div><span>Данные рождения</span><p>{birthDate ? formatBirthDateRu(birthDate) : "Добавьте дату для ваших расчётов"}{place && <span className="portrait-profile__place">{time ?? "Время не указано"} · {place.name}</span>}</p></div></div>
        <details className="portrait-profile__edit" open={!birthDate}>
          <summary>{birthDate ? "Изменить данные" : "Добавить дату"}<Icon name="chevron-down" /></summary>
          <div><BirthDateForm initial={birthDate ? toIsoDate(birthDate) : null} /><p>Одна дата — для всех практик.</p><Link className="text-link" href={NATAL_PATH}>Изменить время и место рождения<Icon name="arrow-right" /></Link></div>
        </details>
      </section>
      <PortraitOverview birthDate={birthDate} natalLine={natalLine} activeGame={games.find((game) => game.status === "active")} />
    </>
  );

  return (
    <main className="workspace portrait-page portrait-account">
      <PortraitBackdrop />
      <div className="matrix-wrap portrait-container">
        <header className="portrait-heading">
          <div><h1>Мой портрет</h1><p>Здравствуйте, {user.displayName.split(" ")[0]}</p><p className="portrait-heading__description">Ваши расчёты, разборы и партии — в одном месте.</p></div>
          <details className="portrait-settings"><summary>Настройки<Icon name="chevron-down" /></summary><div><LogoutButton /><Link href="/portret/delete" className="account-action"><Icon name="trash-2" />Удалить мои данные</Link></div></details>
        </header>
        {owner && <p><Link className="text-link" prefetch={false} href="/admin/sales">Продажи и конверсия →</Link></p>}
        <Suspense fallback={<p role="status">Открываем ваш день…</p>}>
          <PortraitTabs day={<PortraitDay key={user.id} userId={user.id} cards={drawCards()} />} overview={overview} reportsCount={reports.length} gamesCount={games.length}
            reports={<PortraitReports reports={reports.map((report) => ({ ...report, paidAt: report.paidAt.toISOString() }))} />}
            lila={<PortraitGames games={games.map(({ id, intention, status, mode, movesCount }) => ({ id, intention, status, mode, movesCount }))} />} />
        </Suspense>
      </div>
    </main>
  );
}
