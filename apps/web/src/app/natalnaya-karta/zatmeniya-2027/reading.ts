import type { NatalChart } from "@oracle/core/natal";
import { natalChapterOutline } from "@oracle/core/natal-report";
import { SIGN_NAMES } from "@/lib/natal-copy";
import { OFFER_TOPICS } from "@/lib/natal-offer-topics";
import { pointLabel } from "@/lib/natal-report-offer";
import { planCalculation } from "@/lib/natal-calc";
import type { NatalInput } from "@/lib/natal-input";
import type { ZoneChoice } from "@/lib/natal-moment";
import { EVENTS } from "./calendar";

export const THEMES = [
["Я и мой образ","Как вы представляете себя, когда меняется окружение?","Какая привычная роль стала вам тесна?","Представьтесь в двух предложениях без упоминания профессии."],
  ["Деньги и опора","Здесь речь о собственных ресурсах и о том, что даёт ощущение устойчивости.","Какие траты за последний месяц действительно сэкономили вам силы?","Запишите один ресурс, которому вы пока не назначаете цену, например час личного времени."],
  ["Мысли и общение","Этот дом связан со словами, учёбой и повседневными контактами.","В каком разговоре вы надеетесь, что вас поймут без слов?","Сформулируйте одну конкретную просьбу вместо намёка."],
  ["Дом и родные","Тема этого дома — личное пространство и чувство принадлежности.","Что помогает вам выдохнуть, когда вы возвращаетесь домой?","Выберите одну маленькую перемену в своём пространстве."],
  ["Радость и творчество","Здесь внимание достаётся занятиям, в которых хочется проявить себя.","Какое дело вы бы продолжили, даже если его никто не увидит?","Отведите этому занятию двадцать минут без цели получить результат."],
  ["Будни и привычки","Этот дом связывают с ритмом повседневной работы и заботой о себе.","Какая повторяющаяся задача отнимает больше сил, чем должна?","Попробуйте упростить один шаг обычного дня."],
  ["Отношения и партнёрство","Здесь речь о близких союзах, взаимности и договорённостях между двумя людьми.","О чём вы давно хотите договориться, но каждый раз оставляете решение на потом?","Выберите одну общую задачу и предложите удобное для обоих распределение."],
  ["Доверие и общие ресурсы","В астрологии восьмой дом связывают с общим бюджетом, доверием и тем, как вы делите ответственность с близкими.","Что для вас справедливее — делить расходы пополам или пропорционально доходам?","Назовите одну договорённость, которую полезно проговорить заново."],
  ["Взгляды и обучение","Темы этого дома — мировоззрение, новые знания и опыт за пределами привычного.","В каком вопросе вы за последний год изменили своё мнение?","Найдите один аргумент в пользу другой точки зрения."],
  ["Дело и признание","Десятый дом связан с тем, какую роль вы занимаете в работе и каким хотите видеть результат своего труда.","За какую работу вам хотелось бы получить больше признания?","Сохраните один пример результата, которым вы действительно гордитесь."],
  ["Друзья и общие планы","Здесь важны люди, объединённые интересом, проектом или целью.","С кем вы хотели бы делать то, с чем пока справляетесь в одиночку?","Напишите одному человеку, с которым давно хотели обсудить идею."],
  ["Уединение и восстановление","В этом доме ищут темы, которым полезны тишина и время наедине с собой.","Когда в последний раз у вас было свободное время без обязательств?","Оставьте в ближайшем дне хотя бы десять минут без входящих сообщений."]] as const;

export function recommend(chart: NatalChart, house: number) {
  const outline = natalChapterOutline(chart);
  const chapter = outline.find(c => c.houses.includes(house))
    ?? outline.find(c => c.points.some(p => p.house === house));
  const topic = OFFER_TOPICS.find(t => t.chapter === chapter?.id)?.id ?? null;
  if (!chapter) return { topic, number: null, title: "Что ещё есть в вашей карте?", reason: "Посмотрите оглавление и выберите близкую вам тему. В книге девять глав о вашей карте рождения." };
  const point = chapter.points.find(p => p.house === house);
  const reason = chapter.id === "work"
    ? "В книге разбираем, как связаны доход, повседневная работа и цели. В вашей карте " + chapter.houseDetails.map(d => d.house + "-й дом — " + SIGN_NAMES[d.cuspSign]).join(", ") + "."
    : house === 7
      ? "В этой главе разбираем ваш седьмой дом и положение Венеры. Что для вас важно в близких отношениях и как вы договариваетесь о личных границах?"
      : point ? pointLabel(point) + ". " + (point.body === "venus" ? "Венера находится в том же доме, что и точка затмения. В книге разбираем, что вы цените в близких отношениях." : "Это положение в вашей карте рождения разбираем в главе «" + chapter.title + "».") : "";
  return { topic, number: outline.indexOf(chapter) + 1, title: chapter.title, reason };
}

// Only load the ephemeris when the visitor requests a calculation.
export async function calculate(input: NatalInput, choice: ZoneChoice | null) {
  const [astro, { buildBirthMoment }] = await Promise.all([import("@oracle/core/natal"), import("@/lib/natal-moment")]);
  const planned = planCalculation(input, choice, { buildBirthMoment, computeNatalChart: astro.computeNatalChart });
  if (planned.kind === "needs-choice") return planned;
  if (planned.clock === "gap") return { kind: "gap" as const, time: planned.correctedTime };
  const { chart } = planned;
  const { instant, latitude, longitude } = buildBirthMoment(input, choice ?? undefined).moment;
  const near = chart.houses ? [-5, 5].map(m => astro.houseCusps(new Date(instant.getTime() + m * 60000), latitude, longitude)) : [];
  const hits = EVENTS.map(event => {
    const lon = astro.eclipticLongitude(event.moon ? "moon" : "sun", new Date(event.phase));
    const { sign, degree } = astro.signOf(lon);
    const arcMinutes = Math.round(degree * 60);
    const label = SIGN_NAMES[sign] + " · " + Math.floor(arcMinutes / 60) + "°" + String(arcMinutes % 60).padStart(2, "0") + "′";
    const house = chart.houses && astro.houseOf(lon, chart.houses);
    const sensitive = near.some(c => astro.houseOf(lon, c) !== house);
    return { house, lon, label, sensitive };
  });
  return { kind: "ready" as const, chart, hits, input, choice };
}

export type Reading = Extract<Awaited<ReturnType<typeof calculate>>, {kind: "ready"}>;
