import type { Period } from "./model";

// Порядок фиксирован для импорта сводки v1. Сначала по четыре цели на
// продукт, затем три цели Совместимости и общие шаги оформления.
export const goalIds = [
  664027304, 665253710, 665253939, 665254079,
  674074699, 674074749, 674074752, 674074755,
  666485776, 674074648, 666486054, 666486164,
  749191675, 749192382, 749192746, 749193137,
  666485656, 666347001, 666347038,
  749195655, 749194631, 749195012, 749195331,
  749195915, 749196263, 749196625, 749196984, 674074681, 674074694,
];
export const newGoalsSince = "2026-12-25";
export function visibleCount(index: number, last: string, visits?: number[]) {
  if (last < newGoalsSince && (goalIds[index] ?? 0) >= 749191675) return "н/д";
  return visits?.[index] ?? "—";
}

export function parseSnapshot(input: string, p: Period) {
  const [version, from, to, ...fields] = input.trim().split(/\s+/);
  if (version !== "OR1" || from !== p.first || to !== p.last || fields.length !== goalIds.length) return null;
  if (!fields.every(f => /^\d{1,10}$/.test(f))) return null;
  return fields.map(Number);
}
