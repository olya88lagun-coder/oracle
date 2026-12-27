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
    ? `${title} Знак общий для поколения, это не личный характер. Личное звучание задаёт дом.`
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
    return text ? [text] : [];
  });
  return [...functions, ...aspects.flatMap((aspect) => [
    `${placed(chart, aspect.a)} — ${NATAL_ASPECT_NAMES[aspect.aspect]} — ${placed(chart, aspect.b)} (орбис ${orb(aspect.orb)}°).`,
    ASPECT_TEXTS[aspect.aspect],
  ])];
}

// «роли, связанные с…» и «ваша работа» — та же формула, которую проверка не пускает в ответ модели
const OCCUPATION_SENTENCE = /(?<![а-яё])(?:професси[а-яё]*|карьер[а-яё]*|психолог[а-яё]*|в\s+работе|ваш[а-яё]*\s+работ[а-яё]*|работ[а-яё]*\s*,?\s*связанн[а-яё]*|рол[а-яё]*\s*,?\s*(?:связанн[а-яё]*|где)|могут\s+подход[а-яё]*)(?![а-яё])/i;
const withoutOccupation = (text: string): string => {
  const kept = text.split(/(?<=[.!?])\s+/).filter((sentence) => sentence.trim() && !OCCUPATION_SENTENCE.test(sentence));
  return kept.join(" ").trim();
};

// Поля сценария — из текстов страниц Солнца, Луны и асцендента этой карты: они уже вычитаны владелицей.
// Предложения про профессии из этих страниц в платный итог не попадают: это пересказ «вашей работы», а не сценарий
function scenario(chart: NatalChart): Record<ScenarioField, string> {
  const sun = chart.points.find((point) => point.id === "sun");
  const moon = chart.points.find((point) => point.id === "moon");
  if (!sun || !moon || !chart.ascendant) throw new RangeError("Нужно время рождения");
  const sunText = pageOf("sun", sun.sign);
  const moonText = pageOf("moon", moon.sign);
  const ascText = pageOf("ascendant", chart.ascendant.sign);
  const first = (values: readonly string[] | undefined, index = 0) => values?.[index] ?? "";
  const keep = (text: string, spare: string) => withoutOccupation(text) || spare;
  return {
    pattern: keep(first(sunText?.manifestation), "Может повторяться привычка уходить в глубину там, где другим достаточно поверхности."),
    tension: keep(first(moonText?.pitfalls), "Чужое напряжение легко принять за своё, и тогда силы уходят быстрее, чем заметно."),
    resource: keep(first(ascText?.manifestation), "Опора — пауза перед ответом и право не объяснять себя сразу."),
    blindSpot: keep(first(sunText?.pitfalls), "Легко не заметить, как проверка ситуации превращается в проверку человека."),
    turningPoint: keep(first(ascText?.pitfalls), "Ход меняет короткая теплота в начале разговора: вопрос, а не вывод."),
    experiment: `Каждый вечер в 21:00, за столом, запишите одну строку ответа на вопрос: ${first(moonText?.questions, 1)}`.trim(),
    question: first(sunText?.questions),
  };
}

// Проверка в жизни — короткая самостоятельная проба после трактовок, а не новый факт карты.
const PRACTICAL_END: Readonly<Record<Exclude<NatalChapterId, "scenario">, string>> = {
  core: "Вспомните разговор, после которого хотелось побыть в одиночестве или, наоборот, поделиться радостью. Сравните три вещи: чего хотели до встречи, что почувствовали во время неё и что показали собеседнику. Где ответы совпали, а где различались? Так можно проверить, откликается ли вам сочетание трёх положений выше.",
  mind: "Выберите один разговор, в котором вас поняли не так, как вы рассчитывали. Запишите свою исходную мысль одной фразой, затем перескажите её без объяснения мотивов. Спросите собеседника, что он услышал. Сопоставьте результат с описанным здесь способом общения.",
  love: "Допустим, двоим хочется провести выходной вместе, но каждый представляет его по-своему. Сначала назовите своё желание без требования к другому. Затем спросите, чего хочется ему. Обратите внимание, в какой момент вы начинаете уступать или спорить и какое решение учитывает оба желания.",
  action: "Возьмите небольшое дело, которое давно ждёт первого шага. Выберите десять минут и сделайте только то, что можно закончить за это время. Заметьте, в какой момент легче включиться, а в какой возникает желание ускориться или отказаться. Сравните с темой Марса в вашей карте.",
  work: "Для одного дела посчитайте не только время выполнения, но и подготовку, сообщения и правки. Разделите оплату за него на полное время, отделив расходы. Затем спросите себя, устраивают ли цена и ежедневный ритм и хотите ли вы брать такие задачи дальше. Это три разные стороны работы, описанные в этой главе.",
  growth: "Когда появится предложение попробовать что-то новое, запишите отдельно, что оно может дать и какие условия делают его посильным. Выберите один короткий пробный шаг, который не потребует отказываться от прежних обязательств. Через неделю сравните ожидания с тем, что получилось.",
  depth: "Возьмите один привычный порядок, идею или правило, которое хотелось бы пересмотреть. Отделите то, что действительно помогает, от того, что просто знакомо. Измените одну мелочь и понаблюдайте, что стало легче, а что хотелось вернуть. Это способ проверить личное значение тем, не принимая поколенческие черты за свою биографию.",
  aspects: "Выберите одну из описанных связей, которая напоминает вам знакомую ситуацию. Запишите, какие два желания в ней одновременно возникали, какой выбор вы сделали и что получилось. При следующей похожей ситуации попробуйте учесть оба мотива. Совпадение с трактовкой не обязательно.",
};

function chapterOf(outline: NatalChapterOutline, chart: NatalChart, blocks: NatalBlocks): NatalChapter {
  if (outline.id === "scenario") return { id: outline.id, source: "fallback", scenario: scenario(chart) };
  if (outline.id === "aspects") return { id: outline.id, source: "fallback", paragraphs: [NATAL_CHAPTER_INTROS.aspects, ...aspectParagraphs(chart, blocks), PRACTICAL_END.aspects] };
  const extraHouses = outline.houseDetails.flatMap((detail) => (HOUSE_TEXTS[detail.house] ? [`${HOUSE_TEXTS[detail.house]} ${houseCuspLine(detail)}`] : []));
  return { id: outline.id, source: "fallback", paragraphs: [NATAL_CHAPTER_INTROS[outline.id], ...outline.points.flatMap((point) => pointParagraphs(point, blocks)), ...extraHouses, PRACTICAL_END[outline.id]] };
}

// Девять глав по порядку. Нужно время рождения: без него нет домов и асцендента (natalChapterOutline бросит RangeError)
export function fallbackNatalReport(chart: NatalChart, blocks: NatalBlocks = DEFAULT_BLOCKS): NatalChapter[] {
  return natalChapterOutline(chart).map((outline) => chapterOf(outline, chart, blocks));
}
