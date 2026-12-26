import { catalogPath } from "@/components/blog/pagination";
import { BlogCatalog, type CatalogPost } from "@/components/blog/BlogCatalog";
import { BLOG_PATH, BLOG_POSTS, BLOG_TOPIC_LABELS, blogPath, blogTopics } from "@/lib/blog";
import { breadcrumbJsonLd, jsonLdScript } from "@/lib/seo";

const dateLabel = (iso: string) =>
  new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

// Каталог уже отсортирован от новых к старым — первый пост становится главным материалом
export function BlogIndex({ page }: { page: number }) {
  const posts: CatalogPost[] = BLOG_POSTS.map((post) => ({
    slug: post.slug,
    path: blogPath(post),
    title: post.title,
    description: post.description,
    published: post.published,
    dateLabel: dateLabel(post.published),
    topic: post.topic,
    topicLabel: BLOG_TOPIC_LABELS[post.topic],
    readingMinutes: post.readingMinutes,
    imageUrl: post.image.url,
    imageAlt: post.image.alt,
  }));
  const crumbs = [{ name: "Блог", path: BLOG_PATH }];
  if (page > 1) crumbs.push({ name: `Страница ${page}`, path: catalogPath(page) });
  return (
    <main className="blog-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd(crumbs)) }}
      />
      <header className="matrix-wrap blog-head">
        <h1 className="display">{page === 1 ? "Блог" : `Блог · Страница ${page}`}</h1>
        <p className="lead">Как найти свой личный год, прочитать натальную карту или выбрать вопрос для Лилы? Разбираем на примерах.</p>
      </header>
      <BlogCatalog key={page} page={page} posts={posts} topics={blogTopics()} />
    </main>
  );
}
