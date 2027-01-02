// One in-tab navigation only. Never put a birth date in a URL or web storage.
let pending: { date: string; until: number } | undefined;
let cleanup: ReturnType<typeof setTimeout> | undefined;
const ttl = 60_000;

export function offerSolarDate(date: string) {
  clearTimeout(cleanup);
  pending = { date, until: Date.now() + ttl };
  cleanup = setTimeout(() => { pending = undefined; }, ttl);
}

export function takeSolarDate() {
  const intent = pending;
  clearTimeout(cleanup);
  pending = undefined;
  return intent && Date.now() < intent.until ? intent.date : undefined;
}
