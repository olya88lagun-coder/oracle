"use client";

import "./play.css";
import { lilaCellByNumber } from "@oracle/content/lila";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LILA_GOAL_CELL, LILA_SESSION_PRICE_KOPECKS } from "@oracle/core";
import { formatRubles } from "@/lib/legal";
import { selectGuide } from "./GuidedLink";
import { Icon } from "@/components/Icon";
import { reachGoal } from "@/lib/analytics";
import { guestApi, importGuestGame, lilaErrorMessage, serverApi, startServerGame } from "@/lib/lila-api";
import { clearGuestGame, guestStart, guestView, readGuestGame, writeGuestGame, type GuestGame } from "@/lib/lila-guest";
import { LILA_GAME_PATH, LILA_PATH, lilaCellImage } from "@/lib/lila-paths";
import { clearLilaDraft, readLilaDraft } from "@/lib/lila-draft";
import { describeGameFacts, openedCells, trailOf } from "@/lib/lila-turn";
import type { GameView } from "@/lib/lila-view";
import { loginHref } from "@/lib/next-path";
import { GamePlay } from "./GamePlay";
import { IntentionForm } from "./IntentionForm";
import { GuideBook } from "./GuideBook";
import { MoveHistory } from "./MoveHistory";
import { PathPosterButton } from "./PathPosterButton";
import { SaveGameBanner } from "./SaveGameBanner";

type Props = { initialGame: GameView | null; signedIn: boolean; images: string[]; guidedEnabled?: boolean; guidedRequested?: boolean; ownerFree?: boolean };

const storage = (): Storage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};

export function GameShell({ initialGame, signedIn, images, guidedEnabled = false, guidedRequested = false, ownerFree = false }: Props) {
  const [game, setGame] = useState<GameView | null>(initialGame);
  const [guest, setGuest] = useState<GuestGame | null>(null);
  const [ready, setReady] = useState(signedIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Завершённая партия показывается историей, пока игрок не нажмёт «Новая партия»
  const [newGame, setNewGame] = useState(false);
  const [withGuide, setWithGuide] = useState(guidedRequested && guidedEnabled);

  function showGame(next: GameView) {
    setGame(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function chooseNewGame(guided: boolean) {
    if (guided && !ownerFree) selectGuide("finish");
    setWithGuide(guided);
    setNewGame(true);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // Гостевая партия читается только в браузере; вошедшему она предлагается к переносу
  useEffect(() => {
    const saved = readGuestGame(storage());
    const draft = readLilaDraft(storage());
    const started = initialGame ?? (!signedIn && saved ? guestView(saved) : null);
    if (draft && started?.status === "active" && draft.text.replace(/\s+/g, " ").trim() === started.intention) clearLilaDraft(storage());
    setWithGuide(guidedRequested && guidedEnabled);
    if (guidedRequested && guidedEnabled && started && started.status !== "active") setNewGame(true);
    setGuest(saved);
    if (!signedIn && saved) setGame(guestView(saved));
    setReady(true);
  }, [signedIn, initialGame, guidedRequested, guidedEnabled]);

  async function start(intention: string) {
    setBusy(true);
    setError(null);
    if (!signedIn) {
      const next = guestStart(intention.replace(/\s+/g, " ").trim());
      writeGuestGame(storage(), next);
      clearLilaDraft(storage());
      setGuest(next);
      showGame(guestView(next));
      setNewGame(false);
      reachGoal("lila_start");
      setBusy(false);
      return;
    }
    const result = await startServerGame(intention);
    setBusy(false);
    if (!result.ok) return setError(lilaErrorMessage(result.error));
    clearLilaDraft(storage());
    reachGoal("lila_start");
    showGame(result.game);
    setNewGame(false);
  }

  async function save(replace: boolean) {
    if (!guest) return;
    setError(null);
    const result = await importGuestGame(guest, replace);
    if (!result.ok) return setError(lilaErrorMessage(result.error));
    clearGuestGame(storage());
    setGuest(null);
    setGame(result.game);
    reachGoal("lila_save");
  }

  const discard = () => {
    clearGuestGame(storage());
    setGuest(null);
  };

  if (!ready) {
    return (
      <div className="lila-loading">
        <h1>Лила</h1>
        <p role="status">Загружаем партию…</p>
      </div>
    );
  }

  const active = game && game.status === "active" ? game : null;
  if (!active && game && !newGame) {
    const path = trailOf(game);
    const highlights = [...new Set([...path].reverse())].slice(0, 4).reverse();
    const last = path.at(-1);
    const reachedGoal = game.position === LILA_GOAL_CELL;
    const offer = game.mode === "free" && guidedEnabled;
    return (
      <div className="lila-play">
        <div className="lila-finish" data-offer={offer || undefined}>
          <header className="lila-finale">
            <Image src={lilaCellImage(lilaCellByNumber(last ?? 1))} width={960} height={960} alt="" unoptimized priority />
            <div>
              <Link href={LILA_PATH} className="text-link">Лила <Icon name="arrow-up-right" /></Link>
              <span> · {reachedGoal ? "Цель достигнута" : "Партия завершена"}</span>
            </div>
            <h1>{reachedGoal ? "Вы прошли свой путь" : last ? "Ваш путь в Лиле" : "Время для вопроса"}</h1>
            <p>«{game.intention}»</p>
            <div>{describeGameFacts(game)}</div>
            {!last && <p>Шестёрка так и не выпала. Как бы вы сформулировали свой вопрос сейчас?</p>}
          </header>
          {offer && (
            <section className="lila-next-guide lila-book-offer">
              <GuideBook />
              <h2>Следующая партия с проводником</h2>
              <p>С первого хода ИИ связывает клетки с вашим вопросом и записями. Если вы вернётесь на знакомую клетку, он поможет заметить, что изменилось.</p>
              <p>В конце новой игры вы получите личную книгу из четырёх глав и один шаг на ближайшую неделю. Книгу можно скачать в PDF.</p>
              <Link href="/lila/primer" className="text-link">Посмотреть пример книги →</Link>
              <button type="button" className="button button--lavender" onClick={() => chooseNewGame(true)}>
                Новая игра с проводником{ownerFree ? " бесплатно" : " · " + formatRubles(LILA_SESSION_PRICE_KOPECKS)}
              </button>
              {!ownerFree && <p className="hint">Разовая оплата за новую партию. Без подписки.</p>}
            </section>
          )}
          <div className="lila-recap">
            {highlights.length > 0 && (
              <div className="lila-memories">
                <h2>Какая клетка запомнилась вам больше всего?</h2>
                <ul>
                  {highlights.map((number) => {
                    const cell = lilaCellByNumber(number);
                    return <li key={number}>
                      <Image src={lilaCellImage(cell, "thumb")} alt="" width={160} height={160} unoptimized />
                      <span>{number} · {cell.name}</span>
                    </li>;
                  })}
                </ul>
              </div>
            )}
            <div className="row finished-poster">
              <PathPosterButton trail={path} moves={game.movesCount} opened={openedCells(game)} />
            </div>
          </div>
        </div>
        <div className="finished-history">
          <MoveHistory game={game} />
        </div>
        <div className="game-ending">
          <p role="status">
            История партии сохранена {signedIn ? <>в <Link href="/portret">«Моём портрете»</Link></> : "в этом браузере"}.
          </p>
          <button type="button" className="quiet" onClick={() => chooseNewGame(false)}>
            <Icon name="plus" />
            Новая партия
          </button>
        </div>
      </div>
    );
  }

  if (!active) {
    return (
      <div className="game-start-layout">
        <section className="game-start-copy">
          <h1>Лила</h1>
          <p>Игра с намерением на поле из 72 клеток — повод посмотреть на свой вопрос по-новому.</p>
          <Image className="start-art" src="/lila/board-base.webp" alt="Поле игры Лила" width={1920} height={1720} unoptimized />
        </section>
        <div>
          {signedIn && guest && !game && <SaveGameBanner guest={guest} onSave={(replace) => void save(replace)} onDiscard={discard} />}
          <IntentionForm withGuide={withGuide} onModeChange={setWithGuide} busy={busy} error={error} onStart={(text) => void start(text)} guided={guidedEnabled ? { signedIn, free: ownerFree } : null} guest={!signedIn} />
        </div>
      </div>
    );
  }

  const notice = signedIn ? (
    guest ? (
      <details className="lila-saved">
        <summary>В браузере есть ещё одна партия</summary>
        <SaveGameBanner guest={guest} hasActive onSave={(replace) => void save(replace)} onDiscard={discard} />
      </details>
    ) : null
  ) : (
    <div className="guest-save">
      <p>Гостевая партия доступна в этом браузере.</p>
      <Link href={loginHref(LILA_GAME_PATH)}>
        <Icon name="log-in" />
        Сохранить в профиле через VK
      </Link>
    </div>
  );

  const banner = <>
    {withGuide && active.mode !== "guided" && <p className="hint">У вас уже идёт бесплатная партия. Начать новую с проводником можно после её завершения.</p>}
    {notice}
  </>;
  return <GamePlay offerEnabled={guidedEnabled} key={active.id} initial={active} api={signedIn ? serverApi(active.id) : guestApi(storage())} images={images} onClosed={showGame} notice={banner} />;
}
