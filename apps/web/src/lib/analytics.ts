import { paidParams } from "./paid-funnel";
import { LOGIN_MARK } from "./login-mark";
import { SITE_URL } from "./site";

export { LOGIN_MARK };

// Номер счётчика и код Вебмастера видны в коде страницы любому, это не секреты.
// Пока значений нет (null), Метрика не загружается и метатег не выводится
export const METRIKA_ID: number | null = 113068094;
// Пиксель VK Рекламы (top-fwz1.mail.ru): грузится вместе с Метрикой, на том же адресе
export const VK_PIXEL_ID: number | null = 3813448;
export const YANDEX_VERIFICATION: string | null = "9512ea7a80f720a4";

// План 1: вход и дата; план 2а: воронка матрицы судьбы; план 3а и 3б: Лила; план 5: совместимость; план 6: таро;
// lila_offer_view, lila_login_click, checkout_redirect, checkout_error — аудит 4 октября: потери между предложением, входом и оплатой
export const GOALS = ["login", "birth_date_saved", "matrix_calculated", "matrix_save_click", "matrix_share", "arcana_to_calculator", "report_offer_view", "report_offer_click", "report_sticky_click", "report_paid", "report_opened", "report_pdf_download", "lila_start", "lila_finish", "lila_save", "lila_offer_click", "lila_paid", "compat_calculated", "compat_share", "compat_pdf", "compat_offer_view", "compat_offer_click", "compat_sticky_click", "taro_draw", "taro_share", "lila_offer_view", "lila_login_click", "vk_login_start", "checkout_redirect", "checkout_error", "natal_calculated", "natal_save_click", "natal_share", "natal_to_calculator", "natal_offer_view", "natal_offer_click", "natal_paid", "natal_report_opened", "taro_spread", "taro_to_practice", "year_arcana_calculated", "year_arcana_save", "year_arcana_share", "year_arcana_offer_view", "year_arcana_offer_click", "year_arcana_to_matrix", "year_arcana_love_matrix", "year_arcana_money_matrix", "year_arcana_task_matrix", "year_arcana_vk", "year_arcana_reading_view", "year_arcana_love_open", "year_arcana_money_open", "year_arcana_task_open", "year_arcana_bridge_view", "year_arcana_matrix_open", "year_arcana_pdf_click", "numerology_calculated", "numerology_card_view", "numerology_card_click", "numerology_to_matrix", "personal_year_calculated", "personal_year_to_arkan", "pythagoras_calculated", "pythagoras_to_matrix", "pythagoras_compat_calculated", "pythagoras_matrix_view", "pythagoras_compat_view", "pythagoras_to_compat", "thread_calculated", "thread_poster", "thread_offer_view", "thread_offer_click", "thread_paid", "thread_report_opened", "moon_to_natal", "home_practice_click", "home_matrix_start", "home_year_click", "home_daily_click", "paid_vk_redirect", "paid_login_return", "paid_example_open", "checkout_form_start", "checkout_email_error", "checkout_submit", "paid_date_error", "lila_guided_select", "lila_cta_view", "year_book_view", "year_book_preview", "year_book_offer_view", "year_book_offer_click", "year_book_paid", "year_book_opened"] as const;
export type Goal = (typeof GOALS)[number];

export const CONSENT_KEY = "oracle-cookie-consent";
export const COOKIE_SETTINGS_EVENT = "oracle:cookie-settings";
export type CookieChoice = "all" | "necessary";

// Счётчик работает только на боевом домене по HTTPS: локальная разработка и сквозные тесты статистику не портят.
// Исключение собственных визитов в кабинете Метрики этим не затрагивается.
export function canLoadCounter(location: { protocol: string; origin: string }, siteUrl: string = SITE_URL, counterId: number | null = METRIKA_ID): boolean {
  return counterId !== null && location.protocol === "https:" && location.origin === siteUrl;
}
type StorageLike = Pick<Storage, "getItem" | "setItem">;

// localStorage бывает недоступен (приватный режим, запрет сайта) — тогда баннер просто спросит снова
export function readChoice(storage: StorageLike): CookieChoice | null {
  try {
    const value = storage.getItem(CONSENT_KEY);
    return value === "all" || value === "necessary" ? value : null;
  } catch {
    return null;
  }
}

export function saveChoice(storage: StorageLike, choice: CookieChoice): void {
  try {
    storage.setItem(CONSENT_KEY, choice);
  } catch {
    // выбор действует до перезагрузки страницы
  }
}

// Параметры адреса не уходят в Метрику: в них может оказаться что-то личное
const PRIVATE_UUID_SEGMENT = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;
export function sanitizePath(path: string): string {
  const [pathname] = path.split(/[?#]/);
  return (pathname || "/").split("/").map((segment) => {
    try {
      return PRIVATE_UUID_SEGMENT.test(decodeURIComponent(segment)) ? ":id" : segment;
    } catch {
      return segment;
    }
  }).join("/");
}

// Метки рекламы нужны Метрике, чтобы связать визит с кампанией Директа: без них рекламный трафик выглядит как прямой заход.
// Пропускаем только их и только безобидные значения (буквы, цифры и несколько знаков, до 100 символов); остальные параметры отрезаются
// rb_clickid — номер клика VK Рекламы (около 130 знаков, только цифры, a–f и дефис): по нему пиксель связывает визит с объявлением
const AD_PARAMS = ["yclid", "ysclid", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "rb_clickid"] as const;
const SAFE_AD_VALUE = /^[\p{L}\p{N}_.\-~ +]{1,100}$/u;
const VK_CLICK_ID = /^[\da-f-]{1,200}$/i;

export function adParams(search: string): string {
  const params = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of AD_PARAMS) {
    const value = params.get(key);
    if (value && (key === "rb_clickid" ? VK_CLICK_ID : SAFE_AD_VALUE).test(value)) kept.set(key, value);
  }
  const text = kept.toString();
  return text ? `?${text}` : "";
}

// Адрес просмотра для Метрики: путь без параметров плюс метки рекламы
export const hitUrl = (origin: string, pathname: string, search: string): string => `${origin}${sanitizePath(pathname)}${adParams(search)}`;

export function sanitizeReferrer(referrer: string, origin: string): string | undefined {
  if (!referrer) return undefined;
  try {
    const url = new URL(referrer);
    return url.origin === origin ? `${origin}${sanitizePath(url.pathname)}` : url.origin;
  } catch {
    return undefined;
  }
}

type Ym = (id: number, method: string, ...args: unknown[]) => void;

// true — цель поставлена в очередь счётчика. Вне боевого домена счётчика нет, и цель честно не уходит
export function reachGoal(goal: Goal, params?: Record<string, string | number>, counterId: number | null = METRIKA_ID): boolean {
  if (counterId === null) return false;
  const ym = (globalThis as { window?: { ym?: Ym } }).window?.ym;
  if (!ym) return false;
  try {
    ym(counterId, "reachGoal", goal, params);
    return true;
  } catch {
    return false;
  }
}

const NAVIGATE_FALLBACK_MS = 300;

// Переход на оплату: Метрика отправляет цель асинхронно, и мгновенный уход со страницы мог её отменить.
// Уходим по сигналу счётчика «цель отправлена» или через 300 мс, что наступит раньше; без счётчика уходим сразу
export function reachGoalThenNavigate(goal: Goal, params: Record<string, string | number>, url: string, navigate: (url: string) => void, counterId: number | null = METRIKA_ID): void {
  const ym = (globalThis as { window?: { ym?: Ym } }).window?.ym;
  if (counterId === null || !ym) return navigate(url);
  let gone = false;
  const go = (): void => {
    if (gone) return;
    gone = true;
    navigate(url);
  };
  try {
    ym(counterId, "reachGoal", goal, params, go);
  } catch (error) {
    if (gone) throw error;
    return go();
  }
  setTimeout(go, NAVIGATE_FALLBACK_MS);
}

// Параметры платёжных целей — закрытый список: продукт, цена в рублях и безопасный код ошибки. Ни дат, ни почты, ни намерений, ни номеров покупок
export type CheckoutProduct = "matrix" | "compat" | "lila" | "natal" | "thread" | "year";
export const checkoutParams = (product: CheckoutProduct, error?: string): Record<string, string | number> => (error ? { ...paidParams(product), error } : paidParams(product));
