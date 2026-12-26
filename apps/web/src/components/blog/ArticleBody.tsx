import { ARTICLE_BASIS, parseMarkdown, type Article, type Inline } from "@oracle/content/articles";
import { CycleExample } from "./ArticlePractice";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

function Inlines({ items }: { items: readonly Inline[] }) {
  return (
    <>
      {items.map((item, index) => (
        <Fragment key={index}>
          {item.type === "strong" ? <strong>{item.text}</strong> : item.type === "link" ? <Link href={item.href}>{item.text}</Link> : item.text}
        </Fragment>
      ))}
    </>
  );
}

// Тело Markdown-статьи: текст, вопросы и ответы, блок «На чём основана статья»
export function ArticleBody({ article }: { article: Article }) {
  return (
    <>
      {parseMarkdown(article.body).map((block, index) =>
        block.type === "h2" ? (
          <Fragment key={index}>
            <h2>{block.text}</h2>
            {article.slug === "devyatiletniy-tsikl-v-numerologii" && block.text === "Переход от 9 к 1 на одной дате" && <CycleExample />}
            {article.slug === "matritsa-sovmestimosti-rasshifrovka" && block.text === "Пример: как прочитать результат по порядку" && (
              <figure style={{ maxWidth: 384, marginInline: "auto" }}>
                <Image
                  src="/images/blog/compat-result-example.webp"
                  alt="Аркан пары 21 «Мир», блок «Вы и партнёр» и совпадение по аркану 10 «Колесо Фортуны»"
                  width={384}
                  height={814}
                  unoptimized
                  style={{ display: "block", width: "100%", height: "auto" }}
                />
                <figcaption className="muted">Фрагменты результата для двух вымышленных дат. Ниже разбираем все три блока по порядку.</figcaption>
              </figure>
            )}
          </Fragment>
        ) : block.type === "ul" ? (
          <ul key={index}>
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Inlines items={item} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>
            <Inlines items={block.inlines} />
          </p>
        ),
      )}
      <section className="stack">
        <h2>Частые вопросы</h2>
        {article.faq.map((item) => (
          <div key={item.question}>
            <h3>{item.question}</h3>
            <p>{item.answer}</p>
          </div>
        ))}
      </section>
      <aside className="stack muted">
        <h2>На чём основана статья</h2>
        <ul>
          {article.basis.map((key) => (
            <li key={key}>{ARTICLE_BASIS[key].label}</li>
          ))}
        </ul>
      </aside>
    </>
  );
}
