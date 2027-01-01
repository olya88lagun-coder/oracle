import { parseBirthDate, toIsoDate } from "@oracle/core";
import type { IntentStorage } from "./matrix-save";

export const YEAR_PATH = "/arkan-2027";
// Страницы «N аркан на год»: адрес без года, чтобы страницы не устаревали с календарём
export const YEAR_ARCANA_PATH = "/arkan-na-god";
export const yearArcanumPath = (a: { number: number; slug: string }): string => `${YEAR_ARCANA_PATH}/arkan-${a.number}-${a.slug}`;
const HANDOFF_KEY = "oracle-year-matrix-date";

export function prepareMatrixHandoff(storage: IntentStorage | null, iso: string, source?: "year" | "offer"): boolean {
  try {
    if (!storage) return false;
    storage.setItem(HANDOFF_KEY, source ? `${source}:${iso}` : iso);
    return true;
  } catch { return false; }
}

export function takeMatrixHandoff(storage: IntentStorage | null, today: Date): string | null {
  return takeMatrixEntry(storage, today)?.iso ?? null;
}

// Все калькуляторы используют один одноразовый ключ. Различаем бесплатный переход и переход к покупке.
export function takeMatrixEntry(storage: IntentStorage | null, today: Date) {
  try {
    const raw = storage?.getItem(HANDOFF_KEY);
    storage?.removeItem(HANDOFF_KEY);
    if (!raw) return null;
    const fromYear = raw.startsWith("year:");
    const toOffer = raw.startsWith("offer:");
    const date = parseBirthDate(fromYear || toOffer ? raw.slice(raw.indexOf(":") + 1) : raw, today);
    return date ? { iso: toIsoDate(date), fromYear, toOffer } : null;
  } catch { return null; }
}

export function yearShareContent(arcanum: { number: number; name: string }, siteUrl: string): { title: string; text: string; url: string } {
  return {
    title: "Мой аркан 2027 года — Твой оракул",
    text: `Мой аркан 2027 года — ${arcanum.number}, ${arcanum.name}. А у тебя какой? Давай сравним, что нам предложили попробовать в этом году. Страницу месяца можно прочитать бесплатно.`,
    url: `${siteUrl}${YEAR_PATH}?utm_source=share&utm_medium=social&utm_campaign=new_year_2027`,
  };
}

export function yearSocialLinks(arcanum: { number: number; name: string }, siteUrl: string) {
  const content = yearShareContent(arcanum, siteUrl);
  return [
    { label: "Во ВКонтакте", goal: "year_arcana_vk" as const, href: `https://vk.com/share.php?${new URLSearchParams({ url: content.url, title: content.text })}` },
  ];
}

export const YEAR_FAQ = [
  { question: "Как рассчитать аркан на 2027 год по дате рождения?", answer: "Сначала считаем центр E вашей Матрицы по полной дате рождения. Затем складываем день рождения целиком, месяц и 11 — сумму цифр 2027 года. Числа больше 22 сворачиваем сложением цифр. К полученному числу прибавляем центр E и снова сворачиваем до 1–22. Число 22 оставляем без изменений." },
  { question: "Под каким арканом будет 2027 год?", answer: "У самого года есть число: 2 + 0 + 2 + 7 = 11, в нашей нумерации это аркан Сила. Но личный аркан на 2027 год у каждого свой: он зависит от даты рождения и центра Матрицы, поэтому у разных людей получаются разные арканы. Ни число года, ни аркан не предсказывают события: это тема для размышления." },
  { question: "Зачем нужен год рождения?", answer: "Он участвует в расчёте центра Матрицы. Поэтому у людей с одинаковыми днём и месяцем, но разными годами рождения результат может различаться." },
  { question: "Почему другой калькулятор показывает другой аркан?", answer: "Школы используют разные формулы: с центром Матрицы и без него, со сложением цифр или вычитанием 22. Здесь выбран вариант с центром и сложением цифр, как в нашем расчёте Матрицы. Справедливость имеет номер 8, Сила — 11." },
  { question: "Что такое матрица судьбы на 2027 год и чем она отличается от аркана года?", answer: "Отдельной «матрицы на 2027 год» нет: матрица судьбы строится по дате рождения один раз и не меняется. Так часто называют аркан года или возрастной период. Аркан 2027 года на этой странице считается от центра вашей Матрицы и числа года, 11. Он не заменяет саму матрицу и не показывает её возрастную линию. Саму матрицу можно рассчитать бесплатно на странице «Матрица судьбы»." },
  { question: "Аркан действует с Нового года или со дня рождения?", answer: "На этой странице выбран календарный период с 1 января по 31 декабря 2027 года. Это отдельная символическая практика, а не расчёт возрастных периодов по периметру Матрицы." },
  { question: "Это предсказание событий на 2027 год?", answer: "Нет. Аркан предлагает тему, вопрос и действие для самопознания. Он не определяет события, отношения, здоровье или доход. Бесплатная интерпретация использует значения арканов из нашего справочника." },
  { question: "Что можно посмотреть бесплатно?", answer: "Без регистрации можно узнать свой аркан года, сохранить карточку и прочитать один месяц из книги «Мой 2027». Внутри месяца можно переключаться между тремя темами — отношения, работа и деньги, время для себя." },
  { question: "Чем «Мой 2027» за 299 ₽ отличается от разбора Матрицы за 390 ₽?", answer: "«Мой 2027» — книга с календарём на год и 36 заданиями. По дате рождения мы рассчитываем аркан года, личный год и Матрицу, а затем подбираем главы, истории и задания на каждый месяц. В книгу входят четыре практики по кварталам, PDF на 27 страниц и карточка «Мой 2027 в одном кадре». У людей с похожими расчётами некоторые страницы совпадут. Полный разбор Матрицы за 390 ₽ — отдельная книга о характере, отношениях и деньгах. Для покупки «Моего 2027» она не нужна." },
  { question: "Куда попадает дата рождения?", answer: "Бесплатный расчёт выполняется в браузере. Дата не попадает в адрес страницы, карточку или события Метрики. При переходе к Матрице и входе через VK для покупки книги дата временно остаётся в текущей вкладке. Когда вы оформляете заказ, она сохраняется в нём, чтобы книга была доступна в «Моём портрете»." },
] as const;
