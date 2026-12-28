import { SIGN_NAMES } from "@oracle/content/natal";
import type { NatalChapterInput } from "./natal-input";

// Проверяем буквальные утверждения о карте, а не интерпретации модели.
// Нормализация допускает регистр, ё/е, пробелы, тире и десятичную точку.
const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[–—−]/g, "-").replace(/\s+-\s*|\s*-\s+/g, " - ").replace(/(\d)\.(?=\d)/g, "$1,").replace(/\s+/g, " ").trim();
const escape = (s: string) => s.replace(/[.*+?^$(){}|[\]\\]/g, "\\$&");
const ORDINALS = ["перв", "втор", "треть", "четверт", "пят", "шест", "седьм", "восьм", "девят", "десят", "одиннадцат", "двенадцат"];
const HOUSE = "(\\d{1,2})(?:[-–]?(?:м|й|ом|ый|го))?\\s+дом[а-я]*|(" + ORDINALS.join("|") + ")[а-я]*\\s+дом[а-я]*";
const houseNumber = (digits?: string, word?: string) => digits ? Number(digits) : ORDINALS.indexOf(word ?? "") + 1;

export function natalFactError(input: NatalChapterInput, text: string): string | null {
  const value = norm(text);
  const facts = input.facts ?? [];
  // Все знаки, включая те, которых нет в карте, иначе неверный знак мог бы пройти незамеченным.
  const zodiac = "овен|овне|телец|тельце|близнецы|близнецах|рак|раке|лев|льве|дева|деве|весы|весах|скорпион|скорпионе|стрелец|стрельце|козерог|козероге|водолей|водолее|рыбы|рыбах";
  for (const fact of facts) {
    const name = norm(fact.name);
    const stem = ({ "луна": "лун", "венера": "венер", "солнце": "солнц", "меркурий": "меркури", "юпитер": "юпитер" } as Record<string, string>)[name];
    const body = stem ? "(?:" + escape(name) + "|" + escape(stem) + "(?:я|е|а|у|ом|ем|ы|ой|и|ю))" : escape(name) + "(?:а|у|ом|е|ы|ой|и)?";
    const prefix = "(?<![а-я])" + body + "(?![а-я])\\s*(?:[-,]\\s*)?(?:(?:находится|расположен[ао]?|стоит|попадает)\\s+)?";
    const placement = new RegExp(prefix + "(?:в|во)\\s+(?:знаке\\s+)?(" + zodiac + ")(?![а-я])(?:\\s*,?\\s*(?:в\\s+)?(?:" + HOUSE + "))?", "g");
    for (const m of value.matchAll(placement)) {
      if (m[1] !== norm(fact.sign) && m[1] !== norm(fact.signIn)) return `Неверный знак: ${fact.name} — ${fact.sign}`;
      if ((m[2] || m[3]) && houseNumber(m[2], m[3]) !== fact.house) return `Неверный дом: ${fact.name} — ${fact.house ?? "без дома"}`;
    }
    const houseOnly = new RegExp(prefix + "(?:в\\s+)?(?:" + HOUSE + ")", "g");
    for (const m of value.matchAll(houseOnly)) if (houseNumber(m[1], m[2]) !== fact.house) return `Неверный дом: ${fact.name} — ${fact.house ?? "без дома"}`;
  }
  for (const h of input.houseFacts ?? []) {
    const n = h.house;
    const title = "(?:(?:дом\\s+" + n + "|" + n + "(?:-й)?\\s+дом|" + ORDINALS[n - 1] + "[а-я]*\\s+дом))";
    const cusp = new RegExp("(?<![а-я0-9])" + title + "\\s+(?:начинается|находится|расположен|стоит)\\s+в\\s+(?:знаке\\s+)?(" + zodiac + ")(?![а-я])", "g");
    for (const m of value.matchAll(cusp)) {
      const sign = Object.values(SIGN_NAMES).find(s => norm(s.nominative) === norm(h.cusp));
      if (m[1] !== norm(h.cusp) && m[1] !== (sign && norm(sign.prepositional))) return `Дом ${n}: знак границы — ${h.cusp}`;
    }
    const ruler = new RegExp("(?<![а-я0-9])" + title + "[^.!?;]{0,90}[;,.]?\\s*его\\s+управитель\\s*[-:]?\\s*([а-я]+)", "g");
    for (const m of value.matchAll(ruler)) if (m[1] !== norm(h.ruler)) return `Дом ${n}: управитель — ${h.ruler}`;
    // Каноническое «управитель второго дома — Луна» тоже проверяем.
    const direct = new RegExp("(?<![а-я])управитель\\s+(?:" + ORDINALS[n - 1] + "[а-я]*\\s+дома|" + n + "(?:-го)?\\s+дома|дома\\s+" + n + ")\\s*[-:]\\s*([а-я]+)", "g");
    for (const m of value.matchAll(direct)) if (m[1] !== norm(h.ruler)) return `Дом ${n}: управитель — ${h.ruler}`;
  }
  // В главе аспектов модель обязана перенести каждую рассчитанную строку целиком:
  // это связывает пару, тип, оба положения и орбис, а не проверяет слова по отдельности.
  if (input.aspectFacts?.length) {
    const expected = input.aspectFacts.map(norm);
    const missing = expected.map((label, i) => value.includes(label) ? 0 : i + 1).filter(Boolean);
    if (missing.length) return "Не совпали расчётные строки аспектов: " + missing.join(", ");
    const explicit = value.match(/\s-\s(?:соединение|секстиль|квадрат|трин|оппозиция)\s-\s/g) ?? [];
    if (explicit.length !== expected.length) return "Количество указанных аспектов не совпадает с расчётом";
  }
  return null;
}

export function matchesNatalFacts(input: NatalChapterInput, text: string): boolean {
  return natalFactError(input, text) === null;
}
