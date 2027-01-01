// Only the most recent departure survives client-side navigation. No birth date in
// history.state, the URL or persistent storage. A fresh visit has no matching key.
export type YearTopic = "love" | "money" | "task";
export type YearTarget = "year" | "book" | "offer" | YearTopic;
let last: { key: string; iso: string; target: YearTarget } | undefined;

export function rememberYearReturn(iso: string, target: YearTarget) {
  try {
    const key = window.crypto.randomUUID();
    window.history.replaceState({ ...window.history.state, oracleYearReturn: key }, "");
    last = { key, iso, target };
  } catch {
    last = undefined;
  }
}

export function readYearReturn() {
  return last && last.key === window.history.state?.oracleYearReturn ? last : undefined;
}

export function clearYearReturn() {
  last = undefined;
}
