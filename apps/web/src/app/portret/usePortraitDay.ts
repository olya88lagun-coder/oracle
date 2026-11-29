"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DrawCard } from "@/components/taro/TaroDraw";
import { reachGoal } from "@/lib/analytics";
import { browserStorage } from "@/lib/birth-date-storage";
import { addSeenCard, moscowDayKey, pickCardIndex, readDayCard, TARO_DAY_KEY, writeDayCard } from "@/lib/taro-day";
import { diaryDeletedKey, diaryStorageKey, portraitDiaryDeleted, readPortraitDiary, savePortraitDay, type DiaryEntries } from "./portrait-day";

type DayState = { today: string; entries: DiaryEntries; card: DrawCard | null; ready: boolean; closed: boolean; error: string };
const STORAGE_ERROR = "Не удалось сохранить дневник в браузере. Проверьте разрешение на хранение данных и свободное место. Ваш текст остаётся на экране.";

export function usePortraitDay(userId: string, cards: readonly DrawCard[]) {
  const validCards = useMemo(() => new Set(cards.map((card) => card.slug)), [cards]);
  const todayRef = useRef("");
  const closedRef = useRef(false);
  const [state, setState] = useState<DayState>({ today: "", entries: {}, card: null, ready: false, closed: false, error: "" });

  useEffect(() => {
    function closeDiary() {
      closedRef.current = true;
      setState({ today: moscowDayKey(new Date()), entries: {}, card: null, ready: true, closed: true, error: "" });
    }
    function refresh() {
      if (closedRef.current) return;
      const now = new Date();
      const today = moscowDayKey(now);
      todayRef.current = today;
      const storage = browserStorage();
      if (portraitDiaryDeleted(storage, userId)) { closeDiary(); return; }
      let result = readPortraitDiary(storage, userId, validCards);
      const shared = readDayCard(storage, now);
      const slug = result.entries[today]?.card ?? shared;
      const card = cards.find((item) => item.slug === slug) ?? null;
      // A card already drawn on the public Tarot page is also today's practice.
      if (card && result.ok && !result.entries[today]?.card) result = savePortraitDay(storage, userId, today, { card: card.slug }, validCards);
      setState((previous) => ({
        today, ready: true, closed: false,
        entries: result.ok ? result.entries : previous.entries,
        card: card ?? (previous.today === today ? previous.card : null),
        error: result.ok ? "" : "Не удалось прочитать или сохранить дневник. Записи хранятся только в этом браузере; проверьте доступ к хранилищу.",
      }));
    }
    refresh();
    const onStorage = (event: StorageEvent) => {
      if ((event.key === diaryStorageKey(userId) && event.newValue === null) || (event.key === diaryDeletedKey(userId) && event.newValue === "1")) { closeDiary(); return; }
      if (event.key === null || event.key === diaryStorageKey(userId) || event.key === TARO_DAY_KEY) refresh();
    };
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = window.setInterval(() => { if (moscowDayKey(new Date()) !== todayRef.current) refresh(); }, 15_000);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [userId, cards, validCards]);

  function draw() {
    if (!state.ready || closedRef.current || cards.length === 0) return;
    const now = new Date();
    const today = moscowDayKey(now);
    const storage = browserStorage();
    if (portraitDiaryDeleted(storage, userId)) return;
    const stored = readPortraitDiary(storage, userId, validCards);
    const existing = stored.entries[today]?.card ?? readDayCard(storage, now);
    const card = cards.find((item) => item.slug === existing) ?? (state.today === today ? state.card : null) ?? cards[pickCardIndex(cards.length)];
    if (!card) return;
    writeDayCard(storage, now, card.slug);
    addSeenCard(storage, card.slug);
    const result = savePortraitDay(storage, userId, today, { card: card.slug }, validCards);
    todayRef.current = today;
    setState((previous) => ({ today, card, ready: true, closed: false, entries: result.ok ? result.entries : previous.entries, error: result.ok ? "" : STORAGE_ERROR }));
    if (!existing && !state.card) reachGoal("taro_draw");
  }

  function saveNote(day: string, note: string): boolean {
    if (closedRef.current) return false;
    const today = moscowDayKey(new Date());
    if (day > today) return false;
    const result = savePortraitDay(browserStorage(), userId, day, { note }, validCards);
    setState((previous) => ({ ...previous, entries: result.ok ? result.entries : previous.entries, error: result.ok ? "" : STORAGE_ERROR }));
    return result.ok;
  }

  return { ...state, draw, saveNote };
}
