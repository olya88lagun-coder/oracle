import { takeHomeHandoff, writeHomeHandoff } from "../observatory-handoff";

// Only the source history entry may restore this one-time record. No dates in history or URLs.
export function rememberSquare(a: string, b?: string) {
  try {
    const entry = crypto.randomUUID();
    history.replaceState({ ...history.state, squareEntry: entry }, "");
    writeHomeHandoff("squareReturn", { a, b, entry });
  } catch { /* A blocked storage API must not prevent navigation. */ }
}

export function returningSquare() {
  try {
    const entry = history.state?.squareEntry;
    if (!entry) return null;
    const data = takeHomeHandoff("squareReturn");
    return data && data.entry === entry && typeof data.a === "string" ? data : null;
  } catch { return null; }
}
