// План разбивки на страницы для обеих книг. Блоки не разрезаем, если они
// помещаются на чистый лист. Сначала минимум страниц, затем равномерное заполнение.
export function planReadingPages(heights: readonly number[], first: number, full: number): number[] | null {
  type Plan = { ends: number[]; cost: number };
  const memo = new Map<number, Plan | null>();
  const solve = (start: number): Plan | null => {
    if (start === heights.length) return { ends: [], cost: 0 };
    if (memo.has(start)) return memo.get(start)!;
    const capacity = start === 0 ? first : full;
    let best: Plan | null = null;
    let used = 0;
    for (let end = start + 1; end <= heights.length; end++) {
      used += heights[end - 1]!;
      if (used > capacity) break;
      const tail = solve(end);
      if (!tail) continue;
      const ratio = used / capacity;
      const candidate = { ends: [end, ...tail.ends], cost: (1 - ratio) ** 2 + tail.cost + (end === heights.length && start > 0 && end - start === 1 ? 1 : 0) };
      if (!best || candidate.ends.length < best.ends.length || (candidate.ends.length === best.ends.length && candidate.cost < best.cost)) best = candidate;
    }
    memo.set(start, best);
    return best;
  };
  return solve(0)?.ends ?? null;
}
