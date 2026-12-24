import { NATAL_CHAPTER_TITLES } from "@oracle/core/natal-report";
import natal from "@/components/report/NatalEdition.module.css";
import { ReportBook } from "@/components/report/ReportBook";
import { NatalReportView } from "@/components/report/NatalReportView";
import { NATAL_PATH } from "@/lib/natal-paths";
import { breadcrumbJsonLd, jsonLdScript, publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import { DEMO_NATAL_CHART_DATA, DEMO_NATAL_DATE, DEMO_NATAL_PLACE, DEMO_NATAL_REPORT } from "@/server/product-demos";

export const metadata = publicMetadata({
  title: "Пример разбора натальной карты",
  description: "Демонстрационный разбор на условных данных (Москва, 7 марта 1990, 12:25): девять глав и сценарий с экспериментом на 7 дней. Так выглядит разбор до покупки.",
  path: `${NATAL_PATH}/primer`,
  image: SITE_PREVIEW_IMAGE,
});

export default function NatalReportExamplePage() {
  return (
    <main className="workspace">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Натальная карта", path: NATAL_PATH }, { name: "Пример разбора", path: `${NATAL_PATH}/primer` }])) }} />
      <div className="matrix-wrap">
        <details className={natal.book}>
          <summary>
            <span aria-hidden="true">✦</span>
            <span>Листать пример как книгу</span>
          </summary>
          <ReportBook cover={{ title: "Натальная карта", subtitle: "Москва · 07.03.1990 · 12:25", image: "/natal/solntse-v-rybah.webp" }}
            pages={DEMO_NATAL_REPORT.map(({ id, paragraphs, scenario }) => ({ id, title: NATAL_CHAPTER_TITLES[id], paragraphs, scenario }))} />
        </details>
        <NatalReportView demo chapters={DEMO_NATAL_REPORT} date={DEMO_NATAL_DATE} placeName={DEMO_NATAL_PLACE} chartData={DEMO_NATAL_CHART_DATA} />
      </div>
    </main>
  );
}
