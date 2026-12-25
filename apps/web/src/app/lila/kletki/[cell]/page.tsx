import { lilaCellByNumber, LILA_CELLS } from "@oracle/content/lila";
import { LILA_ARROWS, LILA_SNAKES } from "@oracle/core";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailPager } from "@/components/detail/DetailPager";
import { DetailToc } from "@/components/detail/DetailToc";
import { ImageZoom } from "@/components/detail/ImageZoom";
import { Board } from "@/components/lila/Board";
import { CellArt } from "@/components/lila/CellArt";
import { lilaCellFromParam, lilaCellImage, lilaCellPath, lilaImageFile, lilaParam, LILA_GAME_PATH, LILA_PATH } from "@/lib/lila-paths";
import { breadcrumbJsonLd, jsonLdScript, publicMetadata } from "@/lib/seo";
import { LILA_CELL_SUMMARIES, lilaEditorialDescription, lilaEditorialJsonLd, lilaEditorialTitle } from "../../lila-seo";
import { SITE_URL } from "@/lib/site";
import { LILA_EXAMPLES } from "@/lib/lila-examples";
import { availableCellImages } from "@/server/lila-images";
import "./cell-seo.css";

type Params = { params: Promise<{ cell: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return LILA_CELLS.map((cell) => ({ cell: lilaParam(cell) }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const cell = lilaCellFromParam((await params).cell);
  if (!cell) return {};
  return publicMetadata({
    title: lilaEditorialTitle(cell),
    absoluteTitle: true,
    description: lilaEditorialDescription(cell),
    path: lilaCellPath(cell),
    image: { url: lilaCellImage(cell, "page"), alt: `Клетка ${cell.number} «${cell.name}» в игре Лила` },
  });
}

const neighbour = (number: number) => lilaCellByNumber(((number - 1 + LILA_CELLS.length) % LILA_CELLS.length) + 1);
const VISIT_LABELS = ["Первый визит", "Второй визит", "Третий и дальше"] as const;
const GOAL_CELL = 68;

export default async function LilaCellPage({ params }: Params) {
  const cell = lilaCellFromParam((await params).cell);
  if (!cell) notFound();
  const snakeTo = LILA_SNAKES[cell.number];
  const arrowTo = LILA_ARROWS[cell.number];
  const target = snakeTo ?? arrowTo;
  const targetCell = target !== undefined ? lilaCellByNumber(target) : undefined;
  const kind = snakeTo !== undefined ? "Змея" : "Стрела";
  const previous = neighbour(cell.number - 1);
  const next = neighbour(cell.number + 1);
  const available = availableCellImages();
  const jsonLd = jsonLdScript(lilaEditorialJsonLd(cell, SITE_URL));
  const breadcrumbs = jsonLdScript(breadcrumbJsonLd([{ name: "Лила", path: LILA_PATH }, { name: `Клетка ${cell.number} — ${cell.name}`, path: lilaCellPath(cell) }]));
  const hasTransition = targetCell !== undefined && Boolean(cell.transition);
  const practice = LILA_EXAMPLES[cell.number]!;
  const related = lilaCellByNumber(practice.related);
  const incoming = [...Object.entries(LILA_SNAKES), ...Object.entries(LILA_ARROWS)].filter(([, to]) => to === cell.number).map(([from]) => lilaCellByNumber(Number(from)));
  const toc = [
    { id: "o-chem-eto", title: "Значение клетки" },
    { id: "voprosy", title: "Вопросы для размышления" },
    { id: "primer", title: "Пример из повседневности" },
    ...(hasTransition ? [{ id: "perehod", title: kind }] : []),
    { id: "kletka-na-pole", title: "Клетка на поле" },
  ];

  return (
    <main className="detail-page lila-cell-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: breadcrumbs }} />
      <nav aria-label="Навигация" className="detail-crumbs">
        <Link className="touch-link" href={LILA_PATH}>
          Лила
        </Link>{" "}
        › Клетка {cell.number} · {cell.name}
      </nav>

      <div className="detail-grid">
        <aside className="detail-side">
          <figure className="detail-media">
            {available.includes(lilaImageFile(cell, "page")) ? (
              <ImageZoom src={lilaCellImage(cell, "card")} fullSrc={lilaCellImage(cell, "page")} alt={`Клетка ${cell.number} «${cell.name}»`} width={440} height={440} priority />
            ) : (
              <CellArt cell={cell} size="page" available={available} priority />
            )}
            <figcaption>
              Клетка {cell.number} · {cell.name}
            </figcaption>
          </figure>
          <DetailToc items={toc} />
        </aside>

        <div className="detail-main">
          <header className="detail-head">
            <p className="lila-cell-heading-prefix">Клетка {cell.number} в игре Лила</p>
            <h1 className={`display detail-title${cell.name.length > 14 ? " detail-title--long" : ""}`}>{cell.name}</h1>
            <p className="lila-cell-summary">{LILA_CELL_SUMMARIES[cell.number]}</p>
            {target !== undefined && (
              <p className="detail-note">
                <span aria-hidden="true">{snakeTo !== undefined ? "↘" : "↗"}</span> {kind}: {cell.number} → {target}
              </p>
            )}
            <div className="detail-actions">
              <Link className="button button--lavender" href={LILA_GAME_PATH}>
                Играть в Лилу
              </Link>
              <a className="matrix-link" href="#kletka-na-pole">
                На поле
              </a>
            </div>
            <p className="detail-note">
              Впервые на поле? <Link className="touch-link" href={`${LILA_PATH}#how`}>Правила игры Лила онлайн</Link>: как начать с шестёрки и пройти путь по 72 клеткам.
            </p>
            <p className="detail-note">
              Ищете другую клетку? <Link className="touch-link" href={`${LILA_PATH}#cells`}>Все 72 клетки Лилы</Link> · <Link className="touch-link" href="/blog/kletki-lily-znachenie">Как читать значения клеток</Link>.
            </p>
          </header>

          <div className="detail-sections">
            <section id="o-chem-eto" className="detail-section" aria-labelledby="o-chem-eto-title">
              <h2 id="o-chem-eto-title">Значение клетки {cell.number} в Лиле</h2>
              <p>{cell.about}</p>
            </section>

            <section id="voprosy" className="detail-section" aria-labelledby="questions">
              <h2 id="questions">Вопросы для размышления</h2>
              <ol className="detail-questions">
                {cell.questions.map((question, index) => (
                  <li key={question}>
                    <span className="detail-questions__visit">{VISIT_LABELS[index]}</span>
                    <span className="detail-questions__text">{question}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section id="primer" className="detail-section" aria-labelledby="example-title">
              <h2 id="example-title">Пример из повседневности</h2>
              <p>{practice.example}</p>
              <h3>Границы трактовки</h3>
              <p>{practice.limit}</p>
              <p>Это современный пример редакции, а не описание вашей ситуации. Если он не откликается, можно ответить на вопрос клетки своими словами. <Link href="/metodika">О текстах и методике</Link>.</p>
              <p>Связанная тема: <Link href={lilaCellPath(related)}>{related.number} · {related.name}</Link>.</p>
            </section>

            {hasTransition && targetCell && (
              <section id="perehod" className="detail-section" aria-labelledby="transition">
                <h2 id="transition">
                  {kind}: {cell.number} → {target}
                </h2>
                <p>{cell.transition}</p>
                <Link className="detail-target" href={lilaCellPath(targetCell)}>
                  <Image src={lilaCellImage(targetCell, "thumb")} alt="" width={80} height={80} unoptimized />
                  <span>
                    <span className="detail-target__label">Клетка {targetCell.number}</span>
                    <span className="detail-target__name">{targetCell.name}</span>
                  </span>
                </Link>
              </section>
            )}

            <section id="kletka-na-pole" className="detail-section" aria-labelledby="board-title">
              <h2 id="board-title">Клетка на поле</h2>
              <p>Клетка {cell.number} находится в {Math.floor((cell.number - 1) / 9) + 1}-м ряду из восьми. Номер обозначает место на поле, а не уровень человека. Цель этой версии игры — клетка {GOAL_CELL}: на неё можно попасть точным броском или по стреле с клетки 54.</p>
              {incoming.length > 0 && <p>Сюда ведёт переход с клетки {incoming.map((from, index) => <span key={from.number}>{index > 0 && ", "}<Link href={lilaCellPath(from)}>{from.number} · {from.name}</Link></span>)}. Переход задан правилами поля и не оценивает события вашей жизни.</p>}
              <div className="detail-board">
                <Board current={cell.number} variant="locator" />
              </div>
              <p className="detail-board__caption">
                <span>
                  {cell.number} · {cell.name}
                </span>
                <span>Цель игры · {GOAL_CELL}</span>
              </p>
            </section>
          </div>
        </div>
      </div>

      <DetailPager
        label="Соседние клетки"
        previous={{ href: lilaCellPath(previous), label: `${previous.number} · ${previous.name}`, image: lilaCellImage(previous, "thumb"), imageSize: 64 }}
        next={{ href: lilaCellPath(next), label: `${next.number} · ${next.name}`, image: lilaCellImage(next, "thumb"), imageSize: 64 }}
      />
    </main>
  );
}
