import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ARCANA } from "@oracle/content";
import { ArcanaHubGrid, ArcanaHubGuide, arcanaHubJsonLd } from "@/components/matrix/ArcanaHub";
import { CalculatorLink } from "@/components/CalculatorLink";
import { ARCANA_HUB_PATH, MATRIX_PATH, arcanumImage } from "@/lib/arcana-paths";
import { jsonLdScript, publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";

export const metadata: Metadata = publicMetadata({
  title: "Значения арканов в матрице судьбы — расшифровка 22 арканов",
  description: "Расшифровка всех 22 арканов матрицы судьбы: ключевые слова, суть образа, значение в личности, центре, задаче, отношениях и деньгах. Без предсказаний.",
  path: ARCANA_HUB_PATH,
  image: SITE_PREVIEW_IMAGE,
});

export default function ArcanaHubPage() {
  return (
    <main className="workspace arcana-hub">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(arcanaHubJsonLd()) }} />
      <div className="matrix-wrap stack arcana-hub__layout">
        <nav aria-label="Навигация" className="detail-crumbs">
          <Link className="touch-link" href={MATRIX_PATH}>
            Матрица судьбы
          </Link>{" "}
          › Значения арканов
        </nav>
        <header className="arcana-hub__hero">
          <div className="arcana-hub__hero-copy">
            <p className="arcana-hub__eyebrow">ПУТЕВОДИТЕЛЬ ПО МАТРИЦЕ СУДЬБЫ <span>·</span> 22 АРКАНА</p>
            <h1 className="display">22 аркана матрицы судьбы: значения и расшифровка</h1>
            <p className="lead">
              Все 22 аркана с расшифровкой: ключевые слова, суть образа и разделы о личности, центре, задаче, отношениях и деньгах. Выберите аркан или
              узнайте свои по дате рождения. Без предсказаний — как зеркало для размышления.
            </p>
            <div className="arcana-hub__actions">
              <CalculatorLink className="button button--lavender">Рассчитать свою матрицу</CalculatorLink>
              <Link className="arcana-hub__text-link" href="#all-arcana">Выбрать аркан <span aria-hidden="true">↓</span></Link>
            </div>
          </div>
          <div className="arcana-hub__hero-art" aria-hidden="true">
            <span className="arcana-hub__hero-orbit arcana-hub__hero-orbit--outer" />
            <span className="arcana-hub__hero-orbit arcana-hub__hero-orbit--inner" />
            <span className="arcana-hub__hero-image"><Image src={arcanumImage(ARCANA.find((arcanum) => arcanum.number === 1)!, "card")} alt="" fill priority unoptimized sizes="(min-width: 900px) 300px, 70vw" /></span>
            <span className="arcana-hub__hero-mark">22</span>
            <span className="arcana-hub__hero-caption">АРХЕТИПЫ · СИМВОЛЫ · СМЫСЛЫ</span>
          </div>
        </header>
        <section className="arcana-hub__collection" id="all-arcana" aria-labelledby="all-arcana-title">
          <div className="arcana-hub__collection-head">
            <div><p className="arcana-hub__eyebrow">КОЛЛЕКЦИЯ</p><h2 id="all-arcana-title">Все 22 аркана</h2></div>
            <p>Выберите образ, чтобы открыть подробную расшифровку и посмотреть его значение в разных позициях матрицы.</p>
          </div>
          <ArcanaHubGrid />
        </section>
        <ArcanaHubGuide />
      </div>
    </main>
  );
}
