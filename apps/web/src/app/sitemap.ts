import { catalogPath, pageCount } from "@/components/blog/pagination";
import { ARCANA } from "@oracle/content";
import { LILA_CELLS } from "@oracle/content/lila";
import type { MetadataRoute } from "next";
import { arcanumPath, MATRIX_PATH } from "@/lib/arcana-paths";
import { BLOG_PATH, BLOG_POSTS, blogPath } from "@/lib/blog";
import { COMPAT_PATH, compatArcanumPath } from "@/lib/compat";
import { DOCUMENT_PATHS, NOINDEX_DOCUMENT_PATHS } from "@/lib/legal";
import { THREAD_PATH } from "@/lib/life-thread";
import { lilaCellPath, LILA_PATH } from "@/lib/lila-paths";
import { LUNAR_CALENDAR_PATH, parseDaySlug } from "@/lib/lunar-calendar-paths";
import { MOON_PATH } from "@/lib/moon-paths";
import { GLOSSARY_PATH } from "@/lib/natal-glossary";
import { NATAL_PATH, natalPagePath } from "@/lib/natal-paths";
import { acceptedHousePages, acceptedNatalPages } from "@/lib/natal-pages";
import { CLOCK_PATH, NUMEROLOGY_PATH, PERSONAL_YEAR_PATH } from "@/lib/numerology";
import { PYTHAGORAS_PATH } from "@/lib/pythagoras";
import { SOLAR_PATH } from "./natalnaya-karta/solyar/content";
import { ECLIPSE_PATH } from "./natalnaya-karta/zatmeniya-2027/calendar";
import { PUBLIC_PATHS } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { TARO_DAY_PATH, TARO_PATH, taroCardPathsForSitemap } from "@/lib/taro-paths";
import { LILA_EDITORIAL_UPDATED } from "./lila/lila-seo";
import { ARCANA_EDITORIAL_UPDATED } from "./matrica-sudby/arcana-seo";
import { NATAL_MEANING_EDITORIAL_UPDATED, natalEditorialSummary } from "./natalnaya-karta/meaning-seo";
import { COMPAT_ARCANA_EDITORIAL_UPDATED } from "./sovmestimost/compat-arcana-seo";

// Приоритет — подсказка, а не команда (Google его не учитывает, Яндекс учитывает как намёк), но разведём виды страниц:
// входы в практики выше, справочные и юридические страницы ниже, остальные (значения арканов, карт, клеток, знаков) — посередине
const PRACTICE_PATHS: ReadonlySet<string> = new Set([ECLIPSE_PATH, SOLAR_PATH, "/arkan-2027", NUMEROLOGY_PATH, PERSONAL_YEAR_PATH, CLOCK_PATH, PYTHAGORAS_PATH, THREAD_PATH, MATRIX_PATH, COMPAT_PATH, LILA_PATH, TARO_PATH, TARO_DAY_PATH, MOON_PATH, NATAL_PATH]);
const REFERENCE_PATHS: ReadonlySet<string> = new Set([
  GLOSSARY_PATH,
  "/metodika",
  `${MATRIX_PATH}/primer`,
  `${LILA_PATH}/primer`,
  `${NATAL_PATH}/primer`,
  `${THREAD_PATH}/primer`,
  ...DOCUMENT_PATHS.filter((path) => !(NOINDEX_DOCUMENT_PATHS as readonly string[]).includes(path)),
]);

const priorityOf = (path: string): number => {
  if (path === "/") return 1;
  if (PRACTICE_PATHS.has(path)) return 0.8;
  if (path === BLOG_PATH || path.startsWith(`${BLOG_PATH}/`)) return 0.6;
  // В карте остаются месяцы лунного календаря; страницы отдельных дней закрыты noindex и сюда не попадают
  if (path.startsWith(`${LUNAR_CALENDAR_PATH}/`)) return 0.6;
  return REFERENCE_PATHS.has(path) ? 0.3 : 0.5;
};

// lastmod только там, где есть настоящая дата: статьи и публичные страницы арканов после редакторской правки.
// Не используем время сборки: неизменившиеся страницы не должны сигнализировать обновление.
const PUBLISHED = new Map(BLOG_POSTS.map((post) => [blogPath(post), new Date(post.updated ?? post.published)]));
for (const arcanum of ARCANA) {
  PUBLISHED.set(arcanumPath(arcanum), new Date(ARCANA_EDITORIAL_UPDATED));
  PUBLISHED.set(compatArcanumPath(arcanum), new Date(COMPAT_ARCANA_EDITORIAL_UPDATED));
}

PUBLISHED.set(LILA_PATH, new Date(LILA_EDITORIAL_UPDATED));
for (const cell of LILA_CELLS) PUBLISHED.set(lilaCellPath(cell), new Date(LILA_EDITORIAL_UPDATED));

PUBLISHED.set(NATAL_PATH, new Date("2026-12-25"));
for (const page of [...acceptedNatalPages(), ...acceptedHousePages()]) {
  if (natalEditorialSummary(page)) PUBLISHED.set(natalPagePath(page), new Date(NATAL_MEANING_EDITORIAL_UPDATED));
}

for (const path of taroCardPathsForSitemap()) PUBLISHED.set(path, new Date("2026-12-25"));

const noindexLegal = new Set<string>(NOINDEX_DOCUMENT_PATHS);
const tarotCardPrefix = `${TARO_PATH}/karty/`;

const isLunarDayPath = (path: string): boolean =>
  path.startsWith(`${LUNAR_CALENDAR_PATH}/`) && parseDaySlug(path.slice(LUNAR_CALENDAR_PATH.length + 1)) !== null;

export function sitemapPaths(): string[] {
  const tarotCards = new Set(taroCardPathsForSitemap());
  // The deployment sends new sitemap URLs to IndexNow. Page 1 is already /blog.
  const archive = Array.from({ length: pageCount(BLOG_POSTS.length) - 1 }, (_, index) => catalogPath(index + 2));
  return [...PUBLIC_PATHS, ECLIPSE_PATH, SOLAR_PATH, ...archive].filter((path) => {
    if (noindexLegal.has(path)) return false;
    if (isLunarDayPath(path)) return false;
    if (path.startsWith(tarotCardPrefix)) return tarotCards.has(path);
    return true;
  });
}

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapPaths().map((path) => {
    const lastModified = PUBLISHED.get(path);
    return {
      url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
      ...(lastModified && { lastModified }),
      changeFrequency: "monthly",
      priority: priorityOf(path),
    };
  });
}
