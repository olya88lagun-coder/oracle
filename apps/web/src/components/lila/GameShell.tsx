"use client";

import "./play.css";
import { lilaCellByNumber } from "@oracle/content/lila";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LILA_SESSION_PRICE_KOPECKS } from "@oracle/core";
import { formatRubles } from "@/lib/legal";
import { selectGuide } from "./GuidedLink";
import { Icon } from "@/components/Icon";
import { reachGoal } from "@/lib/analytics";
import { guestApi, importGuestGame, lilaErrorMessage, serverApi, startServerGame } from "@/lib/lila-api";
import { clearGuestGame, guestStart, guestView, readGuestGame, writeGuestGame, type GuestGame } from "@/lib/lila-guest";
import { LILA_GAME_PATH, LILA_PATH, lilaCellImage } from "@/lib/lila-paths";
import { clearLilaDraft, readLilaDraft } from "@/lib/lila-draft";
import { movesLabel, openedCells, trailOf } from "@/lib/lila-turn";
import type { GameView } from "@/lib/lila-view";
import { loginHref } from "@/lib/next-path";
import { GamePlay } from "./GamePlay";
import { IntentionForm } from "./IntentionForm";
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
    const highlights = [...new Set(path)].slice(-4);
    return (
      <div className="lila-play">
        <header className="game-heading">
          <h1>Партия завершена</h1>
          <Link className="text-link" href={LILA_PATH}>
            О Лиле
            <Icon name="arrow-up-right" />
          </Link>
        </header>
        <p className="game-intention">{game.intention}</p>
        <div className="game-meta">
          <span>{movesLabel(game.movesCount)}</span>
          <span>Открыто клеток · {openedCells(game)} / 72</span>
          <span>{game.mode === "guided" ? "С проводником" : "Без проводника"}</span>
        </div>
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
        {game.mode !== "guided" && guidedEnabled && (
          <section className="lila-next-guide">
            <h2>Следующая партия с проводником</h2>
            <p>В новой партии ИИ свяжет ходы с вашим вопросом и записями. В конце вы получите четыре главы с наблюдениями и шагом на неделю, а также PDF.</p>
            <Link href="/lila/primer" className="text-link">Посмотреть пример итога →</Link>
            <button type="button" className="button button--lavender" onClick={() => chooseNewGame(true)}>
              Новая игра с проводником{ownerFree ? " бесплатно" : " · " + formatRubles(LILA_SESSION_PRICE_KOPECKS)}
            </button>
            <p className="hint">Проводник подключается с первого хода новой игры. История этой партии ниже.</p>
          </section>
        )}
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
    guest ? <SaveGameBanner guest={guest} hasActive onSave={(replace) => void save(replace)} onDiscard={discard} /> : null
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
