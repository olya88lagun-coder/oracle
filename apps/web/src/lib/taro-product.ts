import { MATRIX_PATH } from "./arcana-paths";
import { COMPAT_PATH } from "./compat";
import { LILA_PATH } from "./lila-paths";
import { NATAL_PATH } from "./natal-paths";
import { YEAR_PATH } from "./year-arcana";

type ProductDetail = {
  product: "matrix" | "compat" | "natal" | "lila" | "thread";
  description: string;
  example?: { href: string; label: string };
};

// The free practice remains the primary path. The example is an optional, separate link.
const MATRIX: ProductDetail = {
  product: "matrix",
  description: "Если захотите больше, после расчёта доступна отдельная платная персональная книга: семь глав, практические вопросы и эксперимент на неделю.",
  example: { href: `${MATRIX_PATH}/primer`, label: "Посмотреть пример книги" },
};

export const TARO_PRODUCT_DETAILS: Readonly<Record<string, ProductDetail | undefined>> = {
  [MATRIX_PATH]: MATRIX,
  [COMPAT_PATH]: {
    product: "compat",
    description: "После бесплатного расчёта можно отдельно выбрать платный полный разбор совместимости — о взаимодействии, общих ресурсах и темах для разговора.",
  },
  [NATAL_PATH]: {
    product: "natal",
    description: "После бесплатной карты доступна отдельная платная персональная книга: девять глав о положениях вашей карты и эксперимент на неделю.",
    example: { href: `${NATAL_PATH}/primer`, label: "Посмотреть пример книги" },
  },
  [LILA_PATH]: {
    product: "lila",
    description: "Можно играть самостоятельно или выбрать платную игру с проводником и персональным итогом партии в PDF.",
    example: { href: `${LILA_PATH}/primer`, label: "Посмотреть пример итога партии" },
  },
  [YEAR_PATH]: {
    product: "thread",
    description: "Если хочется отдельно исследовать личный год и его месяцы, есть платная книга «Нить» по дате рождения. Бесплатный аркан остаётся самостоятельной практикой.",
    example: { href: "/numerologiya/grafik-sudby/primer", label: "Посмотреть пример книги «Нить»" },
  },
};

export function taroPracticeHref(href: string): string {
  return href === NATAL_PATH ? `${NATAL_PATH}#natal-form` : href;
}
