import { ARCANA, arcanumByNumber, SECTION_TITLES, type Arcanum } from "@oracle/content";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArcanaIndex } from "@/components/ArcanaIndex";
import { ArcanumExample } from "@/components/ArcanumExample";
import { ArcanumSection } from "@/components/ArcanumSection";
import { ArcanumSectionsExpander } from "@/components/ArcanumSectionsExpander";
import { CalculatorLink } from "@/components/CalculatorLink";
import { DetailPager } from "@/components/detail/DetailPager";
import { DetailToc } from "@/components/detail/DetailToc";
import { ExpandAll } from "@/components/detail/ExpandAll";
import { ImageZoom } from "@/components/detail/ImageZoom";
import { ARCANA_HUB_PATH, arcanumFromParam, arcanumImage, arcanumJsonLd, arcanumParam, arcanumPath, MATRIX_PATH, shortDescription } from "@/lib/arcana-paths";
import { BLOG_PATH } from "@/lib/blog";
import { jsonLdScript, publicMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type Params = { params: Promise<{ arkan: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return ARCANA.map((arcanum) => ({ arkan: arcanumParam(arcanum) }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const arcanum = arcanumFromParam((await params).arkan);
  if (!arcanum) return {};
  return publicMetadata({
    title: `${arcanum.number} аркан в матрице судьбы: значение ${arcanum.name} в плюсе и минусе`,
    description: shortDescription(`Число ${arcanum.number} в матрице судьбы — аркан ${arcanum.name}. ${arcanum.essence[0] ?? ""}`),
    path: arcanumPath(arcanum),
    image: { url: arcanumImage(arcanum), alt: `Аркан ${arcanum.number} «${arcanum.name}»` },
  });
}

// Люди ищут «6 в матрице судьбы» без слова «аркан»: отвечаем на это прямо, тексты берём из разделов аркана
const numberFaq = (arcanum: Arcanum) => [
  { question: `Что значит число ${arcanum.number} в матрице судьбы?`, answer: shortDescription(`Число ${arcanum.number} в матрице судьбы — это аркан «${arcanum.name}». ${arcanum.essence[0] ?? ""}`) },
  { question: `Что значит ${arcanum.number} в личности?`, answer: shortDescription(arcanum.personality[0] ?? "") },
  { question: `Что значит ${arcanum.number} в центре матрицы?`, answer: shortDescription(arcanum.center[0] ?? "") },
];

const neighbour = (number: number) => arcanumByNumber(((number - 1 + ARCANA.length) % ARCANA.length) + 1);

type SectionKey = "essence" | "personality" | "center" | "task" | "love" | "money" | "resource" | "distortion" | "action" | "question";
// Порядок разделов страницы: те же десять, что и прежде
const SECTIONS: readonly SectionKey[] = ["essence", "personality", "center", "task", "love", "money", "resource", "distortion", "action", "question"];
const sectionId = (key: SectionKey) => `razdel-${key}`;

const POSITION_GUIDES = [
  { slug: "lichnost-i-tsentr-v-matritse-sudby", label: "Личность и центр" },
  { slug: "zadacha-v-matritse-sudby", label: "Задача в матрице судьбы" },
  { slug: "liniya-lyubvi-v-matritse-sudby", label: "Линия любви" },
  { slug: "liniya-deneg-v-matritse-sudby", label: "Линия денег" },
] as const;
// На странице — словами из поисковых запросов («аркан в плюсе / в минусе»). Общие SECTION_TITLES не меняем: их читает ИИ-разбор
const PAGE_SECTION_TITLES: Readonly<Record<SectionKey, string>> = { ...SECTION_TITLES, resource: "В плюсе: ресурс", distortion: "В минусе: перекос" };

function SectionBody({ arcanum, sectionKey }: { arcanum: Arcanum; sectionKey: SectionKey }) {
  if (sectionKey === "resource" || sectionKey === "distortion") {
    return (
      <div className={`arcanum-points arcanum-points--${sectionKey}`}>
        <p className="arcanum-points__label">{sectionKey === "resource" ? "Сильные проявления" : "На что обратить внимание"}</p>
        <ul>
          {arcanum[sectionKey].map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (sectionKey === "action") return <p>{arcanum.action}</p>;
  if (sectionKey === "question") return <p className="detail-question">{arcanum.question}</p>;
  return (
    <>
      {arcanum[sectionKey].map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </>
  );
}

export default async function ArcanumPage({ params }: Params) {
  const arcanum = arcanumFromParam((await params).arkan);
  if (!arcanum) notFound();
  const previous = neighbour(arcanum.number - 1);
  const next = neighbour(arcanum.number + 1);
  const jsonLd = JSON.stringify(arcanumJsonLd(arcanum, SITE_URL)).replace(/</g, "\\u003c");
  const faq = numberFaq(arcanum);
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })),
  };
  const toc = [...SECTIONS.map((key) => ({ id: sectionId(key), title: PAGE_SECTION_TITLES[key] })), { id: "arcanum-example", title: "Учебный пример" }];

  return (
    <main className="detail-page arcanum-page arcanum-editorial">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd) }} />
      <nav aria-label="Навигация" className="detail-crumbs">
        <Link className="touch-link" href={MATRIX_PATH}>
          Матрица судьбы
        </Link>
        <span aria-hidden="true">›</span>
        <Link className="touch-link" href={ARCANA_HUB_PATH}>Все 22 аркана</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Аркан {arcanum.number}</span>
      </nav>

      <div className="detail-grid">
        <aside className="detail-side">
          <figure className="detail-media arcanum-artwork">
            <ImageZoom src={arcanumImage(arcanum, "card")} fullSrc={arcanumImage(arcanum)} alt={`Аркан ${arcanum.number} «${arcanum.name}»`} width={440} height={440} priority />
            <figcaption>
              Аркан {arcanum.number} · {arcanum.name}
            </figcaption>
          </figure>
          <DetailToc items={toc} />
        </aside>

        <div className="detail-main">
          <header className="detail-head arcanum-intro">
            <p className="arcanum-kicker">АРКАН {String(arcanum.number).padStart(2, "0")} <span>•</span> МАТРИЦА СУДЬБЫ</p>
            <h1 className={`display detail-title${arcanum.name.length > 14 ? " detail-title--long" : ""}`}>{arcanum.number} аркан — {arcanum.name}: значение в матрице судьбы</h1>
            <ul className="detail-tags" aria-label="Ключевые слова">
              {arcanum.keywords.map((keyword) => (
                <li key={keyword}>{keyword}</li>
              ))}
            </ul>
            <p className="detail-note arcanum-lead">
              Число {arcanum.number} в матрице судьбы — это аркан {arcanum.name}. Разберём его значение в личности, центре, задачах, отношениях и денежных сценариях — с сильными сторонами и возможными перекосами.
            </p>
            <div className="detail-actions">
              <CalculatorLink className="button button--lavender">Рассчитать свою матрицу</CalculatorLink>
              <a className="matrix-link" href="#arcana-index">
                Все арканы
              </a>
            </div>
          </header>

          <ExpandAll selector="details.arcanum-section" />
          <div className="detail-sections">
            {SECTIONS.map((key) => (
              <ArcanumSection key={key} id={sectionId(key)} title={PAGE_SECTION_TITLES[key]} className="detail-section" defaultOpen={key === "essence"}>
                <SectionBody arcanum={arcanum} sectionKey={key} />
              </ArcanumSection>
            ))}
            <ArcanumSection id="arcanum-example" title="Учебный пример: как получается аркан" className="detail-section">
              <ArcanumExample arcanum={arcanum} />
            </ArcanumSection>
          </div>

          <section className="stack detail-faq" aria-labelledby="arcanum-faq">
            <h2 id="arcanum-faq">Частые вопросы о числе {arcanum.number}</h2>
            {faq.map((item) => (
              <div key={item.question} className="stack">
                <h3>{item.question}</h3>
                <p>{item.answer}</p>
              </div>
            ))}
          </section>
          <nav className="arcanum-reading-links" aria-labelledby="arcanum-reading-title">
            <h2 id="arcanum-reading-title">Как читать аркан в своей матрице</h2>
            <ul>
              {POSITION_GUIDES.map(({ slug, label }) => (
                <li key={slug}>
                  <Link href={`${BLOG_PATH}/${slug}`} prefetch={false}>
                    <span>{label}</span><span aria-hidden="true">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <DetailPager
        label="Соседние арканы"
        previous={{ href: arcanumPath(previous), label: `${previous.number} · ${previous.name}`, image: arcanumImage(previous, "thumb"), imageSize: 64 }}
        next={{ href: arcanumPath(next), label: `${next.number} · ${next.name}`, image: arcanumImage(next, "thumb"), imageSize: 64 }}
      />

      <div className="detail-index">
        <ArcanaIndex current={arcanum.number} />
      </div>
      <ArcanumSectionsExpander />
    </main>
  );
}
