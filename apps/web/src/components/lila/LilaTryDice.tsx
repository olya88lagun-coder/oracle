"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { getRandomRoll } from "@/lib/lila-dice";
import { lilaCellByNumber } from "@oracle/content/lila";
import { LILA_GAME_PATH, lilaCellImage } from "@/lib/lila-paths";
import { Die } from "./Die";

const ROLL_MS = 600;
const ENTRY_ROLL = 6;

export const TRY_DICE_HINT = `Чтобы войти в игру, нужна шестёрка. Бросок ничего не сохраняет: это только проба.`;

export function tryDiceCaption(roll: number | null): string {
  if (roll === null) return TRY_DICE_HINT;
  if (roll === ENTRY_ROLL) return "Выпала шестёрка! В партии вы бы открыли клетку 1 «Рождение». Пробный бросок в игру не переносится.";
  return `Выпало ${roll}. Чтобы войти в игру, нужна шестёрка, бросайте ещё.`;
}

// Проба первого броска прямо на странице: ничего не сохраняется и никуда не отправляется, настоящая партия — на /lila/igra
export function LilaTryDice() {
  const [roll, setRoll] = useState<number | null>(null);
  const [rolling, setRolling] = useState(false);
  const [throws, setThrows] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const throwDie = () => {
    if (rolling) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRoll(getRandomRoll());
      setThrows((count) => count + 1);
      return;
    }
    setRolling(true);
    timer.current = setTimeout(() => {
      setRoll(getRandomRoll());
      setThrows((count) => count + 1);
      setRolling(false);
    }, ROLL_MS);
  };

  return (
    <>
    <div className="dice-controls lila-home-dice" data-trial-result={roll ?? undefined}>
      <Die value={roll ?? 5} rolling={rolling} moveKey={throws} rollMs={ROLL_MS} />
      <div className="die-message">
        <button type="button" className="button button--lavender" disabled={rolling} onClick={throwDie}>
          <Icon name="dice-5" size={18} />
          {rolling ? "Бросаем…" : "Бросить кубик"}
        </button>
        <p role="status" className="dice-caption">
          {rolling ? "" : tryDiceCaption(roll)}
        </p>
      </div>
      {roll !== null && !rolling && (
        <Link className="button button--ghost" href={LILA_GAME_PATH}>
          {roll === ENTRY_ROLL ? "Начать партию с намерением" : "Перейти к бесплатной игре"}
        </Link>
      )}
    </div>
    {roll !== null && (
      <div className="lila-trial-card">
        <Image alt="" width={82} height={82} unoptimized src={lilaCellImage(lilaCellByNumber(1), "thumb")} />
        <div>
          <strong>{roll === ENTRY_ROLL ? "Рождение · вопрос первой клетки" : "Пока фишка у входа"}</strong>
          <p>{roll === ENTRY_ROLL ? lilaCellByNumber(1).questions[0] : "Какой один вопрос вам хочется прояснить? В самой игре вы сможете записать его перед первым броском."}</p>
        </div>
      </div>
    )}
    </>
  );
}
