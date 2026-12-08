import type { Metadata } from "next";
import { ARCANA } from "@oracle/content";
import { LILA_CELLS } from "@oracle/content/lila";
import { TAROT_DECK } from "@oracle/content/tarot";
import { ARCANA_HUB_PATH, ARCANUM_IMAGE_SIZE, arcanumPath, MATRIX_PATH } from "./arcana-paths";
import { BLOG_PATH, BLOG_POSTS, blogPath } from "./blog";
import { COMPAT_PATH, compatArcanumPath } from "./compat";
import { yearArcanumPath } from "./year-arcana";
import { lilaCellPath, LILA_PATH } from "./lila-paths";
import { acceptedHousePages, acceptedNatalPages } from "./natal-pages";
import { GLOSSARY_PATH } from "./natal-glossary";
import { NATAL_PATH, natalPagePath } from "./natal-paths";
import { QUICK_PAGES, QUICK_VARIANTS } from "./natal-quick-pages";
import { DOCUMENT_PATHS } from "./legal";
import { lunarDayPaths, lunarMonthPath, monthWindow } from "./lunar-calendar-paths";
import { MOON_PATH } from "./moon-paths";
import { moonYearPaths } from "./moon-year-paths";
import { TARO_DAY_PATH, TARO_PATH, TARO_SPREADS_PATH, taroCardPath } from "./taro-paths";
import { WEEKDAY_PATH } from "./weekday-paths";
import { spreadPath, TARO_SPREADS } from "./taro-spreads";
import { SITE_NAME, SITE_URL, SOCIAL_LINKS } from "./site";
import { CLOCK_PATH, NUMEROLOGY_PATH, PERSONAL_YEAR_PATH } from "./numerology";
import { acceptedClockPaths, acceptedFatePaths, acceptedPairPaths, acceptedPersonalYearPaths, acceptedSquarePaths, acceptedThreadPaths, acceptedThreadPrimerPaths } from "./numerology-pages";
import { PYTHAGORAS_PATH } from "./pythagoras";

// Личные страницы: вход, портрет и всё, что под ними. В поиск не попадают
export const PRIVATE_PATHS: readonly string[] = ["/api/", "/login", "/portret", "/lila/igra", "/admin"];

// В robots.txt закрываем только служебное. Личные страницы отдают noindex, а Disallow не дал бы роботу его прочитать:
// адрес по внешней ссылке мог бы попасть в выдачу без описания
export const ROBOTS_DISALLOW: readonly string[] = ["/api/", "/admin"];

// Практики и их справочники; следующие планы добавят свои
// PUBLIC_PATHS — все существующие публичные адреса (в том числе noindex): по ним сверяют внутренние ссылки статей.
// В sitemap уже: без NOINDEX_DOCUMENT_PATHS, без страниц отдельных дней лунного календаря, без младших арканов Таро (см. app/sitemap.ts).
export const PUBLIC_PATHS: string[] = ["/", "/arkan-2027", NUMEROLOGY_PATH, ...acceptedFatePaths(), PERSONAL_YEAR_PATH, ...acceptedPersonalYearPaths(), CLOCK_PATH, ...acceptedClockPaths(), PYTHAGORAS_PATH, ...acceptedSquarePaths(), ...acceptedPairPaths(), ...acceptedThreadPaths(), ...acceptedThreadPrimerPaths(), ...ARCANA.map(yearArcanumPath), MATRIX_PATH, ARCANA_HUB_PATH, COMPAT_PATH, ...ARCANA.map(compatArcanumPath), ...ARCANA.map(arcanumPath), LILA_PATH, ...LILA_CELLS.map(lilaCellPath), TARO_PATH, TARO_DAY_PATH, TARO_SPREADS_PATH, ...TARO_SPREADS.map(spreadPath), ...TAROT_DECK.map(taroCardPath), MOON_PATH, WEEKDAY_PATH, ...monthWindow(new Date()).map(({ year, month }) => lunarMonthPath(year, month)), ...lunarDayPaths(new Date()), ...moonYearPaths(new Date()), NATAL_PATH, ...QUICK_VARIANTS.map((variant) => QUICK_PAGES[variant].path), `${NATAL_PATH}/primer`, GLOSSARY_PATH, ...acceptedNatalPages().map(natalPagePath), ...acceptedHousePages().map(natalPagePath), BLOG_PATH, ...BLOG_POSTS.map(blogPath), "/metodika", "/matrica-sudby/primer", "/lila/primer", ...DOCUMENT_PATHS];

type PreviewImage = { url: string; alt: string; width?: number; height?: number };

export function publicMetadata(p: { title: string; description: string; path: string; absoluteTitle?: boolean; image?: PreviewImage; robots?: Metadata["robots"] }): Metadata {
  // Иллюстрации арканов и клеток квадратные 960 px; общая картинка сайта размеров не указывает
  const images = p.image ? [{ width: ARCANUM_IMAGE_SIZE, height: ARCANUM_IMAGE_SIZE, ...p.image }] : undefined;
  return {
    title: p.absoluteTitle ? { absolute: p.title } : p.title,
    description: p.description,
    robots: p.robots ?? { index: true, follow: true },
    alternates: { canonical: p.path },
    openGraph: { title: p.title, description: p.description, url: p.path, type: "website", locale: "ru_RU", siteName: SITE_NAME, ...(images && { images }) },
    twitter: { card: images ? "summary_large_image" : "summary", title: p.title, description: p.description, ...(images && { images: images.map((image) => image.url) }) },
  };
}

// Общая картинка сайта для главной и страниц без своей иллюстрации
export const SITE_PREVIEW_IMAGE: PreviewImage = { url: "/hero.webp", alt: "Твой оракул — символические практики для самопознания", width: 2400, height: 1028 };

// Разметка schema.org: строка для <script type="application/ld+json">, «<» экранируется, чтобы текст не закрыл тег
export const jsonLdScript = (data: Record<string, unknown>): string => JSON.stringify(data).replace(/</g, "\\u003c");

export const websiteJsonLd = (): Record<string, unknown> => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: SITE_NAME, url: SITE_URL, inLanguage: "ru" },
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/hero.webp`, sameAs: SOCIAL_LINKS.map((link) => link.url) },
  ],
});

// Хлебные крошки: главная добавляется сама, дальше — путь до текущей страницы
export const breadcrumbJsonLd = (trail: readonly { name: string; path: string }[]): Record<string, unknown> => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [{ name: SITE_NAME, path: "/" }, ...trail].map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: item.path === "/" ? SITE_URL : `${SITE_URL}${item.path}`,
  })),
});

export const lilaGameJsonLd = (): Record<string, unknown> => ({
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Лила онлайн",
  url: `${SITE_URL}${LILA_PATH}`,
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Web",
  inLanguage: "ru",
  description: "Игра с намерением: поле из 72 клеток, кубик, змеи и стрелы, вопросы для размышления и записи мыслей.",
  offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
});
