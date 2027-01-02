import { OFFER_TOPICS, type OfferTopicId } from "@/lib/natal-offer-topics";

// The reading can also begin with Mercury. Keep the original six login IDs valid.
export type BookTopicId = OfferTopicId | "mind";
export type BookSelection = readonly [BookTopicId | null, (next: BookTopicId | null) => void];

const labels: Record<BookTopicId, string> = {
  self: "О себе",
  mind: "Общение",
  love: "Любовь",
  action: "Энергия",
  work: "Деньги и дело",
  growth: "Рост",
  depth: "Перемены",
};

export const BOOK_TOPICS = [
  ...OFFER_TOPICS,
  { id: "mind", chapter: "mind", label: "Мышление и общение" } as const,
].map(item => ({ ...item, short: labels[item.id] }));
