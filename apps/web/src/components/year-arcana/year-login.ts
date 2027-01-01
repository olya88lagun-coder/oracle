const key = "oracle-year-2027-login";
export function clearYearLogin() {
  try { sessionStorage.removeItem(key); } catch { /* Private browsing. */ }
}

export function saveYearLogin(iso: string): boolean {
  try {
    sessionStorage.setItem(key, JSON.stringify({ iso, at: Date.now() }));
    return true;
  } catch { return false; }
}

export function takeYearLogin() {
  try {
    const raw = sessionStorage.getItem(key);
    clearYearLogin();
    if (!raw) return null;
    const { iso, at } = JSON.parse(raw);
    if (typeof iso !== "string" || typeof at !== "number" || at > Date.now() || Date.now() - at > 15 * 60_000) return null;
    return { iso, target: "book" as const };
  } catch { return null; }
}
