import type { Matrix, MatrixPoint } from "./matrix";

export const MATRIX_REPORT_PRODUCT = "matrix_report";
export const NATAL_REPORT_PRODUCT = "natal_report";
export const THREAD_REPORT_PRODUCT = "thread_report";
export const YEAR_BOOK_PRODUCT = "year_book_2027";
export const YEAR_BOOK_PRICE_KOPECKS = 29_900;
export type Product = typeof YEAR_BOOK_PRODUCT | typeof MATRIX_REPORT_PRODUCT | typeof NATAL_REPORT_PRODUCT | typeof THREAD_REPORT_PRODUCT | "lila_session";

// Только для аналитики. Источник не участвует в определении товара, его цены и ключа расчёта.
export type NatalSource = "solar" | "eclipse" | "natal";

export function natalSource(product: unknown, value: unknown): NatalSource | undefined {
  return product === NATAL_REPORT_PRODUCT && (value === "solar" || value === "eclipse" || value === "natal") ? value : undefined;
}

// Единственное место с ценой: блок продажи, оферта и платёж читают её отсюда
export const MATRIX_REPORT_PRICE_KOPECKS = 39_000;
export const NATAL_REPORT_PRICE_KOPECKS = 49_000;
export const THREAD_REPORT_PRICE_KOPECKS = 49_000;
// Срок возврата за натальный разбор (решение владелицы 2026-10-20): блок продажи и оферта читают его отсюда, как цену
export const NATAL_REPORT_REFUND_DAYS = 14;

// Снимок данных рождения на момент покупки натального разбора: сохраняется в покупке и стирается при удалении данных.
// instant — момент рождения в UTC, он считается один раз при покупке, поэтому воркеру часовые пояса не нужны
export type NatalSnapshot = { date: string; time: string; instant: string; latitude: number; longitude: number; placeName: string };

// Ключ «те же данные»: дата, время и координаты с точностью до сотой градуса. Вторая покупка с тем же ключом не продаётся
export function natalSnapshotKey(s: Pick<NatalSnapshot, "date" | "time" | "latitude" | "longitude">): string {
  return `${s.date}|${s.time}|${s.latitude.toFixed(2)}|${s.longitude.toFixed(2)}`;
}

// Главы платного разбора матрицы: порядок задаёт и оглавление, и порядок генерации
export const CHAPTER_IDS = ["core", "task", "love", "money", "family", "purpose", "scenario"] as const;
export type ChapterId = (typeof CHAPTER_IDS)[number];

export const CHAPTER_TITLES: Readonly<Record<ChapterId, string>> = {
  core: "Личность и центр",
  task: "Задача и точка роста",
  love: "Отношения",
  money: "Деньги и дело",
  family: "Род",
  purpose: "Предназначения",
  scenario: "Ваш сценарий",
};

// Итоговая глава «Ваш сценарий» — по методике ORACLE, поэтому у неё поля, а не абзацы; сама она строится вокруг центра
export const CHAPTER_POINTS: Readonly<Record<ChapterId, readonly MatrixPoint[]>> = {
  core: ["A", "E"],
  task: ["D"],
  love: ["love", "heart"],
  money: ["money", "heart"],
  family: ["F", "G", "H", "I"],
  purpose: ["personal", "social", "spiritual"],
  scenario: ["E"],
};

export const SCENARIO_FIELDS = ["pattern", "tension", "resource", "blindSpot", "turningPoint", "experiment", "question"] as const;
export type ScenarioField = (typeof SCENARIO_FIELDS)[number];

export const SCENARIO_TITLES: Readonly<Record<ScenarioField, string>> = {
  pattern: "Паттерн",
  tension: "Напряжение",
  resource: "Ресурс",
  blindSpot: "Слепая зона",
  turningPoint: "Точка изменения",
  experiment: "Эксперимент на 7 дней",
  question: "Вопрос для себя",
};

export type ReportChapter = { id: ChapterId; title: string; arcana: number[] };

export function reportChapters(matrix: Matrix): ReportChapter[] {
  return CHAPTER_IDS.map((id) => ({ id, title: CHAPTER_TITLES[id], arcana: CHAPTER_POINTS[id].map((point) => matrix[point]) }));
}

export const QUEUES = {
  generateReport: "generate-report",
  generateNatalReport: "generate-natal-report",
  generateThreadReport: "generate-thread-report",
} as const;
export type GenerateReportJob = { purchaseId: string };
export type GenerateNatalReportJob = { purchaseId: string };
export type GenerateThreadReportJob = { purchaseId: string };
// Внутри задачи до трёх попыток модели на каждую из семи глав и сборка из блоков; повтор pg-boss — только на случай сбоя базы
export const GENERATE_JOB_OPTIONS = { retryLimit: 2, retryDelay: 30, retryBackoff: true, expireInSeconds: 1500 } as const;

// Натальный разбор: девять глав по три попытки модели; задаче нужно больше времени, чем у матрицы
export const GENERATE_NATAL_JOB_OPTIONS = { ...GENERATE_JOB_OPTIONS, expireInSeconds: 2100 } as const;

// Разбор нити собирается без ИИ из готовых текстов, поэтому задаче хватает пяти минут
export const GENERATE_THREAD_JOB_OPTIONS = { ...GENERATE_JOB_OPTIONS, expireInSeconds: 300 } as const;

export function generateReportJobKey(job: GenerateReportJob): string {
  return `generate-report:${job.purchaseId}`;
}

export function generateNatalReportJobKey(job: GenerateNatalReportJob): string {
  return `generate-natal-report:${job.purchaseId}`;
}

export function generateThreadReportJobKey(job: GenerateThreadReportJob): string {
  return `generate-thread-report:${job.purchaseId}`;
}
