import { eventById, type EventId } from "@/app/natalnaya-karta/zatmeniya-2027/calendar";
import type { IntentStorage } from "@/lib/matrix-save";
import type { NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import { OFFER_TOPICS, type OfferTopicId } from "@/lib/natal-offer-topics";
import { NATAL_PENDING_KEY, takeNatalSaveIntent } from "@/lib/natal-save";

// Separate from save-to-portrait: resuming a book must never cause a profile write.
const KEY = "oracle-natal-book-return";
const TTL = 30 * 60_000;
export type SolarOrder = { year: number; place: NatalInput["city"] };
type BookReturn = { solar?: SolarOrder; eclipseId?: EventId; input: NatalInput; choice: ZoneChoice | null; topic: OfferTopicId | null };

export function rememberBook(storage: IntentStorage | null, { input, choice, topic, eclipseId, solar }: BookReturn) {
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
      date, time, city: { name, latitude, longitude, zone }, choice, topic, eclipseId, solar: solarReturn, created: Date.now(),
    }));
    return true;
  } catch {
    return false;
  }
}

// VK always returns to the existing allowlisted natal route. Only the fixed
// destinations below can resume an order. Never trust a URL from storage.
export function bookDestination(storage: IntentStorage | null) {
  if (!storage) return false;
  const copy = { getItem: (key: string) => storage.getItem(key), removeItem() {}, setItem() {} };
  const intent = takeBook(copy);
  return intent?.solar ? "solar" : intent?.eclipseId ? "eclipse" : null;
}

export function hasEclipseBook(storage: IntentStorage | null) {
  return bookDestination(storage) === "eclipse";
}

export function takeBook(storage: IntentStorage | null): BookReturn | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    storage.removeItem(KEY);
    const { created, choice, topic, eclipseId, solar } = JSON.parse(raw);
    const age = Date.now() - created;
    if (typeof created !== "number" || age < 0 || age > TTL) return null;
    if (choice !== null && choice !== "first" && choice !== "second") return null;
    // Reuse the portrait parser against the isolated string, never the live portrait key.
    const input = takeNatalSaveIntent({ getItem: () => raw, removeItem() {}, setItem() {} });
    if (!input?.time) return null;
    if (solar !== undefined) {
      if (eclipseId !== undefined || !Number.isInteger(solar?.year) || solar.year <= Number(input.date.slice(0, 4)) || solar.year > 9999) return null;
      const cityData = JSON.stringify({ date: input.date, time: input.time, city: solar.city });
      const place = takeNatalSaveIntent({ getItem: () => cityData, removeItem() {}, setItem() {} })?.city;
      if (!place) return null;
      new Intl.DateTimeFormat("ru", { timeZone: place.zone });
      return { solar: { year: solar.year, place }, input, choice, topic: OFFER_TOPICS.find(item => item.id === topic)?.id ?? null };
    }
    const event = eventById(eclipseId);
    return { ...(event ? { eclipseId: event.id } : {}), input, choice, topic: OFFER_TOPICS.find(item => item.id === topic)?.id ?? null };
  } catch {
    return null;
  }
}
