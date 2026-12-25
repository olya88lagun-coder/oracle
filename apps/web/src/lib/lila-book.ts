import { lilaVisitCounts, type FactsMove, type LilaConclusionChapterId } from "@oracle/core";

// Какие клетки показывать на обложке и в главах: каждой главе — своя клетка партии, повторов стараемся не допускать
export function bookCells(moves: readonly FactsMove[]) {
  const visits = lilaVisitCounts(moves.map((move) => ({ landed: move.landed, to: move.to, wasted: move.landed === move.from })));
  const order = [...visits.keys()];
  const noted = moves.filter((move) => move.note && move.to > 0).map((move) => move.to);
  const mostVisited = [...visits.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const last = moves.at(-1)?.to || order.at(-1) || 1;
  const used = new Set<number>();
  const take = (candidates: readonly (number | undefined)[]): number => {
    const list = candidates.filter((cell): cell is number => cell !== undefined);
    const chosen = list.find((cell) => !used.has(cell)) ?? list[0] ?? 1;
    used.add(chosen);
    return chosen;
  };
  const cover = take([last]);
  const chapters: Record<LilaConclusionChapterId, number> = {
    path: take([order[0]]),
    repeats: take([mostVisited, ...order]),
    noticed: take([noted[0], ...noted, ...order]),
    outcome: take([...order].reverse()),
  };
  return { cover, chapters, visits, last };
}

