export type PortraitTab = "day" | "overview" | "reports" | "lila";
export const HISTORY_PAGE_SIZE = 6;

export function portraitTab(value: string | null): PortraitTab {
  return value === "overview" || value === "reports" || value === "lila" ? value : "day";
}

export function filterReports<T extends { product: string }>(reports: readonly T[], product: string): T[] {
  return reports.filter((report) => product === "all" || report.product === product);
}

export function historyWindow<T>(items: readonly T[], visible: number): T[] {
  return items.slice(0, visible);
}

export function activeGamesFirst<T extends { status: string }>(games: readonly T[]): T[] {
  return [...games.filter((game) => game.status === "active"), ...games.filter((game) => game.status !== "active")];
}
