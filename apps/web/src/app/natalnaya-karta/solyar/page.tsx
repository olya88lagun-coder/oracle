import type { Metadata } from "next";
import { NATAL_REPORT_PRODUCT, toIsoDate } from "@oracle/core";
import { currentUser } from "@/server/viewer";
import { getDb } from "@/server/db";
import { loadPortrait } from "@/server/profile-service";
import { salesEnabled } from "@/server/payments-deps";
import { isOwnerUser } from "@/server/owner";
import { houseExcerpts } from "@/components/natal/houseExcerpts";
import { NatalExamples, sampleExcerpts } from "@/components/natal/NatalSampleBook";
import { jsonLdScript, publicMetadata } from "@/lib/seo";
import { SOLAR_PATH, questions } from "./content";
import { SolarExperience } from "./SolarExperience";

export const metadata: Metadata = publicMetadata({
  title: "Соляр на год — рассчитать онлайн бесплатно с расшифровкой",
  description: "Узнайте дату и время соляра по дате рождения, выберите город встречи и сравните дом Солнца с прошлым годом. Бесплатно и без регистрации.",
  path: SOLAR_PATH,
  image: { url: "/images/natal/solar-dawn.webp", alt: "Восход солнца над горным озером", width: 2061, height: 763 },
});

export default async function SolarPage() {
  const user = await currentUser();
  const profile = user ? await loadPortrait({ db: getDb(), now: () => new Date() }, user.id) : null;
  const enabled = salesEnabled(NATAL_REPORT_PRODUCT);
  const faq = {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: questions(enabled).map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faq) }} />
      <NatalExamples enabled={enabled}>
        <SolarExperience
          currentYear={Number(new Intl.DateTimeFormat("en", { timeZone: "Europe/Moscow", year: "numeric" }).format(new Date()))}
          saved={profile?.birthDate ? { date: toIsoDate(profile.birthDate), time: profile.time, place: profile.place } : null}
          signedIn={Boolean(user)}
          enabled={enabled}
          free={user ? await isOwnerUser(user.id) : false}
          excerpts={enabled ? sampleExcerpts : []}
          passages={enabled ? houseExcerpts : []}
        />
      </NatalExamples>
    </>
  );
}
