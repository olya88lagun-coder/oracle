import "./sky.css";
import { SOLAR_PATH } from "./solyar/content";
import solar from "./solyar/entry.module.css";
import { EclipseLink } from "@/components/natal/EclipseLink";
import { NATAL_REPORT_PRODUCT, toIsoDate } from "@oracle/core";
import type { Metadata } from "next";
import { NatalSampleBook, NatalExamples, sampleExcerpts } from "@/components/natal/NatalSampleBook";
import { NatalCalculator } from "@/components/natal/NatalCalculator";
import { NatalCatalog, NatalHouseCatalog } from "@/components/natal/NatalCatalog";
import { NatalGuide, natalFaqJsonLd } from "@/components/natal/NatalGuide";
import { NatalMoreLinks } from "@/components/natal/NatalMoreLinks";
import { NatalReadingExample } from "@/components/natal/NatalReadingExample";
import { NatalSprite } from "@/components/natal/NatalSprite";
import { DISCLAIMER, NATAL_INTRO, NATAL_TITLE } from "@/lib/natal-copy";
import { NATAL_PATH } from "@/lib/natal-paths";
import type { SavedBirth } from "@/lib/natal-save";
import { jsonLdScript, publicMetadata, SITE_PREVIEW_IMAGE } from "@/lib/seo";
import "./natal-free.css";
import { getDb } from "@/server/db";
import { isOwnerUser } from "@/server/owner";
import { salesEnabled } from "@/server/payments-deps";
import { loadPortrait } from "@/server/profile-service";
import { currentUser } from "@/server/viewer";

export const metadata: Metadata = publicMetadata({
  title: "Натальная карта онлайн бесплатно с расшифровкой",
  description:
    "Рассчитайте натальную карту по дате, времени и месту рождения. Бесплатно: колесо, планеты в знаках и домах, аспекты и расшифровка ключевых положений.",
  path: NATAL_PATH,
  image: SITE_PREVIEW_IMAGE,
});

// Страница зависит от входа: у вошедшего форма заполняется данными из портрета, а «Сохранить в портрет» работает без перехода
export default async function NatalPage() {
  const user = await currentUser();
  const portrait = user ? await loadPortrait({ db: getDb(), now: () => new Date() }, user.id) : null;
  const savedProfile: SavedBirth | null = portrait?.birthDate ? { date: toIsoDate(portrait.birthDate), time: portrait.time, place: portrait.place } : null;

  const offerEnabled = salesEnabled(NATAL_REPORT_PRODUCT);
  return (
    <main className="natal-free-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(natalFaqJsonLd()) }} />
      <div className="sky-orbit" aria-hidden="true"><span /></div>
      <header className="natal-intro">
        <p className="natal-free-intro__kicker">Бесплатный расчёт · без регистрации</p>
        <h1>{NATAL_TITLE}</h1>
        <p>{NATAL_INTRO}</p>
        <nav className={solar.links} aria-label="Расчёты по карте рождения">
          <EclipseLink placement="intro" />
          <a className={solar.sun} href={SOLAR_PATH}><span aria-hidden="true">☼</span> Соляр на год →</a>
        </nav>
      </header>
      {/* Спрайт глифов один на страницу: колесо, таблица и сводка ссылаются на него через <use> */}
      <NatalSprite />
      <NatalExamples enabled={offerEnabled}>
        <NatalCalculator excerpts={offerEnabled ? sampleExcerpts : []} signedIn={Boolean(user)} savedProfile={savedProfile} offerEnabled={offerEnabled} preview={offerEnabled ? <NatalSampleBook /> : null} ownerFree={user ? await isOwnerUser(user.id) : false} />
      </NatalExamples>
      <NatalMoreLinks />
      <NatalReadingExample />
      <NatalHouseCatalog />
      <NatalCatalog />
      <NatalGuide />
      <p className="natal-disclaimer">{DISCLAIMER}</p>
    </main>
  );
}
