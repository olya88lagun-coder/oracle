import { BLOG_PATH } from "@/lib/blog";
import { publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import { BlogIndex } from "./BlogIndex";

export const metadata = publicMetadata({
  title: "Блог о нумерологии, Таро и натальной карте — Твой оракул",
  description: "Как читать Матрицу судьбы и натальную карту, сравнить две даты рождения, выбрать расклад Таро и начать игру в Лилу. Пошаговые разборы с примерами.",
  path: BLOG_PATH,
  absoluteTitle: true,
  image: SITE_PREVIEW_IMAGE,
});

export default function BlogIndexPage() {
  return <BlogIndex page={1} />;
}
