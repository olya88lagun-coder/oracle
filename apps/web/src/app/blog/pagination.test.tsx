import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BLOG_POSTS, blogPath } from "@/lib/blog";
import BlogIndexPage from "./page";
import ArchivePage, { generateMetadata, generateStaticParams } from "./page/[number]/page";

test("all posts are linked in order across the server-rendered blog without JavaScript", async () => {
  const first = renderToStaticMarkup(<BlogIndexPage />);
  const pages = [first];
  for (const param of generateStaticParams()) {
    const props = { params: Promise.resolve(param) };
    const path = `/blog/page/${param.number}`;
    expect(first).toContain(`href="${path}"`);
    expect((await generateMetadata(props)).alternates?.canonical).toBe(path);
    const html = renderToStaticMarkup(await ArchivePage(props));
    expect(html).toContain('href="/blog"');
    expect(html).toContain('aria-current="page"');
    pages.push(html);
  }
  // The featured article has separate cover, title and read links.
  const paths = pages.flatMap((html) =>
    [...new Set(Array.from(html.matchAll(/href="(\/blog\/[^/"]+)"/g), (match) => match[1]))],
  );
  expect(paths).toEqual(BLOG_POSTS.map(blogPath));
});

test("archive rejects duplicate and out-of-range addresses", async () => {
  for (const number of ["1", "02", "0", "-1", "2.5", "abc", String(BLOG_POSTS.length + 1)]) {
    await expect(ArchivePage({ params: Promise.resolve({ number }) })).rejects.toThrow(/404/);
  }
});
