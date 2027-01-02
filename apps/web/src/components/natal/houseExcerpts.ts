import { DEMO_NATAL_AI_CHAPTERS } from "@/server/natal-demo-ai";
import { HOUSE_OPENINGS } from "./houseChapter";

// One verbatim passage per invitation. Resolve chapter IDs on the server.
// If the editorial sample changes, omit a missing passage rather than splice prose.
const passages: readonly [number, string][] = [
  [3, "Прежде чем заговорить"],
  [1, "Представьте, что вы помогли"],
  [1, "В голове сразу возникает"],
  [2, "Если в комнате кто-то хмурится"],
  [1, "Вы можете быстро разложить"],
  [2, "Часть повседневной работы"],
  [3, "Возможно, вам спокойнее"],
  [2, "Пока дело касается"],
  [2, "Девятый дом, где стоит Меркурий"],
  [3, "Вспомните последний законченный проект"],
  [1, "Иногда вернуть ощущение"],
  [2, "Каким вы представляете себе идеальный вечер"],
];

export const houseExcerpts = HOUSE_OPENINGS.map(({ chapter }, i) => {
  const selection = passages[i];
  if (!selection) return "";
  const [index, start] = selection;
  const paragraph = DEMO_NATAL_AI_CHAPTERS.find(c => c.id === chapter)?.paragraphs?.[index] ?? "";
  const offset = paragraph.indexOf(start);
  return offset === -1 ? "" : paragraph.slice(offset);
});
