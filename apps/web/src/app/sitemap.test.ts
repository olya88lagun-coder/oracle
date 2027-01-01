import { catalogPath, pageCount } from "@/components/blog/pagination";
import { ARCANA } from "@oracle/content";
import { LILA_CELLS } from "@oracle/content/lila";
import { lilaCellPath, LILA_GAME_PATH, LILA_PATH } from "@/lib/lila-paths";
import { LILA_EDITORIAL_UPDATED } from "./lila/lila-seo";
import { acceptedHousePages, acceptedNatalPages } from "@/lib/natal-pages";
import { natalPagePath } from "@/lib/natal-paths";
import { NATAL_MEANING_EDITORIAL_UPDATED, natalEditorialSummary } from "./natalnaya-karta/meaning-seo";
import { describe, expect, test } from "vitest";
import { arcanumPath } from "@/lib/arcana-paths";
import { compatArcanumPath } from "@/lib/compat";
import { COMPAT_ARCANA_EDITORIAL_UPDATED } from "./sovmestimost/compat-arcana-seo";
import { ARCANA_EDITORIAL_UPDATED } from "./matrica-sudby/arcana-seo";
import { BLOG_POSTS, blogPath } from "@/lib/blog";
import { NOINDEX_DOCUMENT_PATHS } from "@/lib/legal";
import { lunarDayPaths, lunarMonthPath, monthWindow } from "@/lib/lunar-calendar-paths";
import { PUBLIC_PATHS } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { taroCardPathsForSitemap } from "@/lib/taro-paths";
import sitemap, { sitemapPaths } from "./sitemap";

const entry = (path: string) => sitemap().find((item) => item.url === (path === "/" ? SITE_URL : `${SITE_URL}${path}`));

describe("sitemap.xml", () => {
  test("lists every sitemap path exactly once and skips noindex legal texts", () => {
    const urls = sitemap().map((item) => item.url);
    expect(urls).toHaveLength(sitemapPaths().length);
    expect(urls.length).toBeLessThan(PUBLIC_PATHS.length - NOINDEX_DOCUMENT_PATHS.length);
    expect(new Set(urls).size).toBe(urls.length);
    for (const path of NOINDEX_DOCUMENT_PATHS) expect(entry(path), path).toBeUndefined();
    expect(entry("/contacts")).toBeDefined();
    expect(entry("/natalnaya-karta/solyar")?.priority).toBe(0.8);
  });

  test("includes each blog archive page with only one URL for page one", () => {
    const paths = sitemapPaths();
    expect(paths).not.toContain("/blog/page/1");
    for (let page = 1; page <= pageCount(BLOG_POSTS.length); page++) {
      expect(paths).toContain(catalogPath(page));
    }
    expect(paths).not.toContain(catalogPath(pageCount(BLOG_POSTS.length) + 1));
  });

  test("priorities tell the page kinds apart: home, practices, articles, ordinary pages and reference pages", () => {
    expect(entry("/")?.priority).toBe(1);
    for (const path of ["/matrica-sudby", "/sovmestimost", "/lila", "/taro", "/taro/karta-dnya", "/natalnaya-karta", "/luna-segodnya"]) expect(entry(path)?.priority, path).toBe(0.8);
    expect(entry("/blog")?.priority).toBe(0.6);
    for (const post of BLOG_POSTS) expect(entry(blogPath(post))?.priority, post.slug).toBe(0.6);
    expect(entry("/matrica-sudby/arkan-1-mag")?.priority).toBe(0.5);
    for (const path of ["/natalnaya-karta/slovar-terminov", "/metodika", "/contacts"]) expect(entry(path)?.priority, path).toBe(0.3);
  });

  test("an article carries its edit date, or else its publication date, as lastmod; pages without a reliable date carry none", () => {
    for (const post of BLOG_POSTS) expect(entry(blogPath(post))?.lastModified, post.slug).toEqual(new Date(post.updated ?? post.published));
    for (const arcanum of ARCANA) expect(entry(arcanumPath(arcanum))?.lastModified).toEqual(new Date(ARCANA_EDITORIAL_UPDATED));
    for (const arcanum of ARCANA) expect(entry(compatArcanumPath(arcanum))?.lastModified).toEqual(new Date(COMPAT_ARCANA_EDITORIAL_UPDATED));
    expect(entry("/natalnaya-karta")?.lastModified).toEqual(new Date("2026-12-25"));
    const edited = [...acceptedNatalPages(), ...acceptedHousePages()].filter(natalEditorialSummary);
    expect(edited).toHaveLength(156);
    for (const page of edited) expect(entry(natalPagePath(page))?.lastModified, page.slug).toEqual(new Date(NATAL_MEANING_EDITORIAL_UPDATED));
    expect(entry(LILA_PATH)?.lastModified).toEqual(new Date(LILA_EDITORIAL_UPDATED));
    for (const cell of LILA_CELLS) expect(entry(lilaCellPath(cell))?.lastModified, cell.slug).toEqual(new Date(LILA_EDITORIAL_UPDATED));
    expect(entry(LILA_GAME_PATH)).toBeUndefined();
    expect(entry("/")?.lastModified).toBeUndefined();
  });

  test("lists every month page of the lunar calendar with the priority of reference pages, but not the entry that redirects", () => {
    const window = monthWindow(new Date());
    expect(window).toHaveLength(15);
    for (const { year, month } of window) expect(entry(lunarMonthPath(year, month))?.priority, `${year}-${month}`).toBe(0.6);
    expect(entry("/lunnyy-kalendar")).toBeUndefined();
  });

  test("omits every per-date lunar page and keeps the month pages", () => {
    const urls = new Set(sitemap().map((item) => item.url));
    const days = lunarDayPaths(new Date());
    expect(days.length).toBeGreaterThan(400);
    for (const path of days) expect(urls.has(`${SITE_URL}${path}`), path).toBe(false);
    for (const path of ["/lunnyy-kalendar/24-noyabrya-2026", "/lunnyy-kalendar/1-maya-2027", "/lunnyy-kalendar/12-dekabrya-2026"]) expect(urls.has(`${SITE_URL}${path}`), path).toBe(false);
    for (const { year, month } of monthWindow(new Date())) expect(urls.has(`${SITE_URL}${lunarMonthPath(year, month)}`), `${year}-${month}`).toBe(true);
    expect(urls.has(`${SITE_URL}/lunnyy-kalendar`)).toBe(false);
  });

  test("lists the full tarot deck with all 78 unique card pages", () => {
    const cards = taroCardPathsForSitemap();
    expect(cards).toHaveLength(78);
    expect(new Set(cards).size).toBe(78);
    for (const path of cards) {
      expect(entry(path)?.priority, path).toBe(0.5);
      expect(entry(path)?.lastModified, path).toEqual(new Date("2026-12-25"));
    }
    expect(entry("/taro/karty/mag")).toBeDefined();
    expect(entry("/taro/karty/zhezly-tuz")).toBeDefined();
    expect(entry("/taro")).toBeDefined();
    expect(entry("/taro/rasklady")).toBeDefined();
  });
});
