import { area, choices, closing, concerns } from "./natal-reader";
import {
  ASPECT_TEXTS,
  BODY_NAMES,
  HOUSE_TEXTS,
  houseBlock,
  NATAL_ASPECT_NAMES,
  NATAL_CHAPTER_INTROS,
  natalPageName,
  natalPageSlug,
  natalText,
  planetFunction,
  SIGN_NAMES,
  type NatalBody,
} from "@oracle/content/natal";
import type { ScenarioField } from "@oracle/core";
import { mainAspects, natalChapterOutline, type BodyId, type ChapterPoint, type HouseDetail, type NatalChapterId, type NatalChapterOutline, type NatalChart } from "@oracle/core/natal";

// Глава натального разбора, собранная без ИИ из готовых текстов: вступление, «Суть» страниц знаков и описания домов
export type NatalChapter = { id: NatalChapterId; source: "ai" | "fallback"; paragraphs?: string[]; scenario?: Record<ScenarioField, string> };

// Блоки платного разбора: «планета в доме» и «функция планеты». Берутся только из принятых партий; без блока работают запасные тексты
export type NatalBlocks = { house: (body: BodyId, house: number) => string | undefined; planet: (body: BodyId) => string | undefined };
const DEFAULT_BLOCKS: NatalBlocks = { house: houseBlock, planet: planetFunction };

const pageOf = (body: NatalBody, sign: ChapterPoint["sign"]) => natalText(natalPageSlug(body, sign));

const OUTER = new Set<ChapterPoint["body"]>(["uranus", "neptune", "pluto"]);

function pointParagraphs(point: ChapterPoint, blocks: NatalBlocks): string[] {
  const name = natalPageName(point.body, point.sign);
  const essence = pageOf(point.body, point.sign)?.essence[0];
  // Без дома (асцендент) — только название; без текста «Сути» остаётся одна строка
  const title = point.house === null ? `${name}.` : `${name}, ${point.house} дом.`;
  // Знак Урана, Нептуна и Плутона общий для поколения: в материал не кладём «Суть» знака, иначе модель читает её как характер
  const lead = OUTER.has(point.body)
    ? title
    : essence
      ? `${title} ${essence}`
      : title;
  // Если есть блок «планета в доме», он заменяет общее описание дома
  const house = point.house === null ? undefined : (point.body === "ascendant" ? undefined : blocks.house(point.body, point.house)) ?? HOUSE_TEXTS[point.house];
  return house ? [lead, house] : [lead];
}

// «Дом 2 начинается в знаке Телец; его управитель — Венера — стоит в Водолее, в 8 доме.» Это данные карты, а не общий смысл дома
export function houseCuspLine(detail: HouseDetail): string {
  const sign = SIGN_NAMES[detail.rulerSign];
  const where = detail.rulerHouse === null ? "" : detail.rulerHouse === detail.house ? ", в этом же доме" : `, в ${detail.rulerHouse} доме`;
  return `Дом ${detail.house} начинается в знаке ${SIGN_NAMES[detail.cuspSign].nominative}; его управитель — ${BODY_NAMES[detail.ruler].name} — стоит ${sign.preposition} ${sign.prepositional}${where}.`;
}

const orb = (value: number) => value.toFixed(1).replace(".", ",");

function placed(chart: NatalChart, body: BodyId): string {
  const name = BODY_NAMES[body].name;
  const point = chart.points.find((item) => item.id === body);
  if (!point) return name;
  const sign = SIGN_NAMES[point.sign];
  const house = point.house === null ? "" : `, ${point.house} дом`;
  return `${name} ${sign.preposition} ${sign.prepositional}${house}`;
}

function aspectParagraphs(chart: NatalChart, blocks: NatalBlocks): string[] {
  const aspects = mainAspects(chart);
  // Сначала — функции планет, которые участвуют в аспектах (каждая один раз, в порядке появления): они объясняют, что именно связывается
  const bodies = [...new Set(aspects.flatMap((aspect) => [aspect.a, aspect.b]))];
  const functions = bodies.flatMap((body) => {
    const text = blocks.planet(body);
    return text ? [blocks === DEFAULT_BLOCKS ? `${BODY_NAMES[body].name}: ${concerns[body]}.` : text] : [];
  });
  const seen = new Set<string>();
  return [...(blocks === DEFAULT_BLOCKS ? [] : functions), ...aspects.flatMap((aspect) => {
    const definition = seen.has(aspect.aspect) ? [] : [ASPECT_TEXTS[aspect.aspect].split(/(?<=[.!?])\s+/)[0]!];
    seen.add(aspect.aspect);
    const a = concerns[aspect.a];
    const b = concerns[aspect.b];
    const example = {
      opposition: `Что обычно перевешивает, когда хочется и ${a}, и ${b}? Вспомните случай, когда удалось учесть оба желания.`,
      square: `Если попытка ${a} мешает вам ${b}, с чего проще начать? Что можно отложить до завтра?`,
      sextile: `Если появляется возможность ${a}, попробуйте заодно ${b}. Вспомните подходящий недавний случай: какой конкретный шаг мог бы соединить оба желания?`,
      trine: `Бывало ли, что вам удавалось и ${a}, и ${b} без особых усилий? Что тогда помогло?`,
      conjunction: `Когда хочется и ${a}, и ${b}, можно не выбирать одно вместо другого. Что в последнем решении позволило бы оставить место для обоих мотивов?`,
    }[aspect.aspect];
    return [
      [`${placed(chart, aspect.a)} — ${NATAL_ASPECT_NAMES[aspect.aspect]} — ${placed(chart, aspect.b)} (орбис ${orb(aspect.orb)}°).`, ...definition, example].join(" "),
    ];
  })];
}

// Один эпизод для всех семи полей. В каждой части своя роль знака.
function scenario(chart: NatalChart): Record<ScenarioField, string> {
  const sun = chart.points.find((point) => point.id === "sun");
  const moon = chart.points.find((point) => point.id === "moon");
  if (!sun || !moon || !chart.ascendant) throw new RangeError("Нужно время рождения");
  const rising = chart.ascendant.sign;
  return {
    pattern: `В компании обсуждают выходные. ${natalPageName("ascendant", rising)}. Возможно, ваша первая реакция — ${choices[rising][2]}.`,
    tension: `${natalPageName("moon", moon.sign)}. Чтобы спокойно провести этот день, вам может быть важно ${choices[moon.sign][1]}. Удастся ли это при нынешнем плане?`,
    resource: `${natalPageName("sun", sun.sign)}. Возможно, вам самим хотелось бы ${choices[sun.sign][0]}. Об этом можно сказать, пока остальные ещё выбирают.`,
    blindSpot: "Если вы помогли договориться о встрече, остальные могут решить, что вас всё устраивает. Что из ваших пожеланий они действительно слышали?",
    turningPoint: "Прежде чем ответить «мне подходит», добавьте одно условие своими словами. «Я с удовольствием приду, если мы закончим до восьми».",
    experiment: "Каждый вечер в течение недели в 21:00 за столом записывайте один пример из переписки. Чего вам хотелось, что вы написали и о чём в итоге договорились? Если переписки не было, возьмите устный разговор.",
    question: "В какой день вам удалось сказать о своём желании прямо и что после этого изменилось в общем плане?",
  };
}

function houseReading(detail: HouseDetail) {
  const topic = detail.rulerHouse && area[detail.rulerHouse];
  const subject = ({
    2: "Второй дом помогает обсудить, за что вы получаете деньги.",
    6: "Шестой дом связан с распорядком дня и регулярными делами.",
    7: "Седьмой дом связан с тем, как двое согласуют свои желания.",
    10: "Десятый дом связан с тем, за что вас знают и ценят другие.",
  } as Record<number, string>)[detail.house];
  const lead = `${subject ?? HOUSE_TEXTS[detail.house]} ${houseCuspLine(detail)}`;
  if (!topic) return lead;
  const question = ({
    2: "Какая часть ваших усилий обычно остаётся за пределами оговорённой цены?",
    6: "Что приходится делать снова и снова, даже если в плане на день этого нет?",
    7: "О чём вы пока молчите в надежде, что близкий человек догадается сам?",
    10: "За какой результат вы хотели бы отвечать лично?",
  } as Record<number, string>)[detail.house];
  return question ? `${lead} Возможная тема — ${topic}. ${question}` : lead;
}

function chapterOf(outline: NatalChapterOutline, chart: NatalChart, blocks: NatalBlocks): NatalChapter {
  if (outline.id === "scenario") return { id: outline.id, source: "fallback", scenario: scenario(chart) };
  if (outline.id === "aspects") return { id: outline.id, source: "fallback", paragraphs: [NATAL_CHAPTER_INTROS.aspects, ...aspectParagraphs(chart, blocks), closing.aspects] };
  const extraHouses = outline.houseDetails.flatMap((detail) => (HOUSE_TEXTS[detail.house] ? [houseReading(detail)] : []));
  return { id: outline.id, source: "fallback", paragraphs: [NATAL_CHAPTER_INTROS[outline.id], ...outline.points.flatMap((point) => pointParagraphs(point, blocks)), ...extraHouses, closing[outline.id]] };
}

// Девять глав по порядку. Нужно время рождения: без него нет домов и асцендента (natalChapterOutline бросит RangeError)
export function fallbackNatalReport(chart: NatalChart, blocks: NatalBlocks = DEFAULT_BLOCKS): NatalChapter[] {
  return natalChapterOutline(chart).map((outline) => chapterOf(outline, chart, blocks));
}
