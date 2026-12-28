import { replayLila } from "@oracle/core";

// Все намерения и заметки вымышлены. Первый сценарий совпадает с публичным примером.
const scenarios = [
  { id: "demo", intention: "Как спокойнее планировать рабочую неделю?", rolls: [6, 5, 6, 4, 4, 4, 2, 1, 3, 2], notes: { 2: "Сравниваю свой темп с чужим.", 3: "Вижу, как сравнение отвлекает от моего плана.", 5: "Можно попросить коллегу уточнить срок.", 8: "Хочу оставить в плане место для отдыха." } },
  { id: "no-notes", intention: "Как обсудить распределение домашних дел?", rolls: [6, 1, 1, 1, 1, 1, 1, 1, 1, 1], notes: {} },
  { id: "before-entry", intention: "Как выделить время для чтения?", rolls: [1, 2, 3, 4, 5, 1, 2, 3, 4, 5], notes: {} },
  { id: "snake-repeat", intention: "Как выбрать время для нового проекта?", rolls: [6, 6, 5, 4, 4, 3, 2, 1, 2, 1], notes: { 5: "Мне достаточно одного свободного часа.", 7: "Хочу сначала попробовать маленькую задачу." } },
  { id: "goal", intention: "Как начать разговор о стоимости своей работы?", rolls: [6, 6, 6, 5, 3, 4, 5, 4, 5, 3, 4, 6], notes: { 3: "Пока мне сложно назвать цену заранее.", 6: "Можно записать условия до встречи." } },
] satisfies { id: string; intention: string; rolls: number[]; notes: Record<number, string> }[];

export function lilaBenchmarkFixtures() {
  return scenarios.map(({ id, intention, rolls, notes }) => {
    // Завершаем последовательность на цели, если случайно достигли её раньше.
    const acceptedRolls: number[] = [];
    for (const roll of rolls) {
      if (replayLila(acceptedRolls).position === 68) break;
      acceptedRolls.push(roll);
    }
    return { id, intention, moves: replayLila(acceptedRolls).results.map((move, i) => ({ ...move, n: i + 1, note: (notes as Record<number, string>)[i + 1] ?? null })) };
  });
}
