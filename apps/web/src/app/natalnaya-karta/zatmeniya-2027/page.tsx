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
import { ECLIPSE_PATH, FAQ, nearestEvent } from "./calendar";
import { EclipseExperience } from "./EclipseExperience";

export const metadata: Metadata = publicMetadata({
  title: "Затмения 2027 года — даты и расчёт дома в натальной карте",
  description: "Календарь солнечных и лунных затмений 2027 года по Москве. Узнайте, в какой дом вашей натальной карты попадает каждое затмение, бесплатно по дате, времени и месту рождения.",
  path: ECLIPSE_PATH,
  image: { url: "/images/natal/eclipse-2027.webp", alt: "Солнечное затмение над озером", width: 2021, height: 778 },
});

const faq = {
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: FAQ.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
};

export default async function EclipsePage() {
  const user = await currentUser();
  const profile = user ? await loadPortrait({ db: getDb(), now: () => new Date() }, user.id) : null;
  const enabled = salesEnabled(NATAL_REPORT_PRODUCT);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faq) }} />
      <NatalExamples enabled={enabled}>
        <EclipseExperience
          first={nearestEvent(Date.now())}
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
