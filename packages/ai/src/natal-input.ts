import type { ScenarioField } from "@oracle/core";
import { BODY_NAMES, SIGN_NAMES, NATAL_ASPECT_NAMES } from "@oracle/content/natal";
import { mainAspects, natalChapterOutline, NATAL_CHAPTER_TITLES, type NatalChapterId, type NatalChart } from "@oracle/core/natal";
import { fallbackNatalReport, type NatalBlocks } from "./natal-fallback";

// Всё, что уходит модели в натальном разборе: тема главы, вступление и готовые тексты о положениях планет, домах и аспектах этой карты.
// Имени, даты, времени, места рождения и идентификаторов здесь нет: из карты берутся только знаки, дома и аспекты, а тексты про них — общие.
// material — те же абзацы, из которых без ИИ собирается запасная глава; у итоговой главы вместо них scenarioDraft (черновик полей из текстов страниц)
export type NatalFact = { name: string; sign: string; signIn: string; house: number | null };
export type NatalChapterInput = {
  chapter: NatalChapterId;
  title: string;
  intro: string;
  material: string[];
  scenarioDraft?: Record<ScenarioField, string>;
  facts?: NatalFact[];
  houseFacts?: { house: number; cusp: string; ruler: string; rulerHouse: number | null }[];
  aspectFacts?: string[];
  previous?: string[];
  previousTakeaways?: string[];
};

// Девять глав по порядку; итоговая — последняя. Нужно время рождения (иначе RangeError из fallbackNatalReport)
export function buildNatalChapterInputs(chart: NatalChart, blocks?: NatalBlocks): NatalChapterInput[] {
  const facts: NatalFact[] = chart.points.map(point => ({ name: BODY_NAMES[point.id].name, sign: SIGN_NAMES[point.sign].nominative, signIn: SIGN_NAMES[point.sign].prepositional, house: point.house }));
  if (chart.ascendant) facts.push({ name: BODY_NAMES.ascendant.name, sign: SIGN_NAMES[chart.ascendant.sign].nominative, signIn: SIGN_NAMES[chart.ascendant.sign].prepositional, house: null });
  const outline = natalChapterOutline(chart);
  const placement = (body: string) => { const fact = facts.find(f => f.name === body)!; return `${fact.name} ${fact.signIn === "Льве" ? "во" : "в"} ${fact.signIn}${fact.house === null ? "" : `, ${fact.house} дом`}`; };
  const aspectFacts = mainAspects(chart).map(a => `${placement(BODY_NAMES[a.a].name)} — ${NATAL_ASPECT_NAMES[a.aspect]} — ${placement(BODY_NAMES[a.b].name)} (орбис ${a.orb.toFixed(1).replace(".", ",")}°)`);
  return fallbackNatalReport(chart, blocks).map((chapter): NatalChapterInput => {
    const title = NATAL_CHAPTER_TITLES[chapter.id];
    if (chapter.scenario) return { chapter: chapter.id, title, intro: "", material: [], facts, scenarioDraft: chapter.scenario };
    const [intro = "", ...material] = chapter.paragraphs ?? [];
    const houseFacts = outline.find(item => item.id === chapter.id)!.houseDetails.map(h => ({ house: h.house, cusp: SIGN_NAMES[h.cuspSign].nominative, ruler: BODY_NAMES[h.ruler].name, rulerHouse: h.rulerHouse }));
    return { chapter: chapter.id, title, intro, material, facts, houseFacts, ...(chapter.id === "aspects" ? { aspectFacts } : {}) };
  });
}
