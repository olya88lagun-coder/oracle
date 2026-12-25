import { GuidedLink } from "@/components/lila/GuidedLink";
import Link from "next/link";
import { LILA_SESSION_PRICE_KOPECKS } from "@oracle/core";
import { ConclusionView } from "@/components/lila/ConclusionView";
import { Icon } from "@/components/Icon";
import { DISCLAIMER, formatRubles } from "@/lib/legal";
import { breadcrumbJsonLd, jsonLdScript, publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import { DEMO_CONCLUSION, DEMO_INTENTION, DEMO_MOVES } from "@/server/product-demos";
import styles from "./primer.module.css";

export const metadata = publicMetadata({ title: "Пример итога Лилы с проводником", description: "Демонстрационный итог Лилы: намерение, путь, повторы, записи и шаг на неделю. Четыре главы и пример PDF без регистрации.", path: "/lila/primer", image: SITE_PREVIEW_IMAGE });

export default function LilaExamplePage() {
  return (
    <main className={styles.report}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Лила", path: "/lila" }, { name: "Пример итога", path: "/lila/primer" }])) }} />
      <header className={styles.intro}>
        <h1>Пример итога Лилы</h1>
        <p>Вымышленная партия · 4 главы · <a className="text-link" href="/examples/lila.pdf" download>Скачать PDF ↓</a></p>
      </header>
      <ConclusionView chapters={DEMO_CONCLUSION} moves={DEMO_MOVES} intention={DEMO_INTENTION} demo />
      <div className={styles.closing}>
        <p>В этом примере игрок четыре раза возвращается с «Зависти» на «Алчность». На пятом ходу появляется идея уточнить срок у коллеги. В четвёртой главе она становится шагом на неделю.</p>
        <p>В новой партии ИИ сопоставит ваш вопрос, ходы и заметки. Оплата один раз до начала игры.</p>
        <p className="row">
          <GuidedLink source="example">Начать с проводником · {formatRubles(LILA_SESSION_PRICE_KOPECKS)} <Icon name="arrow-right" /></GuidedLink>
          <Link className="button button--ghost" href="/lila/igra">Сначала попробовать бесплатно</Link>
        </p>
        <p className="muted">Пример подготовлен с помощью ИИ по вымышленным записям. {DISCLAIMER}</p>
      </div>
    </main>
  );
}
