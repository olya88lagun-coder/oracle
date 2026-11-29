export const PORTRAIT_NOTE_LIMIT = 600;
export type DiaryEntry = { card: string | null; note: string };
export type DiaryEntries = Record<string, DiaryEntry>;
export type DiaryResult = { ok: boolean; entries: DiaryEntries };
type DiaryStorage = Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;

export const diaryStorageKey = (userId: string) => `portrait:diary:v1:${encodeURIComponent(userId)}`;
export const diaryDeletedKey = (userId: string) => `${diaryStorageKey(userId)}:deleted`;

export function portraitDiaryDeleted(storage: DiaryStorage, userId: string): boolean {
  try { return storage?.getItem(diaryDeletedKey(userId)) === "1"; } catch { return false; }
}

export function isDiaryDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function readPortraitDiary(storage: DiaryStorage, userId: string, cards: ReadonlySet<string>): DiaryResult {
  try {
    if (!storage) return { ok: false, entries: {} };
    if (portraitDiaryDeleted(storage, userId)) return { ok: false, entries: {} };
    const raw = storage.getItem(diaryStorageKey(userId));
    if (raw === null) return { ok: true, entries: {} };
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1 || !("entries" in value) || !value.entries || typeof value.entries !== "object" || Array.isArray(value.entries)) return { ok: false, entries: {} };
    const entries: DiaryEntries = {};
    for (const [day, item] of Object.entries(value.entries)) {
      if (!isDiaryDay(day) || !item || typeof item !== "object") continue;
      const card = "card" in item && typeof item.card === "string" && cards.has(item.card) ? item.card : null;
      const note = "note" in item && typeof item.note === "string" ? item.note.trim().slice(0, PORTRAIT_NOTE_LIMIT) : "";
      if (card || note) entries[day] = { card, note };
    }
    return { ok: true, entries };
  } catch {
    return { ok: false, entries: {} };
  }
}

// Read immediately before each save so another tab's other days are not lost.
export function savePortraitDay(storage: DiaryStorage, userId: string, day: string, patch: Partial<DiaryEntry>, cards: ReadonlySet<string>): DiaryResult {
  const current = readPortraitDiary(storage, userId, cards);
  if (!current.ok || !storage || !isDiaryDay(day)) return { ...current, ok: false };
  const previous = current.entries[day];
  const candidate = previous?.card ?? patch.card;
  const card = candidate && cards.has(candidate) ? candidate : null;
  const note = (patch.note ?? previous?.note ?? "").trim().slice(0, PORTRAIT_NOTE_LIMIT);
  const entries = { ...current.entries };
  if (card || note) entries[day] = { card, note };
  else delete entries[day];
  try {
    storage.setItem(diaryStorageKey(userId), JSON.stringify({ version: 1, entries }));
    return { ok: true, entries };
  } catch {
    return { ...current, ok: false };
  }
}

export function clearPortraitDiary(storage: DiaryStorage, userId: string): boolean {
  try {
    if (!storage) return false;
    // Other open tabs must not import the shared Tarot card after deletion.
    try { storage.setItem(diaryDeletedKey(userId), "1"); } catch { /* Still try to remove the personal record if storage is full. */ }
    storage.removeItem(diaryStorageKey(userId));
    return true;
  } catch {
    return false;
  }
}

export function calendarDays(month: string): (string | null)[] {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const first = new Date(`${month}-01T12:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const length = Math.ceil((offset + last.getUTCDate()) / 7) * 7;
  return Array.from({ length }, (_, index) => {
    const day = index - offset + 1;
    return day > 0 && day <= last.getUTCDate() ? `${month}-${String(day).padStart(2, "0")}` : null;
  });
}

export function shiftDiaryMonth(month: string, offset: number): string {
  const date = new Date(`${month}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export function weekPracticeDays(entries: DiaryEntries, today: string): number {
  const monday = new Date(`${today}T12:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  const start = monday.toISOString().slice(0, 10);
  return Object.entries(entries).filter(([day, entry]) => day >= start && day <= today && (entry.card || entry.note)).length;
}
