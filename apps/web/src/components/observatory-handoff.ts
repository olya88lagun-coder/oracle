// Одноразовая передача данных между страницами в пределах вкладки.
// Не использовать URL, localStorage или сервер для личных исходных данных.
import type { City } from "@oracle/geo";

type Inputs = {
  square: { a: string };
  personalYear: { a: string };
  thread: { a: string };
  squareReturn: { a: string; b?: string; entry: string };
  squarePair: { a: string };
  compat: { a: string; b: string };
  natal: { date: string; time: string; unknownTime: boolean; city: City };
  spread: { question: string };
};
const prefix = "oracle:home-handoff:";
const ttl = 5 * 60 * 1000;

export function writeHomeHandoff<K extends keyof Inputs>(key: K, value: Inputs[K]): boolean {
  try {
    sessionStorage.setItem(prefix + key, JSON.stringify({ value, expires: Date.now() + ttl }));
    return true;
  } catch { return false; }
}

export function takeHomeHandoff<K extends keyof Inputs>(key: K): Inputs[K] | null {
  try {
    const raw = sessionStorage.getItem(prefix + key);
    sessionStorage.removeItem(prefix + key);
    if (!raw) return null;
    const record = JSON.parse(raw) as { value: Inputs[K]; expires: number };
    return Number.isFinite(record.expires) && record.expires >= Date.now() && record.expires <= Date.now() + ttl ? record.value : null;
  } catch { return null; }
}

