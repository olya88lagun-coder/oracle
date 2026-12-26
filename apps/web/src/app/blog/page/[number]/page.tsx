import { notFound } from "next/navigation";
import { catalogPath, pageCount } from "@/components/blog/pagination";
import { BLOG_POSTS } from "@/lib/blog";
import { publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import { BlogIndex } from "../../BlogIndex";

const last = pageCount(BLOG_POSTS.length);
type Props = { params: Promise<{ number: string }> };

export function generateStaticParams() {
  return Array.from({ length: last - 1 }, (_, i) => ({ number: String(i + 2) }));
}

async function readPage(params: Props["params"]) {
  const { number } = await params;
  const page = Number(number);
  if (!Number.isInteger(page) || page < 2 || page > last || String(page) !== number) notFound();
  return page;
}

export async function generateMetadata({ params }: Props) {
  const page = await readPage(params);
  return publicMetadata({
    title: `Блог — страница ${page}`,
    description: `Страница ${page} из ${last}. Статьи о нумерологии, Матрице судьбы, совместимости, натальной карте, Таро и игре Лила.`,
    path: catalogPath(page),
    image: SITE_PREVIEW_IMAGE,
  });
}

export default async function ArchivePage({ params }: Props) {
  return <BlogIndex page={await readPage(params)} />;
}
