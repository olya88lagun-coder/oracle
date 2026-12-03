import { describe, expect, test } from "vitest";
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { BLOG_POSTS, blogCoverFor, blogPostJsonLd } from "./blog";
import { generateMetadata } from "@/app/blog/[slug]/page";

const slugs = [
  "chto-takoe-matritsa-sudby", "rasshifrovka-matritsy-sudby",
  "kak-schitaetsya-matritsa-sovmestimosti", "matritsa-sovmestimosti-rasshifrovka",
  "kak-igrat-v-lilu-onlain", "zmei-i-strely-lily", "kak-sformulirovat-namerenie-dlya-lily",
  "kvadrat-pifagora-posle-2000-goda", "master-chisla-11-22-33", "rasshifrovka-kvadrata-pifagora",
  "devyatiletniy-tsikl-v-numerologii", "numerologiya-sovmestimosti-kvadrat-i-matritsa",
  "pochemu-zamechaem-odinakovye-tsifry-na-chasah", "pustye-doma-v-natalnoy-karte",
  "doma-v-natalnoy-karte", "arkany-matritsy-i-karty-taro", "matritsa-sudby-rebenka",
  "lila-s-ii-provodnikom", "taro-dlya-nachinayushchih", "kak-chitat-karty-taro",
  "skhema-matritsy-sudby", "rodovoj-kvadrat-v-matritse-sudby", "pridvornye-karty-taro",
  "masti-taro", "liniya-lyubvi-v-matritse-sudby", "liniya-deneg-v-matritse-sudby",
  "lichnost-i-tsentr-v-matritse-sudby",
  "chislo-goda-2027", "chto-takoe-arkan-i-energiya-v-matritse-sudby",
  "kak-rasschitat-matritsu-sudby", "kak-zadat-vopros-taro", "kletki-lily-znachenie",
  "lila-igra-samopoznaniya", "prednaznachenie-v-matritse-sudby", "primer-partii-v-lilu",
  "sochetaniya-kart-taro", "voprosy-dlya-taro-pro-buduschee", "voprosy-dlya-taro-pro-otnosheniya",
  "voprosy-dlya-taro-pro-rabotu-i-dengi", "voprosy-dlya-taro-pro-sebya", "zadacha-v-matritse-sudby",
];

describe("individual blog covers", () => {
  test("each supplied cover belongs to exactly one existing article, with its own alt", () => {
    const alts = new Set<string>();
    for (const slug of slugs) {
      const post = BLOG_POSTS.find((post) => post.slug === slug)!;
      expect(post, slug).toBeDefined();
      expect(post.image.url).toBe(`/images/blog/${slug}.webp`);
      expect(BLOG_POSTS.filter((item) => item.image.url === post.image.url)).toHaveLength(1);
      expect(post.image.alt.length).toBeGreaterThan(40);
      alts.add(post.image.alt);
    }
    expect(alts.size).toBe(slugs.length);
  });

  test("files are WebP in 3:2 and metadata uses the same image and real dimensions", async () => {
    for (const slug of slugs) {
      const post = BLOG_POSTS.find((post) => post.slug === slug)!;
      const image = await sharp(fileURLToPath(new URL(`../../public${post.image.url}`, import.meta.url))).metadata();
      expect(image.format).toBe("webp");
      expect(image.width! / image.height!).toBe(1.5);
      const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
      expect(metadata.openGraph?.images).toEqual([expect.objectContaining({ ...post.image, width: image.width, height: image.height })]);
      expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: [post.image.url] });
      expect(String(blogPostJsonLd(post).image).endsWith(post.image.url)).toBe(true);
      expect(metadata.alternates?.canonical).toBe(`/blog/${slug}`);
      expect(metadata.robots).toEqual({ index: true, follow: true });
    }
  });

  test("unknown and prototype-like slugs keep the existing topic fallback", () => {
    for (const slug of [undefined, "future-article", "constructor", "toString", "__proto__"]) {
      expect(blogCoverFor("taro", slug)).toMatchObject({ url: "/images/blog/topic-taro.webp" });
    }
  });
});
