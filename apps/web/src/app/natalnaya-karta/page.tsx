import { NATAL_REPORT_PRODUCT, toIsoDate } from "@oracle/core";
import type { Metadata } from "next";
import { NatalSampleBook } from "@/components/natal/NatalSampleBook";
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
import { getDb } from "@/server/db";
import { isOwnerUser } from "@/server/owner";
import { salesEnabled } from "@/server/payments-deps";
import { loadPortrait } from "@/server/profile-service";
import { currentUser } from "@/server/viewer";

export const metadata: Metadata = publicMetadata({
  title: "Натальная карта онлайн по дате, времени и месту рождения",
  description:
    "Рассчитайте натальную карту: знаки Солнца, Луны и планет, асцендент и дома. Считается в браузере, без регистрации. Язык самопознания, а не предсказание.",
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
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(natalFaqJsonLd()) }} />
      <header className="natal-intro">
        <h1>{NATAL_TITLE}</h1>
        <p>{NATAL_INTRO}</p>
      </header>
      {/* Спрайт глифов один на страницу: колесо, таблица и сводка ссылаются на него через <use> */}
      <NatalSprite />
      <NatalCalculator signedIn={Boolean(user)} savedProfile={savedProfile} offerEnabled={offerEnabled} preview={offerEnabled ? <NatalSampleBook /> : null} ownerFree={user ? await isOwnerUser(user.id) : false} />
      <NatalMoreLinks />
      <NatalReadingExample />
      <NatalHouseCatalog />
      <NatalCatalog />
      <NatalGuide />
      <p className="natal-disclaimer">{DISCLAIMER}</p>
    </main>
  );
}
