import { eventById, type EventId } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import type { SignId } from "@oracle/core/natal";
import { NATAL_CHAPTER_IDS, type NatalChapterId } from "@oracle/core/natal-report";
import { SIGN_ORDER } from "@/lib/natal-copy";
import type { IntentStorage } from "@/lib/matrix-save";
import type { NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import { BOOK_TOPICS, type BookTopicId } from "./bookTopics";
import { NATAL_PENDING_KEY, takeNatalSaveIntent } from "@/lib/natal-save";

// Separate from save-to-portrait: resuming a book must never cause a profile write.
const KEY = "oracle-natal-book-return";
const TTL = 30 * 60_000;
export type SolarOrder = { year: number; place: NatalInput["city"] };
export type BookPreview = { sign?: SignId; chapter?: NatalChapterId };
type BookReturn = { preview?: BookPreview; solar?: SolarOrder; eclipseId?: EventId; input: NatalInput; choice: ZoneChoice | null; topic: BookTopicId | null };

export function rememberBook(storage: IntentStorage | null, { input, choice, topic, eclipseId, solar, preview }: BookReturn) {
  if (!storage) return false;
  try {
    const { date, time, city: { name, latitude, longitude, zone } } = input;
    const place = solar?.place;
    const solarReturn = solar && place ? {
      year: solar.year,
      city: { name: place.name, latitude: place.latitude, longitude: place.longitude, zone: place.zone },
    } : undefined;
    storage.removeItem(NATAL_PENDING_KEY);
    storage.removeItem(KEY);
    storage.setItem(KEY, JSON.stringify({
      date, time, city: { name, latitude, longitude, zone }, choice, topic, preview, eclipseId, solar: solarReturn, created: Date.now(),
    }));
    return true;
  } catch {
    return false;
  }
}

// VK always returns to the existing allowlisted natal route. Only the fixed
// destinations below can resume an order. Never trust a URL from storage.
export function bookDestination(storage: IntentStorage | null) {
  const intent = readBook(storage, false);
  return intent?.solar ? "solar" : intent?.eclipseId ? "eclipse" : null;
}

export function hasEclipseBook(storage: IntentStorage | null) {
  return bookDestination(storage) === "eclipse";
}

// Login can display the illustration and chapter, but only the calculator consumes the order.
export function bookPreview(storage: IntentStorage | null): BookPreview | null {
  return readBook(storage, false)?.preview ?? null;
}

export function takeBook(storage: IntentStorage | null): BookReturn | null {
  return readBook(storage, true);
}

function readBook(storage: IntentStorage | null, consume: boolean): BookReturn | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    if (consume) storage.removeItem(KEY);
    const { created, choice, topic, eclipseId, solar, preview } = JSON.parse(raw);
    const age = Date.now() - created;
    if (typeof created !== "number" || age < 0 || age > TTL) return null;
    if (choice !== null && choice !== "first" && choice !== "second") return null;
    // Reuse the portrait parser against the isolated string, never the live portrait key.
    const input = takeNatalSaveIntent({ getItem: () => raw, removeItem() {}, setItem() {} });
    if (!input?.time) return null;
    const sign = SIGN_ORDER.find(id => id === preview?.sign);
    const chapter = NATAL_CHAPTER_IDS.find(id => id === preview?.chapter);
    const order = {
      input, choice, topic: BOOK_TOPICS.find(item => item.id === topic)?.id ?? null,
      ...(sign || chapter ? { preview: { sign, chapter } } : {}),
    };
    if (solar !== undefined) {
      if (eclipseId !== undefined || !Number.isInteger(solar?.year) || solar.year <= Number(input.date.slice(0, 4)) || solar.year > 9999) return null;
      const cityData = JSON.stringify({ date: input.date, time: input.time, city: solar.city });
      const place = takeNatalSaveIntent({ getItem: () => cityData, removeItem() {}, setItem() {} })?.city;
      if (!place) return null;
      new Intl.DateTimeFormat("ru", { timeZone: place.zone });
      return { solar: { year: solar.year, place }, ...order };
    }
    const event = eventById(eclipseId);
    return { ...(event ? { eclipseId: event.id } : {}), ...order };
  } catch {
    return null;
  }
}
