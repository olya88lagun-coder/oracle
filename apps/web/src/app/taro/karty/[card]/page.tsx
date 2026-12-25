import { TAROT_DECK, tarotCardText, type TarotCard } from "@oracle/content/tarot";
import { tarotCombos } from "@oracle/content/tarot-combos";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TaroCardView } from "@/components/taro/TaroCardView";
import { shortDescription } from "@/lib/arcana-paths";
import { breadcrumbJsonLd, jsonLdScript, publicMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { TARO_PATH, taroCardFromParam, taroCardImage, taroCardPath } from "@/lib/taro-paths";

type Params = { params: Promise<{ card: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return TAROT_DECK.map((card) => ({ card: card.slug }));
}

// «и сочетания» — только там, где они есть и заголовок с названием сайта ещё помещается в выдачу (~60 знаков)
const TITLE_ROOM = 60 - " — Твой оракул".length;
function cardTitle(card: { slug: string; name: string }): string {
  const base = `Карта Таро ${card.name} — значение`;
  const withCombos = `${base} и сочетания`;
  return tarotCombos(card.slug).length > 0 && withCombos.length <= TITLE_ROOM ? withCombos : base;
}

// Описываем реально доступные разделы, а не обрываем описание рисунка на полуслове.
function cardDescription(card: TarotCard): string {
  const topics = "В отношениях, работе, как карта дня";
  const combinations = tarotCombos(card.slug).length ? " и в сочетаниях." : ".";
  const keywords = card.keywords.slice(0, 2).join(", ");
  return shortDescription(`${card.name} — значение карты Таро: ${keywords}. ${topics}${combinations}`);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const ref = taroCardFromParam((await params).card);
  const card = ref && tarotCardText(ref.slug);
  if (!card) return {};
  return publicMetadata({
    title: cardTitle(card),
    description: cardDescription(card),
    path: taroCardPath(card),
    image: { url: taroCardImage(card), alt: `Карта Таро ${card.name}`, width: 554, height: 960 },
  });
}

export default async function TaroCardPage({ params }: Params) {
  const ref = taroCardFromParam((await params).card);
  const card = ref && tarotCardText(ref.slug);
  if (!card) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `Карта Таро ${card.name}: значение`,
    description: cardDescription(card),
    inLanguage: "ru",
    keywords: card.keywords.join(", "),
    mainEntityOfPage: `${SITE_URL}${taroCardPath(card)}`,
    image: `${SITE_URL}${taroCardImage(card)}`,
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd([{ name: "Таро", path: TARO_PATH }, { name: card.name, path: taroCardPath(card) }])) }} />
      <TaroCardView card={card} />
    </>
  );
}
